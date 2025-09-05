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

#[derive(Debug, Serialize, Deserialize)]
pub struct TableUpdate {
    pub row: usize,
    pub column: String,
    pub value: serde_json::Value,
    pub primary_key: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TableInsert {
    pub column: String,
    pub value: serde_json::Value,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ColumnSchema {
    pub name: String,
    pub data_type: String,
    pub is_nullable: bool,
    pub is_primary: bool,
    pub default_value: Option<String>,
    pub max_length: Option<i64>,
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
                // Include all schemas, including system schemas
                let query = r#"
                    SELECT 
                        table_schema as schema,
                        table_name as name,
                        0 as row_count
                    FROM information_schema.tables
                    WHERE table_type IN ('BASE TABLE', 'VIEW')
                    ORDER BY table_schema, table_name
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
                    AND table_name NOT LIKE '\_%' ESCAPE '\'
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
                    AND name NOT LIKE '\_%' ESCAPE '\'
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

    pub async fn get_system_tables(&self) -> Result<Vec<TableInfo>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        table_schema as schema,
                        table_name as name,
                        0 as row_count
                    FROM information_schema.tables
                    WHERE table_schema NOT IN ('public')
                    ORDER BY table_schema, table_name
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
                    AND table_name LIKE '\_%' ESCAPE '\'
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
                    AND (name LIKE 'sqlite_%' OR name LIKE '\_%' ESCAPE '\')
                    ORDER BY name
                "#;

                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut tables = Vec::new();
                for row in rows {
                    let table_name: String = row.get("name");

                    // For SQLite, try to get actual row count
                    let count_query = format!("SELECT COUNT(*) as count FROM \"{}\"", table_name);
                    let row_count = match sqlx::query(&count_query).fetch_one(pool).await {
                        Ok(count_row) => count_row.try_get::<i64, _>("count").unwrap_or(0),
                        Err(_) => 0, // If counting fails, default to 0
                    };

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

    pub async fn get_table_data(
        &self,
        table_name: &str,
        table_schema: Option<&str>,
        limit: i64,
    ) -> Result<TableData, String> {
        // Build fully qualified table name with schema if provided
        let query = match self {
            DbPool::Postgres(_) => {
                // PostgreSQL uses schema.table notation
                if let Some(schema) = table_schema {
                    format!(
                        "SELECT * FROM \"{}\".\"{}\" LIMIT {}",
                        schema, table_name, limit
                    )
                } else {
                    format!("SELECT * FROM \"{}\" LIMIT {}", table_name, limit)
                }
            }
            DbPool::MySql(_) => {
                // MySQL uses database.table notation (schema is database in MySQL)
                if let Some(schema) = table_schema {
                    format!(
                        "SELECT * FROM `{}`.`{}` LIMIT {}",
                        schema, table_name, limit
                    )
                } else {
                    format!("SELECT * FROM `{}` LIMIT {}", table_name, limit)
                }
            }
            DbPool::Sqlite(_) => {
                // SQLite doesn't have schemas, just use table name
                format!("SELECT * FROM \"{}\" LIMIT {}", table_name, limit)
            }
        };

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
                    first_row
                        .columns()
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
                        columns
                            .iter()
                            .map(|col_name| {
                                // Try different types and convert to JSON value
                                if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i32>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<f64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<bool>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else {
                                    serde_json::Value::Null
                                }
                            })
                            .collect()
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
                    first_row
                        .columns()
                        .iter()
                        .map(|col| col.name().to_string())
                        .collect()
                } else {
                    vec![]
                };

                let data_rows: Vec<Vec<serde_json::Value>> = rows
                    .iter()
                    .map(|row| {
                        columns
                            .iter()
                            .map(|col_name| {
                                if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i32>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<f64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<bool>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else {
                                    serde_json::Value::Null
                                }
                            })
                            .collect()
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
                    first_row
                        .columns()
                        .iter()
                        .map(|col| col.name().to_string())
                        .collect()
                } else {
                    vec![]
                };

                let data_rows: Vec<Vec<serde_json::Value>> = rows
                    .iter()
                    .map(|row| {
                        columns
                            .iter()
                            .map(|col_name| {
                                if let Ok(val) = row.try_get::<Option<String>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i32>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<i64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<f64>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else if let Ok(val) =
                                    row.try_get::<Option<bool>, _>(col_name.as_str())
                                {
                                    serde_json::json!(val)
                                } else {
                                    serde_json::Value::Null
                                }
                            })
                            .collect()
                    })
                    .collect();

                Ok(TableData {
                    columns,
                    rows: data_rows,
                })
            }
        }
    }

    pub async fn update_table_data(
        &self,
        table_name: &str,
        updates: Vec<TableUpdate>,
    ) -> Result<String, String> {
        match self {
            DbPool::Postgres(pool) => {
                // Get primary key column name
                let pk_query = r#"
                    SELECT a.attname as column_name
                    FROM pg_index i
                    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
                    WHERE i.indrelid = $1::regclass AND i.indisprimary
                    LIMIT 1
                "#;

                let pk_result = sqlx::query(pk_query)
                    .bind(table_name)
                    .fetch_one(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let pk_column: String = pk_result.get("column_name");

                // Execute updates in a transaction
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                let updates_len = updates.len();
                for update in updates {
                    let query = format!(
                        "UPDATE {} SET {} = $1 WHERE {} = $2",
                        table_name, update.column, pk_column
                    );

                    // Extract actual values from JSON and bind them with proper types
                    let query_builder = match (&update.value, &update.primary_key) {
                        (serde_json::Value::Null, serde_json::Value::Number(pk)) if pk.is_i64() => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_i64())
                        }
                        (serde_json::Value::Null, serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_str())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v).bind(pk.as_i64())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_i64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_f64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_f64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_str())
                        }
                        (serde_json::Value::String(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_i64())
                        }
                        (serde_json::Value::String(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_str())
                        }
                        _ => {
                            // Fallback: convert to string
                            sqlx::query(&query)
                                .bind(update.value.as_str().unwrap_or(""))
                                .bind(update.primary_key.as_str().unwrap_or(""))
                        }
                    };

                    query_builder
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
            DbPool::MySql(pool) => {
                // Get primary key column name
                let pk_query = r#"
                    SELECT COLUMN_NAME as column_name
                    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
                    WHERE TABLE_SCHEMA = DATABASE()
                    AND TABLE_NAME = ?
                    AND CONSTRAINT_NAME = 'PRIMARY'
                    LIMIT 1
                "#;

                let pk_result = sqlx::query(pk_query)
                    .bind(table_name)
                    .fetch_one(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let pk_column: String = pk_result.get("column_name");

                // Execute updates in a transaction
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                let updates_len = updates.len();
                for update in updates {
                    let query = format!(
                        "UPDATE {} SET {} = ? WHERE {} = ?",
                        table_name, update.column, pk_column
                    );

                    // Extract actual values from JSON and bind them with proper types
                    let query_builder = match (&update.value, &update.primary_key) {
                        (serde_json::Value::Null, serde_json::Value::Number(pk)) if pk.is_i64() => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_i64())
                        }
                        (serde_json::Value::Null, serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_str())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v).bind(pk.as_i64())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_i64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_f64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_f64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_str())
                        }
                        (serde_json::Value::String(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_i64())
                        }
                        (serde_json::Value::String(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_str())
                        }
                        _ => {
                            // Fallback: convert to string
                            sqlx::query(&query)
                                .bind(update.value.as_str().unwrap_or(""))
                                .bind(update.primary_key.as_str().unwrap_or(""))
                        }
                    };

