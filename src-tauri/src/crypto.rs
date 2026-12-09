use crate::error::{AppError, AppResult};
use aes_gcm::{
    aead::{rand_core::RngCore, Aead, OsRng, Payload},
    Aes256Gcm, Key, KeyInit, Nonce,
};
use argon2::{Algorithm, Argon2, Params, Version};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use zeroize::Zeroizing;

pub const SALT_LEN: usize = 16;
pub const NONCE_LEN: usize = 12;
pub const KEY_LEN: usize = 32;

const NOTAS_FORMAT_ID: &str = "expressnote.notas";
const LEGACY_NOTAS_FORMAT_ID: &str = "bearvault.notas";
const NOTAS_FORMAT_VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct KdfParams {
    pub m_cost: u32,
    pub t_cost: u32,
    pub p_cost: u32,
}

impl Default for KdfParams {
    fn default() -> Self {
        // 64 MiB memory, 3 iterations, 1 lane — OWASP recommended Argon2id baseline
        Self {
            m_cost: 65_536,
            t_cost: 3,
            p_cost: 1,
        }
    }
}

pub fn generate_salt() -> [u8; SALT_LEN] {
    let mut salt = [0u8; SALT_LEN];
    OsRng.fill_bytes(&mut salt);
    salt
}

pub fn generate_nonce() -> [u8; NONCE_LEN] {
    let mut nonce = [0u8; NONCE_LEN];
    OsRng.fill_bytes(&mut nonce);
    nonce
}

/// Derives a 256-bit key using Argon2id into a Zeroizing buffer.
pub fn derive_master_key(
    password: &str,
    salt: &[u8],
    kdf_params: &KdfParams,
) -> AppResult<Zeroizing<[u8; KEY_LEN]>> {
    if password.is_empty() {
        return Err(AppError::Crypto("La contraseña no puede estar vacía.".into()));
    }
    let params = Params::new(
        kdf_params.m_cost,
        kdf_params.t_cost,
        kdf_params.p_cost,
        Some(KEY_LEN),
    )
    .map_err(|e| AppError::Crypto(format!("Parámetros Argon2id inválidos: {e}")))?;

    let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);
    let mut derived = Zeroizing::new([0u8; KEY_LEN]);
    argon2
        .hash_password_into(password.as_bytes(), salt, derived.as_mut())
        .map_err(|e| AppError::Crypto(format!("Fallo en derivación Argon2id: {e}")))?;

    Ok(derived)
}

/// Encrypts plaintext using AES-256-GCM with a random 96-bit nonce and Associated Authenticated Data.
pub fn encrypt_with_key(
    key: &[u8; KEY_LEN],
    plaintext: &[u8],
    aad: &[u8],
) -> AppResult<([u8; NONCE_LEN], Vec<u8>)> {
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    let nonce_bytes = generate_nonce();
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ciphertext = cipher
        .encrypt(
            nonce,
            Payload {
                msg: plaintext,
                aad,
            },
        )
        .map_err(|e| AppError::Crypto(format!("Error al cifrar AES-256-GCM: {e}")))?;

    Ok((nonce_bytes, ciphertext))
}

