use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("La bóveda está bloqueada. Ingresa tu contraseña maestra.")]
    VaultLocked,

    #[error("La bóveda ya ha sido inicializada.")]
    VaultAlreadyInitialized,

    #[error("La bóveda aún no ha sido configurada.")]
    VaultNotInitialized,

    #[error("Contraseña maestra incorrecta o datos corruptos.")]
    InvalidCredentials,

    #[error("Error criptográfico: {0}")]
    Crypto(String),

    #[error("Error de base de datos: {0}")]
    Database(#[from] rusqlite::Error),

    #[error("Error de entrada/salida: {0}")]
    Io(#[from] std::io::Error),

    #[error("Error de serialización: {0}")]
    Serde(#[from] serde_json::Error),

    #[error("Formato inválido: {0}")]
    InvalidFormat(String),

    #[error("Recurso no encontrado: {0}")]
    NotFound(String),
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
