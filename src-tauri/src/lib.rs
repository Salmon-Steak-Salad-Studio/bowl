// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{command, Manager, State, TitleBarStyle, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::RwLock;

mod database;
use database::legacy::{DbPool, TableData, TableInfo, TableInsert, TableUpdate, ColumnSchema, EnumInfo};

#[command]
async fn open_connection_window(app: tauri::AppHandle) -> Result<(), String> {
    // Check if window already exists
    if let Some(existing_window) = app.get_webview_window("connection") {
        existing_window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    let _window = WebviewWindowBuilder::new(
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

type DbConnections = Arc<RwLock<HashMap<String, DbPool>>>;

#[command]
async fn connect_database(
    connection_id: String,
    database_url: String,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let pool = DbPool::connect(&database_url).await?;

    let mut conns = connections.write().await;
    conns.insert(connection_id.clone(), pool);

    Ok(format!("Connected to database: {}", connection_id))
}

#[command]
async fn disconnect_database(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let mut conns = connections.write().await;
    conns.remove(&connection_id);

    Ok(format!("Disconnected from database: {}", connection_id))
}

#[command]
async fn get_tables(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<TableInfo>, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        pool.get_tables().await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_system_tables(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<TableInfo>, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        pool.get_system_tables().await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_table_data(
    connection_id: String,
    table_name: String,
    table_schema: Option<String>,
    limit: Option<i64>,
    connections: State<'_, DbConnections>,
) -> Result<TableData, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        let limit = limit.unwrap_or(100);
        let schema = table_schema.as_deref();
        pool.get_table_data(&table_name, schema, limit).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn update_table_data(
    connection_id: String,
    table_name: String,
    updates: Vec<TableUpdate>,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        pool.update_table_data(&table_name, updates).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_table_schema(
    connection_id: String,
    table_name: String,
    table_schema: Option<String>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<ColumnSchema>, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        pool.get_table_schema(&table_name, table_schema.as_deref()).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn insert_table_data(
    connection_id: String,
    table_name: String,
    inserts: Vec<TableInsert>,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;

    if let Some(pool) = conns.get(&connection_id) {
        pool.insert_table_data(&table_name, inserts).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_active_queries(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.get_active_queries().await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_database_stats(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<serde_json::Value, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.get_database_stats().await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_table_sizes(
    connection_id: String,
    limit: Option<i32>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.get_table_sizes(limit.unwrap_or(10)).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_index_usage(
    connection_id: String,
    limit: Option<i32>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.get_index_usage(limit.unwrap_or(10)).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn execute_sql(
    connection_id: String,
    sql: String,
    connections: State<'_, DbConnections>,
) -> Result<serde_json::Value, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.execute_sql(&sql).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
async fn get_enums(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<EnumInfo>, String> {
    let conns = connections.read().await;
    
    if let Some(pool) = conns.get(&connection_id) {
        pool.get_enums().await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

// GOAT
// https://github.com/tauri-apps/tauri/issues/4316
pub fn run() {
    let connections: DbConnections = Arc::new(RwLock::new(HashMap::new()));

    tauri::Builder::default()
        .manage(connections)
        .invoke_handler(tauri::generate_handler![
            open_connection_window,
            connect_database,
            disconnect_database,
            get_tables,
            get_system_tables,
            get_table_data,
            get_table_schema,
            update_table_data,
            insert_table_data,
            get_active_queries,
            get_database_stats,
            get_table_sizes,
            get_index_usage,
            execute_sql,
            get_enums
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
