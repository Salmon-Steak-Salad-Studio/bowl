use tauri::{command, Manager, TitleBarStyle, WebviewUrl, WebviewWindowBuilder};

#[command]
pub async fn open_connection_window(app: tauri::AppHandle) -> Result<(), String> {
    // Check if window already exists
    if let Some(existing_window) = app.get_webview_window("connection") {
        existing_window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    let _window = WebviewWindowBuilder::new(
        &app,
        "connection",
        WebviewUrl::App("src/windows/connection/connection.html".into()),
    )
    .hidden_title(true)
    .inner_size(650.0, 700.0)
    .title_bar_style(TitleBarStyle::Overlay)
    // .visible(true)
    // .focused(true)
    .build()
    .unwrap();

    // #[cfg(target_os = "macos")]
    // let win_builder = win_builder.title_bar_style(TitleBarStyle::Overlay);
    // let _window = win_builder.build();

    Ok(())
}