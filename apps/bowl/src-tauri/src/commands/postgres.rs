use std::collections::HashMap;
use std::sync::Arc;
use tauri::{command, State};
use tokio::sync::RwLock;
use tokio_postgres::{Client, NoTls};
use postgres_native_tls::MakeTlsConnector;
use native_tls::TlsConnector;

use crate::database::{
    types::{TableData, TableInfo, TableInsert, TableUpdate, TableDelete, TableBatchOperations, ColumnSchema},
    enums::{EnumInfo, get_enums as pg_get_enums},
    postgres::{
        table_operations::{get_tables as pg_get_tables, get_system_tables as pg_get_system_tables, get_table_data as pg_get_table_data, get_table_schema as pg_get_table_schema, update_table_data as pg_update_table_data, insert_table_data as pg_insert_table_data, delete_table_data as pg_delete_table_data},
        sql_execution::execute_sql as pg_execute_sql,
        monitoring::{get_active_queries as pg_get_active_queries, get_database_stats as pg_get_database_stats, get_table_sizes as pg_get_table_sizes, get_index_usage as pg_get_index_usage},
    },
};

// Store connection URLs instead of pools
pub type DbConnections = Arc<RwLock<HashMap<String, String>>>;

// Helper function to create a new client for each request
async fn create_client(url: &str) -> Result<(Client, tokio::task::JoinHandle<()>), String> {
    // Check if SSL is required from the URL query parameters
    let needs_ssl = url.contains("sslmode=require") || url.contains("sslmode=prefer") || url.contains("ssl=true");
    
    // Clean URL by removing SSL-related query parameters that tokio-postgres doesn't understand
    let cleaned_url = clean_postgres_url(url);
    
    if needs_ssl {
        create_ssl_client(&cleaned_url).await
    } else {
        create_no_ssl_client(&cleaned_url).await
    }
}

// Remove SSL-related query parameters from PostgreSQL URL
fn clean_postgres_url(url: &str) -> String {
    if let Some(question_mark_pos) = url.find('?') {
        let base_url = &url[..question_mark_pos];
        let query_string = &url[question_mark_pos + 1..];
        
        // Filter out SSL-related parameters
        let cleaned_params: Vec<&str> = query_string
            .split('&')
            .filter(|param| {
                !param.starts_with("sslmode=") && 
                !param.starts_with("ssl=") &&
                !param.starts_with("sslcert=") &&
                !param.starts_with("sslkey=") &&
                !param.starts_with("sslrootcert=")
            })
            .collect();
        
        if cleaned_params.is_empty() {
            base_url.to_string()
        } else {
            format!("{}?{}", base_url, cleaned_params.join("&"))
        }
    } else {
        url.to_string()
    }
}

async fn create_ssl_client(url: &str) -> Result<(Client, tokio::task::JoinHandle<()>), String> {
    // Create TLS connector
    let tls_connector = TlsConnector::new()
        .map_err(|e| format!("Failed to create TLS connector: {}", e))?;
    
    let postgres_tls_connector = MakeTlsConnector::new(tls_connector);
    let (client, connection) = tokio_postgres::connect(url, postgres_tls_connector)
        .await
        .map_err(|e| format!("Connection failed: {}", e))?;

    let connection_handle = tokio::spawn(async move {
        if let Err(e) = connection.await {
            eprintln!("Connection error: {}", e);
        }
    });

    Ok((client, connection_handle))
}

async fn create_no_ssl_client(url: &str) -> Result<(Client, tokio::task::JoinHandle<()>), String> {
    let (client, connection) = tokio_postgres::connect(url, NoTls)
        .await
        .map_err(|e| format!("Connection failed: {}", e))?;

    let connection_handle = tokio::spawn(async move {
        if let Err(e) = connection.await {
            eprintln!("Connection error: {}", e);
        }
    });

    Ok((client, connection_handle))
}

// Macro to simplify connection handling
macro_rules! with_connection {
    ($connections:expr, $connection_id:expr, $func:expr) => {
        {
            let conns = $connections.read().await;
            if let Some(url) = conns.get(&$connection_id) {
                let (client, connection_handle) = create_client(url).await?;
                let result = $func(&client).await;
                connection_handle.abort();
                result
            } else {
                Err(format!("Connection not found: {}", $connection_id))
            }
        }
    };
}

#[command]
pub async fn connect_database(
    connection_id: String,
    database_url: String,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    // Test connection by creating a temporary client
    let (client, connection_handle) = create_client(&database_url).await?;

    // Test basic query to ensure connection works
    let _rows = client.query("SELECT 1", &[]).await.map_err(|e| e.to_string())?;

    // Close test connection
    connection_handle.abort();

    // Store URL for future connections
    let mut conns = connections.write().await;
    conns.insert(connection_id.clone(), database_url);

    Ok(format!("Connected to database: {}", connection_id))
}

#[command]
pub async fn disconnect_database(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let mut conns = connections.write().await;
    conns.remove(&connection_id);

    Ok(format!("Disconnected from database: {}", connection_id))
}

