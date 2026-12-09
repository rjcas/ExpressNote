# ExpressNote

Aplicación de escritorio para Windows inspirada en Bear y Evernote, construida con **Tauri v2 + Rust + React + TypeScript + Tailwind CSS + SQLite**, con cifrado **AES-256-GCM + Argon2id**.

## Compilación en Windows

### 1. Prerrequisitos
- **Node.js 20+ LTS**
- **Rust (`rustup` / `cargo`)**
- **Visual Studio Build Tools 2022** (carga de trabajo *Desarrollo para el escritorio con C++* + Windows SDK)
- **WebView2 Runtime** (preinstalado en Windows 10/11)

### 2. Instalación y Desarrollo
```powershell
npm install
npm run tauri dev
```

### 3. Generar iconos y compilar instaladores (`.exe` / `.msi`)
```powershell
# (Opcional) Generar iconos Windows desde un PNG 1024x1024
npm run tauri icon .\logo.png

# Compilar binario release + instaladores NSIS (.exe) y WiX (.msi)
npm run tauri build
```

Artefactos generados:
- Ejecutable portable: `src-tauri\target\release\expressnote.exe`
- Instalador NSIS (`.exe`): `src-tauri\target\release\bundle\nsis\ExpressNote_0.1.0_x64-setup.exe`
- Instalador MSI (`.msi`): `src-tauri\target\release\bundle\msi\ExpressNote_0.1.0_x64_en-US.msi`
