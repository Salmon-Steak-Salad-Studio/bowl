use serde::{Deserialize, Serialize};
use sqlx::{Column, Pool, Row};

#[derive(Debug, Clone)]
pub enum DbPool {
    Postgres(Pool<sqlx::Postgres>),
    MySql(Pool<sqlx::MySql>),
    Sqlite(Pool<sqlx::Sqlite>),
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TableInfo {
    pub name: String,
    pub row_count: i64,
    pub schema: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TableData {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<serde_json::Value>>,
}

impl DbPool {
    pub async fn connect(database_url: &str) -> Result<Self, String> {
        if database_url.starts_with("postgresql://") || database_url.starts_with("postgres://") {
            let pool = sqlx::postgres::PgPoolOptions::new()
                .max_connections(5)
                .connect(database_url)
                .await
                .map_err(|e| e.to_string())?;
            Ok(DbPool::Postgres(pool))
        } else if database_url.starts_with("mysql://") {
            let pool = sqlx::mysql::MySqlPoolOptions::new()
                .max_connections(5)
                .connect(database_url)
                .await
                .map_err(|e| e.to_string())?;
            Ok(DbPool::MySql(pool))
        } else if database_url.starts_with("sqlite://") {
            let pool = sqlx::sqlite::SqlitePoolOptions::new()
                .max_connections(5)
                .connect(database_url)
                .await
                .map_err(|e| e.to_string())?;
            Ok(DbPool::Sqlite(pool))
        } else {
            Err("Unsupported database type".to_string())
        }
    }

    pub async fn get_tables(&self) -> Result<Vec<TableInfo>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        table_schema as schema,
                        table_name as name,
                        0 as row_count
                    FROM information_schema.tables
                    WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
                    ORDER BY table_name
                "#;
                
                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                let tables: Vec<TableInfo> = rows
                    .iter()
                    .map(|row| TableInfo {
                        schema: row.try_get("schema").ok(),
                        name: row.get("name"),
                        row_count: row.try_get("row_count").unwrap_or(0),
                    })
                    .collect();
                
                Ok(tables)
            }
            DbPool::MySql(pool) => {
                let query = r#"
                    SELECT 
                        table_name as name,
                        table_rows as row_count
                    FROM information_schema.tables
                    WHERE table_schema = DATABASE()
                    ORDER BY table_name
                "#;
                
                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                let tables: Vec<TableInfo> = rows
                    .iter()
                    .map(|row| TableInfo {
                        schema: None,
                        name: row.get("name"),
                        row_count: row.try_get("row_count").unwrap_or(0),
                    })
                    .collect();
                
                Ok(tables)
            }
            DbPool::Sqlite(pool) => {
                let query = r#"
                    SELECT 
                        name,
                        (SELECT COUNT(*) FROM sqlite_master AS sm WHERE sm.name = m.name) as row_count
                    FROM sqlite_master m
                    WHERE type='table' 
                    AND name NOT LIKE 'sqlite_%'
                    ORDER BY name
                "#;
                
                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                let mut tables = Vec::new();
                for row in rows {
                    let table_name: String = row.get("name");
                    
                    // Get actual row count for each table
                    let count_query = format!("SELECT COUNT(*) as cnt FROM {}", table_name);
                    let count_result = sqlx::query(&count_query)
                        .fetch_one(pool)
                        .await
                        .map_err(|e| e.to_string())?;
                    
                    let row_count: i64 = count_result.try_get("cnt").unwrap_or(0);
                    
                    tables.push(TableInfo {
                        schema: None,
                        name: table_name,
                        row_count,
                    });
                }
                
                Ok(tables)
            }
        }
    }

    pub async fn get_table_data(&self, table_name: &str, limit: i64) -> Result<TableData, String> {
        let query = format!("SELECT * FROM {} LIMIT {}", table_name, limit);
        
        match self {
            DbPool::Postgres(pool) => {
                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                if rows.is_empty() {
                    return Ok(TableData {
                        columns: vec![],
                        rows: vec![],
                    });
                }
                
                // Get column names from the first row
                let columns: Vec<String> = if let Some(first_row) = rows.first() {
                    first_row.columns()
                        .iter()
                        .map(|col| col.name().to_string())
                        .collect()
                } else {
                    vec![]
                };
                
                // Convert rows to JSON values
                let data_rows: Vec<Vec<serde_json::Value>> = rows
                    .iter()
                    .map(|row| {
                        columns.iter().map(|col_name| {
                            // Try different types and convert to JSON value
                            if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i32>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<f64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<bool>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else {
                                serde_json::Value::Null
                            }
                        }).collect()
                    })
                    .collect();
                
                Ok(TableData {
                    columns,
                    rows: data_rows,
                })
            }
            DbPool::MySql(pool) => {
                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                if rows.is_empty() {
                    return Ok(TableData {
                        columns: vec![],
                        rows: vec![],
                    });
                }
                
                let columns: Vec<String> = if let Some(first_row) = rows.first() {
                    first_row.columns()
                        .iter()
                        .map(|col| col.name().to_string())
                        .collect()
                } else {
                    vec![]
                };
                
                let data_rows: Vec<Vec<serde_json::Value>> = rows
                    .iter()
                    .map(|row| {
                        columns.iter().map(|col_name| {
                            if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i32>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<f64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<bool>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else {
                                serde_json::Value::Null
                            }
                        }).collect()
                    })
                    .collect();
                
                Ok(TableData {
                    columns,
                    rows: data_rows,
                })
            }
            DbPool::Sqlite(pool) => {
                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;
                
                if rows.is_empty() {
                    return Ok(TableData {
                        columns: vec![],
                        rows: vec![],
                    });
                }
                
                let columns: Vec<String> = if let Some(first_row) = rows.first() {
                    first_row.columns()
                        .iter()
                        .map(|col| col.name().to_string())
                        .collect()
                } else {
                    vec![]
                };
                
                let data_rows: Vec<Vec<serde_json::Value>> = rows
                    .iter()
                    .map(|row| {
                        columns.iter().map(|col_name| {
                            if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i32>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<i64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<f64>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else if let Ok(val) = row.try_get::<Option<bool>, _>(col_name.as_str()) {
                                serde_json::json!(val)
                            } else {
                                serde_json::Value::Null
                            }
                        }).collect()
                    })
                    .collect();
                
                Ok(TableData {
                    columns,
                    rows: data_rows,
                })
            }
        }
    }
}