#[command]
pub async fn get_tables(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<TableInfo>, String> {
    with_connection!(connections, connection_id, pg_get_tables)
}

#[command]
pub async fn get_system_tables(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<TableInfo>, String> {
    with_connection!(connections, connection_id, pg_get_system_tables)
}

#[command]
pub async fn get_table_data(
    connection_id: String,
    table_name: String,
    table_schema: Option<String>,
    limit: Option<i64>,
    connections: State<'_, DbConnections>,
) -> Result<TableData, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let limit = limit.unwrap_or(100);
        let schema = table_schema.as_deref();
        let result = pg_get_table_data(&client, &table_name, schema, limit).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn update_table_data(
    connection_id: String,
    table_name: String,
    updates: Vec<TableUpdate>,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_update_table_data(&client, &table_name, updates).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_table_schema(
    connection_id: String,
    table_name: String,
    table_schema: Option<String>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<ColumnSchema>, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_get_table_schema(&client, &table_name, table_schema.as_deref()).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn insert_table_data(
    connection_id: String,
    table_name: String,
    inserts: Vec<TableInsert>,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_insert_table_data(&client, &table_name, inserts).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_active_queries(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    with_connection!(connections, connection_id, pg_get_active_queries)
}

#[command]
pub async fn get_database_stats(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<serde_json::Value, String> {
    with_connection!(connections, connection_id, pg_get_database_stats)
}

#[command]
pub async fn get_table_sizes(
    connection_id: String,
    limit: Option<i32>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_get_table_sizes(&client, limit.unwrap_or(10)).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_index_usage(
    connection_id: String,
    limit: Option<i32>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_get_index_usage(&client, limit.unwrap_or(10)).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn execute_sql(
    connection_id: String,
    sql: String,
    connections: State<'_, DbConnections>,
) -> Result<serde_json::Value, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_execute_sql(&client, &sql).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_enums(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<EnumInfo>, String> {
    with_connection!(connections, connection_id, pg_get_enums)
}

#[command]
pub async fn preview_table_changes(
    table_name: String,
    operations: TableBatchOperations,
) -> Result<Vec<String>, String> {
    let mut queries = Vec::new();
    
    // Preview UPDATE queries
    for update in operations.updates {
        let value_display = format_value_for_preview(&update.value);
        let pk_display = format_value_for_preview(&update.primary_key);
        
        let query = format!(
            "UPDATE {} SET {} = {} WHERE id = {};",
            table_name, update.column, value_display, pk_display
        );
        queries.push(query);
    }
    
    // Preview INSERT queries  
    for insert_row in operations.inserts {
        if !insert_row.is_empty() {
            let columns: Vec<String> = insert_row.iter().map(|i| i.column.clone()).collect();
            let values: Vec<String> = insert_row.iter().map(|i| format_value_for_preview(&i.value)).collect();
            
            let query = format!(
                "INSERT INTO {} ({}) VALUES ({});",
                table_name,
                columns.join(", "),
                values.join(", ")
            );
            queries.push(query);
        }
    }
    
    // Preview DELETE queries
    for delete in operations.deletes {
        let pk_display = format_value_for_preview(&delete.primary_key);
        
        let query = format!(
            "DELETE FROM {} WHERE id = {};",
            table_name, pk_display
        );
        queries.push(query);
    }
    
    Ok(queries)
}

#[command]
pub async fn execute_table_batch_operations(
    connection_id: String,
    table_name: String,
    operations: TableBatchOperations,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        
        let mut results = Vec::new();
        
        // Execute DELETE operations first (to avoid foreign key conflicts)
        if !operations.deletes.is_empty() {
            let result = pg_delete_table_data(&client, &table_name, operations.deletes).await?;
            results.push(result);
        }
        
        // Execute UPDATE operations
        if !operations.updates.is_empty() {
            let result = pg_update_table_data(&client, &table_name, operations.updates).await?;
            results.push(result);
        }
        
        // Execute INSERT operations last
        for insert_row in operations.inserts {
            if !insert_row.is_empty() {
                let result = pg_insert_table_data(&client, &table_name, insert_row).await?;
                results.push(result);
            }
        }
        
        connection_handle.abort();
        Ok(results.join("; "))
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn delete_table_data(
    connection_id: String,
    table_name: String,
    deletes: Vec<TableDelete>,
    connections: State<'_, DbConnections>,
) -> Result<String, String> {
    let conns = connections.read().await;
    if let Some(url) = conns.get(&connection_id) {
        let (client, connection_handle) = create_client(url).await?;
        let result = pg_delete_table_data(&client, &table_name, deletes).await;
        connection_handle.abort();
        result
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

fn format_value_for_preview(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::Null => "NULL".to_string(),
        serde_json::Value::Bool(b) => if *b { "TRUE" } else { "FALSE" }.to_string(),
        serde_json::Value::Number(n) => n.to_string(),
        serde_json::Value::String(s) => format!("'{}'", s.replace('\'', "''")),
        serde_json::Value::Array(a) => format!("'{}'", serde_json::to_string(a).unwrap_or_default().replace('\'', "''")),
        serde_json::Value::Object(o) => format!("'{}'", serde_json::to_string(o).unwrap_or_default().replace('\'', "''"))
    }
}