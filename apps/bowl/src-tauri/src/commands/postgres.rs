use std::collections::HashMap;
use std::sync::Arc;
use tauri::{command, State};
use tokio::sync::RwLock;
use tokio_postgres::{Client, NoTls};
use postgres_native_tls::{MakeTlsConnector, TlsConnector as PgTlsConnector};
use native_tls::TlsConnector as NativeTlsConnector;
use deadpool_postgres::{Config, Pool, PoolError, Runtime};

use crate::database::{
    types::{TableData, TableInfo, TableInsert, TableUpdate, TableDelete, TableBatchOperations, ColumnSchema},
    enums::{EnumInfo, get_enums as pg_get_enums},
    postgres::{
        table_operations::{get_tables as pg_get_tables, get_system_tables as pg_get_system_tables, get_table_data as pg_get_table_data, get_table_schema as pg_get_table_schema, update_table_data as pg_update_table_data, insert_table_data as pg_insert_table_data, delete_table_data as pg_delete_table_data},
        sql_execution::execute_sql as pg_execute_sql,
        monitoring::{get_active_queries as pg_get_active_queries, get_database_stats as pg_get_database_stats, get_table_sizes as pg_get_table_sizes, get_index_usage as pg_get_index_usage},
    },
};

// Store connection pools instead of URLs
pub type DbConnections = Arc<RwLock<HashMap<String, Pool>>>;

// Create connection pool with SSL support
async fn create_connection_pool(database_url: &str) -> Result<Pool, String> {
    // Parse the URL to determine SSL requirements
    let needs_ssl = database_url.contains("ssl=true") || 
                   database_url.contains("sslmode=require") || 
                   database_url.contains("neon.tech") || 
                   database_url.contains("amazonaws.com");

    let mut config = Config::new();
    
    if needs_ssl {
        let cleaned_url = clean_postgres_url_for_ssl(database_url);
        config.url = Some(cleaned_url);
        
        // Create SSL connector
        let native_connector = NativeTlsConnector::builder()
            .danger_accept_invalid_certs(false)
            .build()
            .map_err(|e| format!("Failed to create TLS connector: {}", e))?;
        let connector = MakeTlsConnector::new(native_connector);
        
        config.manager = Some(deadpool_postgres::ManagerConfig {
            recycling_method: deadpool_postgres::RecyclingMethod::Fast,
        });
        
        let pool = config.create_pool(Some(Runtime::Tokio1), connector)
            .map_err(|e| format!("Failed to create SSL pool: {}", e))?;
        
        Ok(pool)
    } else {
        let cleaned_url = clean_postgres_url_for_no_ssl(database_url);
        config.url = Some(cleaned_url);
        
        config.manager = Some(deadpool_postgres::ManagerConfig {
            recycling_method: deadpool_postgres::RecyclingMethod::Fast,
        });
        
        let pool = config.create_pool(Some(Runtime::Tokio1), NoTls)
            .map_err(|e| format!("Failed to create NoTLS pool: {}", e))?;
        
        Ok(pool)
    }
}

// Create SSL client for cloud databases
async fn create_ssl_client(url: &str) -> Result<(Client, tokio::task::JoinHandle<()>), String> {
    println!("Creating SSL connection for: {}", url);
    
    // Clean SSL parameters from URL for tokio-postgres
    let cleaned_url = clean_postgres_url_for_ssl(url);
    println!("Cleaned SSL URL: {}", cleaned_url);
    
    let native_connector = NativeTlsConnector::builder()
        .danger_accept_invalid_certs(false)
        .build()
        .map_err(|e| format!("Failed to create TLS connector: {}", e))?;
        
    let connector = MakeTlsConnector::new(native_connector);
    
    let (client, connection) = tokio_postgres::connect(&cleaned_url, connector)
        .await
        .map_err(|e| format!("SSL connection failed: {}", e))?;

    let connection_handle = tokio::spawn(async move {
        if let Err(e) = connection.await {
            eprintln!("SSL connection error: {}", e);
        }
    });

    Ok((client, connection_handle))
}