                    query_builder
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
            DbPool::Sqlite(pool) => {
                // Get primary key column name using PRAGMA
                let pk_query = format!("PRAGMA table_info({})", table_name);
                let rows = sqlx::query(&pk_query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut pk_column = String::new();
                for row in rows {
                    let pk: i32 = row.get("pk");
                    if pk > 0 {
                        pk_column = row.get("name");
                        break;
                    }
                }

                if pk_column.is_empty() {
                    return Err("No primary key found for table".to_string());
                }

                // Execute updates in a transaction
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                let updates_len = updates.len();
                for update in updates {
                    let query = format!(
                        "UPDATE {} SET {} = ? WHERE {} = ?",
                        table_name, update.column, pk_column
                    );

                    // Extract actual values from JSON and bind them with proper types
                    let query_builder = match (&update.value, &update.primary_key) {
                        (serde_json::Value::Null, serde_json::Value::Number(pk)) if pk.is_i64() => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_i64())
                        }
                        (serde_json::Value::Null, serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(None::<String>).bind(pk.as_str())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v).bind(pk.as_i64())
                        }
                        (serde_json::Value::Bool(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_i64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::Number(pk))
                            if v.is_f64() && pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_i64())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_i64()).bind(pk.as_str())
                        }
                        (serde_json::Value::Number(v), serde_json::Value::String(pk))
                            if v.is_f64() =>
                        {
                            sqlx::query(&query).bind(v.as_f64()).bind(pk.as_str())
                        }
                        (serde_json::Value::String(v), serde_json::Value::Number(pk))
                            if pk.is_i64() =>
                        {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_i64())
                        }
                        (serde_json::Value::String(v), serde_json::Value::String(pk)) => {
                            sqlx::query(&query).bind(v.as_str()).bind(pk.as_str())
                        }
                        _ => {
                            // Fallback: convert to string
                            sqlx::query(&query)
                                .bind(update.value.as_str().unwrap_or(""))
                                .bind(update.primary_key.as_str().unwrap_or(""))
                        }
                    };

                    query_builder
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
        }
    }

    pub async fn get_table_schema(&self, table_name: &str, table_schema: Option<&str>) -> Result<Vec<ColumnSchema>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        a.attname as column_name,
                        pg_catalog.format_type(a.atttypid, a.atttypmod) as data_type,
                        NOT a.attnotnull as is_nullable,
                        (SELECT EXISTS(
                            SELECT 1 FROM pg_index i 
                            WHERE i.indrelid = a.attrelid 
                            AND a.attnum = ANY(i.indkey) 
                            AND i.indisprimary
                        )) as is_primary,
                        pg_get_expr(ad.adbin, ad.adrelid) as default_value,
                        CASE 
                            WHEN a.atttypid = ANY('{1042,1043}'::int[]) THEN a.atttypmod - 4
                            ELSE NULL
                        END as max_length
                    FROM pg_attribute a
                    LEFT JOIN pg_attrdef ad ON a.attrelid = ad.adrelid AND a.attnum = ad.adnum
                    WHERE a.attrelid = $1::regclass
                    AND a.attnum > 0
                    AND NOT a.attisdropped
                    ORDER BY a.attnum
                "#;

                // Use schema-qualified name if schema is provided
                let qualified_name = if let Some(schema) = table_schema {
                    format!("{}.{}", schema, table_name)
                } else {
                    table_name.to_string()
                };

                let rows = sqlx::query(query)
                    .bind(&qualified_name)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let schema: Vec<ColumnSchema> = rows
                    .iter()
                    .map(|row| ColumnSchema {
                        name: row.get("column_name"),
                        data_type: row.get("data_type"),
                        is_nullable: row.get("is_nullable"),
                        is_primary: row.get("is_primary"),
                        default_value: row.try_get("default_value").ok(),
                        max_length: row.try_get("max_length").ok(),
                    })
                    .collect();

                Ok(schema)
            }
            DbPool::MySql(pool) => {
                // MySQL doesn't use schemas the same way, but we'll handle it for consistency
                let query = if table_schema.is_some() {
                    r#"
                        SELECT 
                            COLUMN_NAME as column_name,
                            COLUMN_TYPE as data_type,
                            IS_NULLABLE = 'YES' as is_nullable,
                            COLUMN_KEY = 'PRI' as is_primary,
                            COLUMN_DEFAULT as default_value,
                            CHARACTER_MAXIMUM_LENGTH as max_length
                        FROM INFORMATION_SCHEMA.COLUMNS
                        WHERE TABLE_SCHEMA = ?
                        AND TABLE_NAME = ?
                        ORDER BY ORDINAL_POSITION
                    "#
                } else {
                    r#"
                        SELECT 
                            COLUMN_NAME as column_name,
                            COLUMN_TYPE as data_type,
                            IS_NULLABLE = 'YES' as is_nullable,
                            COLUMN_KEY = 'PRI' as is_primary,
                            COLUMN_DEFAULT as default_value,
                            CHARACTER_MAXIMUM_LENGTH as max_length
                        FROM INFORMATION_SCHEMA.COLUMNS
                        WHERE TABLE_SCHEMA = DATABASE()
                        AND TABLE_NAME = ?
                        ORDER BY ORDINAL_POSITION
                    "#
                };

                let rows = if let Some(schema) = table_schema {
                    sqlx::query(query)
                        .bind(schema)
                        .bind(table_name)
                        .fetch_all(pool)
                        .await
                        .map_err(|e| e.to_string())?
                } else {
                    sqlx::query(query)
                        .bind(table_name)
                        .fetch_all(pool)
                        .await
                        .map_err(|e| e.to_string())?
                };

                let schema: Vec<ColumnSchema> = rows
                    .iter()
                    .map(|row| ColumnSchema {
                        name: row.get("column_name"),
                        data_type: row.get("data_type"),
                        is_nullable: row.get("is_nullable"),
                        is_primary: row.get("is_primary"),
                        default_value: row.try_get("default_value").ok(),
                        max_length: row.try_get("max_length").ok(),
                    })
                    .collect();

                Ok(schema)
            }
            DbPool::Sqlite(pool) => {
                let query = format!("PRAGMA table_info({})", table_name);
                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let schema: Vec<ColumnSchema> = rows
                    .iter()
                    .map(|row| {
                        let pk: i32 = row.get("pk");
                        let notnull: i32 = row.get("notnull");

                        ColumnSchema {
                            name: row.get("name"),
                            data_type: row.get("type"),
                            is_nullable: notnull == 0,
                            is_primary: pk > 0,
                            default_value: row.try_get("dflt_value").ok(),
                            max_length: None,
                        }
                    })
                    .collect();

                Ok(schema)
            }
        }
    }

    pub async fn insert_table_data(
        &self,
        table_name: &str,
        inserts: Vec<TableInsert>,
    ) -> Result<String, String> {
        if inserts.is_empty() {
            return Ok("No data to insert".to_string());
        }

        let columns: Vec<String> = inserts.iter().map(|i| i.column.clone()).collect();
        let placeholders = match self {
            DbPool::Postgres(_) => (1..=inserts.len())
                .map(|i| format!("${}", i))
                .collect::<Vec<_>>()
                .join(", "),
            _ => vec!["?"; inserts.len()].join(", "),
        };

        let query = format!(
            "INSERT INTO {} ({}) VALUES ({})",
            table_name,
            columns.join(", "),
            placeholders
        );

        match self {
            DbPool::Postgres(pool) => {
                let mut query_builder = sqlx::query(&query);

                for insert in &inserts {
                    query_builder = match &insert.value {
                        serde_json::Value::Null => query_builder.bind(None::<String>),
                        serde_json::Value::Bool(v) => query_builder.bind(v),
                        serde_json::Value::Number(v) if v.is_i64() => {
                            query_builder.bind(v.as_i64())
                        }
                        serde_json::Value::Number(v) if v.is_f64() => {
                            query_builder.bind(v.as_f64())
                        }
                        serde_json::Value::String(v) => query_builder.bind(v.as_str()),
                        _ => query_builder.bind(insert.value.to_string()),
                    };
                }

                query_builder
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Inserted 1 row".to_string())
            }
            DbPool::MySql(pool) => {
                let mut query_builder = sqlx::query(&query);

                for insert in &inserts {
                    query_builder = match &insert.value {
                        serde_json::Value::Null => query_builder.bind(None::<String>),
                        serde_json::Value::Bool(v) => query_builder.bind(v),
                        serde_json::Value::Number(v) if v.is_i64() => {
                            query_builder.bind(v.as_i64())
                        }
                        serde_json::Value::Number(v) if v.is_f64() => {
                            query_builder.bind(v.as_f64())
                        }
                        serde_json::Value::String(v) => query_builder.bind(v.as_str()),
                        _ => query_builder.bind(insert.value.to_string()),
                    };
                }

                query_builder
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Inserted 1 row".to_string())
            }
            DbPool::Sqlite(pool) => {
                let mut query_builder = sqlx::query(&query);

                for insert in &inserts {
                    query_builder = match &insert.value {
                        serde_json::Value::Null => query_builder.bind(None::<String>),
                        serde_json::Value::Bool(v) => query_builder.bind(v),
                        serde_json::Value::Number(v) if v.is_i64() => {
                            query_builder.bind(v.as_i64())
                        }
                        serde_json::Value::Number(v) if v.is_f64() => {
                            query_builder.bind(v.as_f64())
                        }
                        serde_json::Value::String(v) => query_builder.bind(v.as_str()),
                        _ => query_builder.bind(insert.value.to_string()),
                    };
                }

                query_builder
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Inserted 1 row".to_string())
            }
        }
    }

    pub async fn get_active_queries(&self) -> Result<Vec<serde_json::Value>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        pid,
                        usename,
                        application_name,
                        state,
                        query_start,
                        now() - query_start AS duration,
                        query
                    FROM pg_stat_activity 
                    WHERE state = 'active' 
                      AND pid != pg_backend_pid()
                    ORDER BY duration DESC
                "#;

                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in &rows {
                    let mut map = serde_json::Map::new();
                    map.insert("pid".to_string(), serde_json::json!(row.try_get::<i32, _>("pid").unwrap_or(0)));
                    map.insert("usename".to_string(), serde_json::json!(row.try_get::<String, _>("usename").unwrap_or_else(|_| "".to_string())));
                    map.insert("application_name".to_string(), serde_json::json!(row.try_get::<String, _>("application_name").unwrap_or_else(|_| "".to_string())));
                    map.insert("state".to_string(), serde_json::json!(row.try_get::<String, _>("state").unwrap_or_else(|_| "".to_string())));
                    map.insert("query_start".to_string(), serde_json::json!(row.try_get::<String, _>("query_start").unwrap_or_else(|_| "".to_string())));
                    map.insert("duration".to_string(), serde_json::json!(row.try_get::<String, _>("duration").unwrap_or_else(|_| "00:00:00".to_string())));
                    map.insert("query".to_string(), serde_json::json!(row.try_get::<String, _>("query").unwrap_or_else(|_| "".to_string())));
                    results.push(serde_json::Value::Object(map));
                }
                Ok(results)
            }
            _ => Ok(Vec::new()) // Not implemented for other databases yet
        }
    }

    pub async fn get_database_stats(&self) -> Result<serde_json::Value, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        d.datname,
                        d.numbackends,
                        d.xact_commit,
                        d.xact_rollback,
                        d.blks_read,
                        d.blks_hit,
                        CASE 
                            WHEN (d.blks_hit + d.blks_read) = 0 THEN 0
                            ELSE d.blks_hit::float / (d.blks_hit + d.blks_read)
                        END as cache_hit_ratio,
                        d.tup_returned,
                        d.tup_fetched
                    FROM pg_stat_database d
                    WHERE d.datname = current_database()
                "#;

                let row = sqlx::query(query)
                    .fetch_one(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut map = serde_json::Map::new();
                map.insert("datname".to_string(), serde_json::json!(row.try_get::<String, _>("datname").unwrap_or_else(|_| "".to_string())));
                map.insert("numbackends".to_string(), serde_json::json!(row.try_get::<i32, _>("numbackends").unwrap_or(0)));
                map.insert("xact_commit".to_string(), serde_json::json!(row.try_get::<i64, _>("xact_commit").unwrap_or(0)));
                map.insert("xact_rollback".to_string(), serde_json::json!(row.try_get::<i64, _>("xact_rollback").unwrap_or(0)));
                map.insert("blks_read".to_string(), serde_json::json!(row.try_get::<i64, _>("blks_read").unwrap_or(0)));
                map.insert("blks_hit".to_string(), serde_json::json!(row.try_get::<i64, _>("blks_hit").unwrap_or(0)));
                map.insert("cache_hit_ratio".to_string(), serde_json::json!(row.try_get::<f64, _>("cache_hit_ratio").unwrap_or(0.0)));
                map.insert("tup_returned".to_string(), serde_json::json!(row.try_get::<i64, _>("tup_returned").unwrap_or(0)));
                map.insert("tup_fetched".to_string(), serde_json::json!(row.try_get::<i64, _>("tup_fetched").unwrap_or(0)));
                
                Ok(serde_json::Value::Object(map))
            }
            _ => Ok(serde_json::json!({})) // Not implemented for other databases yet
        }
    }

    pub async fn get_table_sizes(&self, limit: i32) -> Result<Vec<serde_json::Value>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = format!(r#"
                    SELECT 
                        n.nspname as schemaname,
                        c.relname as tablename,
                        pg_size_pretty(pg_total_relation_size(c.oid)) as size,
                        pg_total_relation_size(c.oid) as raw_size
                    FROM pg_class c
                    LEFT JOIN pg_namespace n ON n.oid = c.relnamespace
                    WHERE c.relkind IN ('r', 'm')
                      AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
                    ORDER BY pg_total_relation_size(c.oid) DESC
                    LIMIT {}
                "#, limit);

                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in &rows {
                    let mut map = serde_json::Map::new();
                    map.insert("schemaname".to_string(), serde_json::json!(row.try_get::<String, _>("schemaname").unwrap_or_else(|_| "".to_string())));
                    map.insert("tablename".to_string(), serde_json::json!(row.try_get::<String, _>("tablename").unwrap_or_else(|_| "".to_string())));
                    map.insert("size".to_string(), serde_json::json!(row.try_get::<String, _>("size").unwrap_or_else(|_| "0 bytes".to_string())));
                    map.insert("raw_size".to_string(), serde_json::json!(row.try_get::<i64, _>("raw_size").unwrap_or(0)));
                    results.push(serde_json::Value::Object(map));
                }
                Ok(results)
            }
            _ => Ok(Vec::new()) // Not implemented for other databases yet
        }
    }

    pub async fn get_index_usage(&self, limit: i32) -> Result<Vec<serde_json::Value>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = format!(r#"
                    SELECT 
                        s.schemaname,
                        s.relname as tablename,
                        s.indexrelname as indexname,
                        s.idx_scan,
                        s.idx_tup_read,
                        s.idx_tup_fetch
                    FROM pg_stat_user_indexes s
                    ORDER BY s.idx_scan DESC
                    LIMIT {}
                "#, limit);

                let rows = sqlx::query(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in &rows {
                    let mut map = serde_json::Map::new();
                    map.insert("schemaname".to_string(), serde_json::json!(row.try_get::<String, _>("schemaname").unwrap_or_else(|_| "".to_string())));
                    map.insert("tablename".to_string(), serde_json::json!(row.try_get::<String, _>("tablename").unwrap_or_else(|_| "".to_string())));
                    map.insert("indexname".to_string(), serde_json::json!(row.try_get::<String, _>("indexname").unwrap_or_else(|_| "".to_string())));
                    map.insert("idx_scan".to_string(), serde_json::json!(row.try_get::<i64, _>("idx_scan").unwrap_or(0)));
                    map.insert("idx_tup_read".to_string(), serde_json::json!(row.try_get::<i64, _>("idx_tup_read").unwrap_or(0)));
                    map.insert("idx_tup_fetch".to_string(), serde_json::json!(row.try_get::<i64, _>("idx_tup_fetch").unwrap_or(0)));
                    results.push(serde_json::Value::Object(map));
                }
                Ok(results)
            }
            _ => Ok(Vec::new()) // Not implemented for other databases yet
        }
    }
}
