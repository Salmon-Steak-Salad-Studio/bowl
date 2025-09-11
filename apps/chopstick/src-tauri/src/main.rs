#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
        .setup(|app| {
            let window = app.get_webview_window("main").unwrap();
            
            // Set up window decorations based on OS
            #[cfg(target_os = "macos")]
            {
                use tauri::TitleBarStyle;
                window.set_title_bar_style(TitleBarStyle::Overlay).unwrap();
            }
            
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_repositories,
            clone_repository,
            get_status,
            commit_changes
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[tauri::command]
async fn get_repositories() -> Result<Vec<String>, String> {
    // TODO: Implement repository listing
    Ok(vec![])
}

#[tauri::command]
async fn clone_repository(url: String, path: String) -> Result<String, String> {
    // TODO: Implement git clone
    Ok(format!("Cloned {} to {}", url, path))
}

#[tauri::command]
async fn get_status(repo_path: String) -> Result<String, String> {
    // TODO: Implement git status
    Ok(format!("Status for {}", repo_path))
}

#[tauri::command]
async fn commit_changes(repo_path: String, message: String) -> Result<String, String> {
    // TODO: Implement git commit
    Ok(format!("Committed to {} with message: {}", repo_path, message))
}