// Clean SSL-related parameters from URL for SSL connections
fn clean_postgres_url_for_ssl(url: &str) -> String {
    if let Some(question_mark_pos) = url.find('?') {
        let base_url = &url[..question_mark_pos];
        let query_string = &url[question_mark_pos + 1..];
        
        // Filter out SSL-related parameters that tokio-postgres doesn't understand
        let cleaned_params: Vec<String> = query_string
            .split('&')
            .filter(|param| {
                !param.starts_with("ssl=") &&
                !param.starts_with("sslmode=") &&
                !param.starts_with("sslcert=") &&
                !param.starts_with("sslkey=") &&
                !param.starts_with("sslrootcert=")
            })
            .map(|s| s.to_string())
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

// Ensure sslmode=disable is set for NoTls connections  
fn clean_postgres_url_for_no_ssl(url: &str) -> String {
    println!("Cleaning URL for NoSSL: {}", url);
    
    let result = if let Some(question_mark_pos) = url.find('?') {
        let base_url = &url[..question_mark_pos];
        let query_string = &url[question_mark_pos + 1..];
        
        // Filter out existing SSL-related parameters and add sslmode=disable
        let mut cleaned_params: Vec<String> = query_string
            .split('&')
            .filter(|param| {
                !param.starts_with("sslmode=") && 
                !param.starts_with("ssl=") &&
                !param.starts_with("sslcert=") &&
                !param.starts_with("sslkey=") &&
                !param.starts_with("sslrootcert=")
            })
            .map(|s| s.to_string())
            .collect();
        
        // Always add sslmode=disable for NoTls
        cleaned_params.push("sslmode=disable".to_string());
        
        format!("{}?{}", base_url, cleaned_params.join("&"))
    } else {
        // No query params, just add sslmode=disable
        format!("{}?sslmode=disable", url)
    };
    
    println!("Cleaned NoSSL URL: {}", result);
    result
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

// Macro to simplify pool connection handling
macro_rules! with_pool_connection {
    ($connections:expr, $connection_id:expr, $func:expr) => {
        {
            let conns = $connections.read().await;
            if let Some(pool) = conns.get(&$connection_id) {
                let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
                $func(&*client).await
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
    // Create connection pool
    let pool = create_connection_pool(&database_url).await?;

    // Test connection by getting a client from the pool
    let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;

    // Test basic query to ensure connection works
    let _rows = client.query("SELECT 1", &[]).await.map_err(|e| e.to_string())?;

    // Store pool for future connections
    let mut conns = connections.write().await;
    conns.insert(connection_id.clone(), pool);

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
    with_pool_connection!(connections, connection_id, pg_get_tables)
}

#[command]
pub async fn get_system_tables(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<TableInfo>, String> {
    with_pool_connection!(connections, connection_id, pg_get_system_tables)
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        let limit = limit.unwrap_or(100);
        let schema = table_schema.as_deref();
        pg_get_table_data(&*client, &table_name, schema, limit).await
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_update_table_data(&*client, &table_name, updates).await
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_get_table_schema(&*client, &table_name, table_schema.as_deref()).await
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_insert_table_data(&*client, &table_name, inserts).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_active_queries(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    with_pool_connection!(connections, connection_id, pg_get_active_queries)
}

#[command]
pub async fn get_database_stats(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<serde_json::Value, String> {
    with_pool_connection!(connections, connection_id, pg_get_database_stats)
}

#[command]
pub async fn get_table_sizes(
    connection_id: String,
    limit: Option<i32>,
    connections: State<'_, DbConnections>,
) -> Result<Vec<serde_json::Value>, String> {
    let conns = connections.read().await;
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_get_table_sizes(&*client, limit.unwrap_or(10)).await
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_get_index_usage(&*client, limit.unwrap_or(10)).await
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_execute_sql(&*client, &sql).await
    } else {
        Err(format!("Connection not found: {}", connection_id))
    }
}

#[command]
pub async fn get_enums(
    connection_id: String,
    connections: State<'_, DbConnections>,
) -> Result<Vec<EnumInfo>, String> {
    with_pool_connection!(connections, connection_id, pg_get_enums)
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        
        let mut results = Vec::new();
        
        // Execute DELETE operations first (to avoid foreign key conflicts)
        if !operations.deletes.is_empty() {
            let result = pg_delete_table_data(&*client, &table_name, operations.deletes).await?;
            results.push(result);
        }
        
        // Execute UPDATE operations
        if !operations.updates.is_empty() {
            let result = pg_update_table_data(&*client, &table_name, operations.updates).await?;
            results.push(result);
        }
        
        // Execute INSERT operations last
        for insert_row in operations.inserts {
            if !insert_row.is_empty() {
                let result = pg_insert_table_data(&*client, &table_name, insert_row).await?;
                results.push(result);
            }
        }
        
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
    if let Some(pool) = conns.get(&connection_id) {
        let client = pool.get().await.map_err(|e| format!("Pool connection failed: {}", e))?;
        pg_delete_table_data(&*client, &table_name, deletes).await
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