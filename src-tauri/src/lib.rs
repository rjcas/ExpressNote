mod attachments;
mod commands;
mod crypto;
mod db;
mod enex;
mod error;
mod hashtags;
mod models;

use commands::AppState;
use models::VaultRuntime;
use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to resolve app_data_dir");
            let db_path = app_data_dir.join("expressnote.sqlite");
            app.manage(AppState {
                runtime: Mutex::new(VaultRuntime::new(db_path)),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_vault_status,
            commands::setup_master_password,
            commands::unlock_vault,
            commands::lock_vault,
            commands::change_master_password,
            commands::update_vault_settings,
            commands::get_sidebar_data,
            commands::list_notes,
            commands::get_note,
            commands::create_note,
            commands::update_note,
            commands::toggle_note_favorite,
            commands::write_pdf_file,
            commands::delete_note,
            commands::create_notebook,
            commands::rename_notebook,
            commands::delete_notebook,
            commands::parse_enex_file,
            commands::import_converted_notes,
            commands::export_notas_file,
            commands::import_notas_file,
            commands::save_image_attachment,
            commands::import_image_attachment_from_path,
            commands::get_attachment_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ExpressNote application");
}