/// Decrypts ciphertext using AES-256-GCM and verifies AAD + authentication tag.
pub fn decrypt_with_key(
    key: &[u8; KEY_LEN],
    nonce_bytes: &[u8],
    ciphertext: &[u8],
    aad: &[u8],
) -> AppResult<Vec<u8>> {
    if nonce_bytes.len() != NONCE_LEN {
        return Err(AppError::Crypto("Longitud de nonce inválida.".into()));
    }
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key));
    let nonce = Nonce::from_slice(nonce_bytes);
    cipher
        .decrypt(
            nonce,
            Payload {
                msg: ciphertext,
                aad,
            },
        )
        .map_err(|_| AppError::InvalidCredentials)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotasExportNotebook {
    pub id: String,
    pub name: String,
    pub color: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotasExportNote {
    pub id: String,
    pub notebook_id: Option<String>,
    pub title: String,
    pub content: String,
    pub tags: Vec<String>,
    pub is_secret: bool,
    pub is_pinned: bool,
    #[serde(default)]
    pub is_favorite: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotasExportAttachment {
    pub id: String,
    pub mime_type: String,
    pub filename: String,
    pub data_b64: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotasExportBundle {
    pub schema_version: u32,
    pub exported_at: String,
    pub scope: String,
    pub notebooks: Vec<NotasExportNotebook>,
    pub notes: Vec<NotasExportNote>,
    #[serde(default)]
    pub attachments: Vec<NotasExportAttachment>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotasEncryptedEnvelope {
    pub format: String,
    pub version: u32,
    pub kdf: String,
    pub kdf_params: KdfParams,
    pub salt: String,
    pub cipher: String,
    pub nonce: String,
    pub checksum_sha256: String,
    pub ciphertext: String,
}

fn envelope_aad(format: &str, version: u32) -> Vec<u8> {
    format!("{format}:v{version}").into_bytes()
}

/// Packages and encrypts a `NotasExportBundle` into the proprietary `.notas` JSON envelope.
pub fn seal_notas_bundle(bundle: &NotasExportBundle, password: &str) -> AppResult<Vec<u8>> {
    let plaintext = serde_json::to_vec(bundle)?;
    let checksum_sha256 = hex::encode(Sha256::digest(&plaintext));

    let salt = generate_salt();
    let kdf_params = KdfParams::default();
    let key = derive_master_key(password, &salt, &kdf_params)?;
    let aad = envelope_aad(NOTAS_FORMAT_ID, NOTAS_FORMAT_VERSION);
    let (nonce, ciphertext) = encrypt_with_key(&key, &plaintext, &aad)?;

    let envelope = NotasEncryptedEnvelope {
        format: NOTAS_FORMAT_ID.to_string(),
        version: NOTAS_FORMAT_VERSION,
        kdf: "argon2id".to_string(),
        kdf_params,
        salt: B64.encode(salt),
        cipher: "aes-256-gcm".to_string(),
        nonce: B64.encode(nonce),
        checksum_sha256,
        ciphertext: B64.encode(ciphertext),
    };

    serde_json::to_vec_pretty(&envelope).map_err(AppError::from)
}

/// Decrypts and verifies integrity (AEAD tag + SHA-256) of a `.notas` file.
pub fn open_notas_bundle(raw_bytes: &[u8], password: &str) -> AppResult<NotasExportBundle> {
    let envelope: NotasEncryptedEnvelope = serde_json::from_slice(raw_bytes).map_err(|_| {
        AppError::InvalidFormat("El archivo seleccionado no es un contenedor .notas válido.".into())
    })?;

    if (envelope.format != NOTAS_FORMAT_ID && envelope.format != LEGACY_NOTAS_FORMAT_ID)
        || envelope.version != NOTAS_FORMAT_VERSION
    {
        return Err(AppError::InvalidFormat(format!(
            "Versión o formato .notas no soportado: {} v{}",
            envelope.format, envelope.version
        )));
    }
    if envelope.kdf != "argon2id" || envelope.cipher != "aes-256-gcm" {
        return Err(AppError::InvalidFormat(
            "Algoritmo criptográfico no soportado en el archivo .notas.".into(),
        ));
    }

    let salt = B64
        .decode(&envelope.salt)
        .map_err(|e| AppError::InvalidFormat(format!("Salt inválida: {e}")))?;
    let nonce = B64
        .decode(&envelope.nonce)
        .map_err(|e| AppError::InvalidFormat(format!("Nonce inválido: {e}")))?;
    let ciphertext = B64
        .decode(&envelope.ciphertext)
        .map_err(|e| AppError::InvalidFormat(format!("Ciphertext inválido: {e}")))?;

    let key = derive_master_key(password, &salt, &envelope.kdf_params)?;
    let aad = envelope_aad(&envelope.format, envelope.version);
    let plaintext = decrypt_with_key(&key, &nonce, &ciphertext, &aad)
        .map_err(|_| AppError::Crypto("Contraseña incorrecta o archivo .notas alterado.".into()))?;

    let actual_hash = hex::encode(Sha256::digest(&plaintext));
    if actual_hash != envelope.checksum_sha256 {
        return Err(AppError::Crypto(
            "Fallo de verificación de integridad SHA-256 en el archivo .notas.".into(),
        ));
    }

    let bundle: NotasExportBundle = serde_json::from_slice(&plaintext)?;
    Ok(bundle)
}
