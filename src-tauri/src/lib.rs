// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use tauri::{command, Emitter, Manager, TitleBarStyle, WebviewUrl, WebviewWindowBuilder};

#[command]
async fn open_connection_window(app: tauri::AppHandle) -> Result<(), String> {
    // Check if window already exists
    if let Some(existing_window) = app.get_webview_window("connection") {
        existing_window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    let window = WebviewWindowBuilder::new(
        &app,
        "connection",
        WebviewUrl::App("windows/connection/connection.html".into()),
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

// GOAT
// https://github.com/tauri-apps/tauri/issues/4316
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_connection_window])
        .setup(|app| {
            let win_builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                // .title("Transparent Titlebar Window")
                .hidden_title(true)
                .inner_size(800.0, 600.0);
            // .inner_size(800.0, 600.0);

            // set transparent title bar only when building for macOS
            #[cfg(target_os = "macos")]
            let win_builder = win_builder.title_bar_style(TitleBarStyle::Overlay);
            let _window = win_builder.build().unwrap();

            // set background color only when building for macOS
            // #[cfg(target_os = "macos")]
            // {
            //     use cocoa::appkit::{NSColor, NSWindow};
            //     use cocoa::base::{id, nil};

            //     let ns_window = window.ns_window().unwrap() as id;
            //     unsafe {
            //         let bg_color = NSColor::colorWithRed_green_blue_alpha_(
            //             nil,
            //             50.0 / 255.0,
            //             158.0 / 255.0,
            //             163.5 / 255.0,
            //             1.0,
            //         );
            //         ns_window.setBackgroundColor_(bg_color);
            //     }
            // }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
