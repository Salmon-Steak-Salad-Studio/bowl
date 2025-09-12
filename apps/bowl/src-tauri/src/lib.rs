// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{TitleBarStyle, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::RwLock;

mod commands;
mod database;

use commands::postgres::DbConnections;

// GOAT
// https://github.com/tauri-apps/tauri/issues/4316
pub fn run() {
    let connections: DbConnections = Arc::new(RwLock::new(HashMap::new()));

    tauri::Builder::default()
        .manage(connections)
        .invoke_handler(tauri::generate_handler![
            // window
            commands::window::open_connection_window,
            // postgres
            commands::postgres::connect_database,
            commands::postgres::disconnect_database,
            commands::postgres::get_tables,
            commands::postgres::get_system_tables,
            commands::postgres::get_table_data,
            commands::postgres::get_table_schema,
            commands::postgres::update_table_data,
            commands::postgres::insert_table_data,
            commands::postgres::get_active_queries,
            commands::postgres::get_database_stats,
            commands::postgres::get_table_sizes,
            commands::postgres::get_index_usage,
            commands::postgres::execute_sql,
            commands::postgres::get_enums,
            commands::postgres::test_database_connection,
            // connection storage
            commands::connection_storage::load_connections_from_storage,
            commands::connection_storage::save_connection_to_storage,
            commands::connection_storage::delete_connection_from_storage,
            commands::connection_storage::update_connection_status
        ])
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
