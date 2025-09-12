use std::path::PathBuf;
use std::fs;
use tauri::{command, AppHandle, Manager};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseConnection {
    pub id: String,
    pub name: String,
    pub r#type: String,
    pub host: Option<String>,
    pub port: Option<u16>,
    pub database: Option<String>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub url: Option<String>,
    pub ssl: Option<bool>,
    pub created_at: String, // ISO string
    pub last_connected: Option<String>, // ISO string
    pub is_connected: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ConnectionsData {
    pub connections: Vec<DatabaseConnection>,
}

fn get_connections_file_path(app_handle: &AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    
    // Create directory if it doesn't exist
    fs::create_dir_all(&app_data_dir)
        .map_err(|e| format!("Failed to create app data directory: {}", e))?;
    
    Ok(app_data_dir.join("connections.json"))
}

fn load_connections(app_handle: &AppHandle) -> Result<ConnectionsData, String> {
    let file_path = get_connections_file_path(app_handle)?;
    
    if !file_path.exists() {
        return Ok(ConnectionsData { connections: vec![] });
    }
    
    let content = fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read connections file: {}", e))?;
    
    let connections_data: ConnectionsData = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse connections file: {}", e))?;
    
    Ok(connections_data)
}

fn save_connections(app_handle: &AppHandle, connections_data: &ConnectionsData) -> Result<(), String> {
    let file_path = get_connections_file_path(app_handle)?;
    
    let content = serde_json::to_string_pretty(connections_data)
        .map_err(|e| format!("Failed to serialize connections: {}", e))?;
    
    fs::write(&file_path, content)
        .map_err(|e| format!("Failed to write connections file: {}", e))?;
    
    Ok(())
}

#[command]
pub async fn load_connections_from_storage(app_handle: AppHandle) -> Result<Vec<DatabaseConnection>, String> {
    let connections_data = load_connections(&app_handle)?;
    Ok(connections_data.connections)
}

#[command]
pub async fn save_connection_to_storage(
    app_handle: AppHandle,
    connection: DatabaseConnection,
) -> Result<Vec<DatabaseConnection>, String> {
    let mut connections_data = load_connections(&app_handle)?;
    
    // Check if connection with this ID already exists
    if let Some(existing_index) = connections_data.connections.iter().position(|c| c.id == connection.id) {
        // Update existing connection
        connections_data.connections[existing_index] = connection;
    } else {
        // Add new connection
        connections_data.connections.push(connection);
    }
    
    save_connections(&app_handle, &connections_data)?;
    Ok(connections_data.connections)
}

#[command]
pub async fn delete_connection_from_storage(
    app_handle: AppHandle,
    connection_id: String,
) -> Result<Vec<DatabaseConnection>, String> {
    let mut connections_data = load_connections(&app_handle)?;
    
    // Remove connection with matching ID
    connections_data.connections.retain(|c| c.id != connection_id);
    
    save_connections(&app_handle, &connections_data)?;
    Ok(connections_data.connections)
}

#[command]
pub async fn update_connection_status(
    app_handle: AppHandle,
    connection_id: String,
    is_connected: bool,
) -> Result<Vec<DatabaseConnection>, String> {
    let mut connections_data = load_connections(&app_handle)?;
    
    // Find and update connection status
    if let Some(connection) = connections_data.connections.iter_mut().find(|c| c.id == connection_id) {
        connection.is_connected = Some(is_connected);
        if is_connected {
            connection.last_connected = Some(chrono::Utc::now().to_rfc3339());
        }
    }
    
    save_connections(&app_handle, &connections_data)?;
    Ok(connections_data.connections)
}