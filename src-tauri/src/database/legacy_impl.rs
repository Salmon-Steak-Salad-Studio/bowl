use super::legacy::DbPool;
use super::types::{ColumnSchema, TableData, TableInfo, TableInsert, TableUpdate};
use serde_json::Value as JsonValue;
use sqlx::{Column, Row};

impl DbPool {
    pub async fn get_tables(&self) -> Result<Vec<TableInfo>, String> {
        match self {
            DbPool::Postgres(pool) => {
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
                        0 as row_count
                    FROM sqlite_master
                    WHERE type='table' 
                    AND name NOT LIKE 'sqlite_%'
                    ORDER BY name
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
                        row_count: 0,
                    })
                    .collect();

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
                        row_count: 0,
                    })
                    .collect();

                Ok(tables)
            }
            _ => Ok(Vec::new()),
        }
    }

    pub async fn get_table_data(
        &self,
        table_name: &str,
        table_schema: Option<&str>,
        limit: i64,
    ) -> Result<TableData, String> {
        let query = match self {
            DbPool::Postgres(_) => {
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
                format!("SELECT * FROM \"{}\" LIMIT {}", table_name, limit)
            }
        };

        match self {
            DbPool::Postgres(pool) => {
                // Use raw query to completely bypass prepared statement caching
                use sqlx::postgres::PgRow;
                
                let rows: Vec<PgRow> = sqlx::raw_sql(&query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                if rows.is_empty() {
                    return Ok(TableData {
                        columns: Vec::new(),
                        rows: Vec::new(),
                    });
                }

                let columns: Vec<String> = rows[0]
                    .columns()
                    .iter()
                    .map(|col| col.name().to_string())
                    .collect();

                let mut data_rows = Vec::new();
                for row in rows {
                    let mut row_data = Vec::new();
                    for (i, _col) in row.columns().iter().enumerate() {
                        let value = if let Ok(v) = row.try_get::<Option<String>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<i32>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<i64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<f64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<bool>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<JsonValue>, _>(i) {
                            serde_json::json!(v)
                        } else {
                            JsonValue::Null
                        };
                        row_data.push(value);
                    }
                    data_rows.push(row_data);
                }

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
                        columns: Vec::new(),
                        rows: Vec::new(),
                    });
                }

                let columns: Vec<String> = rows[0]
                    .columns()
                    .iter()
                    .map(|col| col.name().to_string())
                    .collect();

                let mut data_rows = Vec::new();
                for row in rows {
                    let mut row_data = Vec::new();
                    for (i, _col) in row.columns().iter().enumerate() {
                        let value = if let Ok(v) = row.try_get::<Option<String>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<i32>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<i64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<f64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<bool>, _>(i) {
                            serde_json::json!(v)
                        } else {
                            JsonValue::Null
                        };
                        row_data.push(value);
                    }
                    data_rows.push(row_data);
                }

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
                        columns: Vec::new(),
                        rows: Vec::new(),
                    });
                }

                let columns: Vec<String> = rows[0]
                    .columns()
                    .iter()
                    .map(|col| col.name().to_string())
                    .collect();

                let mut data_rows = Vec::new();
                for row in rows {
                    let mut row_data = Vec::new();
                    for (i, _col) in row.columns().iter().enumerate() {
                        let value = if let Ok(v) = row.try_get::<Option<String>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<i64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<f64>, _>(i) {
                            serde_json::json!(v)
                        } else if let Ok(v) = row.try_get::<Option<bool>, _>(i) {
                            serde_json::json!(v)
                        } else {
                            JsonValue::Null
                        };
                        row_data.push(value);
                    }
                    data_rows.push(row_data);
                }

                Ok(TableData {
                    columns,
                    rows: data_rows,
                })
            }
        }
    }

    pub async fn get_table_schema(
        &self,
        table_name: &str,
        table_schema: Option<&str>,
    ) -> Result<Vec<ColumnSchema>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let schema = table_schema.unwrap_or("public");
                let query = r#"
                    SELECT 
                        column_name,
                        data_type,
                        is_nullable,
                        column_default,
                        character_maximum_length
                    FROM information_schema.columns
                    WHERE table_schema = $1
                    AND table_name = $2
                    ORDER BY ordinal_position
                "#;

                let rows = sqlx::query(query)
                    .bind(schema)
                    .bind(table_name)
                    .persistent(false) // Disable prepared statement caching to avoid schema change issues
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let columns: Vec<ColumnSchema> = rows
                    .iter()
                    .map(|row| ColumnSchema {
                        name: row.get("column_name"),
                        data_type: row.get("data_type"),
                        is_nullable: row.get::<&str, _>("is_nullable") == "YES",
                        is_primary: false, // Would need additional query
                        default_value: row.try_get("column_default").ok(),
                        max_length: row.try_get("character_maximum_length").ok(),
                    })
                    .collect();

                Ok(columns)
            }
            _ => Ok(Vec::new()),
        }
    }

    pub async fn update_table_data(
        &self,
        table_name: &str,
        updates: Vec<TableUpdate>,
    ) -> Result<String, String> {
        match self {
            DbPool::Postgres(pool) => {
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                // Get the primary key column name from schema
                let schema_query = r#"
                    SELECT column_name
                    FROM information_schema.key_column_usage
                    WHERE table_name = $1
                    AND constraint_name = (
                        SELECT constraint_name 
                        FROM information_schema.table_constraints
                        WHERE table_name = $1
                        AND constraint_type = 'PRIMARY KEY'
                    )
                    LIMIT 1
                "#;

                let primary_key_column: String = sqlx::query_scalar(schema_query)
                    .bind(table_name)
                    .fetch_optional(&mut *tx)
                    .await
                    .map_err(|e| e.to_string())?
                    .unwrap_or_else(|| {
                        // Fallback to first column if no primary key defined
                        "id".to_string()
                    });

                let updates_len = updates.len();
                for update in updates {
                    // Convert value to appropriate SQL format
                    let value_sql = match &update.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "TRUE" } else { "FALSE" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    };

                    // Convert primary key to appropriate SQL format
                    let pk_sql = match &update.primary_key {
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        _ => return Err("Invalid primary key type".to_string()),
                    };

                    let query = format!(
                        "UPDATE {} SET {} = {} WHERE {} = {}",
                        table_name, update.column, value_sql, primary_key_column, pk_sql
                    );

                    sqlx::query(&query)
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
            DbPool::MySql(pool) => {
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                // For MySQL, we'll use the first column as primary key for now
                let primary_key_column = "id";
                let updates_len = updates.len();

                for update in updates {
                    // Convert value to appropriate SQL format
                    let value_sql = match &update.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "TRUE" } else { "FALSE" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    };

                    // Convert primary key to appropriate SQL format
                    let pk_sql = match &update.primary_key {
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        _ => return Err("Invalid primary key type".to_string()),
                    };

                    let query = format!(
                        "UPDATE {} SET {} = {} WHERE {} = {}",
                        table_name, update.column, value_sql, primary_key_column, pk_sql
                    );

                    sqlx::query(&query)
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
            DbPool::Sqlite(pool) => {
                let mut tx = pool.begin().await.map_err(|e| e.to_string())?;

                // For SQLite, we'll use the first column as primary key for now
                let primary_key_column = "id";
                let updates_len = updates.len();

                for update in updates {
                    // Convert value to appropriate SQL format
                    let value_sql = match &update.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "1" } else { "0" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    };

                    // Convert primary key to appropriate SQL format
                    let pk_sql = match &update.primary_key {
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        _ => return Err("Invalid primary key type".to_string()),
                    };

                    let query = format!(
                        "UPDATE {} SET {} = {} WHERE {} = {}",
                        table_name, update.column, value_sql, primary_key_column, pk_sql
                    );

                    sqlx::query(&query)
                        .execute(&mut *tx)
                        .await
                        .map_err(|e| e.to_string())?;
                }

                tx.commit().await.map_err(|e| e.to_string())?;
                Ok(format!("Updated {} rows", updates_len))
            }
        }
    }

    pub async fn insert_table_data(
        &self,
        table_name: &str,
        inserts: Vec<TableInsert>,
    ) -> Result<String, String> {
        if inserts.is_empty() {
            return Ok("No inserts to perform".to_string());
        }

        match self {
            DbPool::Postgres(pool) => {
                // Group inserts by column names to build a single INSERT statement
                let columns: Vec<String> = inserts.iter().map(|i| i.column.clone()).collect();
                let values: Vec<String> = inserts
                    .iter()
                    .map(|insert| match &insert.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "TRUE" } else { "FALSE" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    })
                    .collect();

                let query = format!(
                    "INSERT INTO {} ({}) VALUES ({})",
                    table_name,
                    columns.join(", "),
                    values.join(", ")
                );

                sqlx::query(&query)
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Insert completed successfully".to_string())
            }
            DbPool::MySql(pool) => {
                // Group inserts by column names to build a single INSERT statement
                let columns: Vec<String> = inserts.iter().map(|i| i.column.clone()).collect();
                let values: Vec<String> = inserts
                    .iter()
                    .map(|insert| match &insert.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "TRUE" } else { "FALSE" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    })
                    .collect();

                let query = format!(
                    "INSERT INTO {} ({}) VALUES ({})",
                    table_name,
                    columns.join(", "),
                    values.join(", ")
                );

                sqlx::query(&query)
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Insert completed successfully".to_string())
            }
            DbPool::Sqlite(pool) => {
                // Group inserts by column names to build a single INSERT statement
                let columns: Vec<String> = inserts.iter().map(|i| i.column.clone()).collect();
                let values: Vec<String> = inserts
                    .iter()
                    .map(|insert| match &insert.value {
                        JsonValue::Null => "NULL".to_string(),
                        JsonValue::Bool(b) => if *b { "1" } else { "0" }.to_string(),
                        JsonValue::Number(n) => n.to_string(),
                        JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
                        JsonValue::Array(a) => format!(
                            "'{}'",
                            serde_json::to_string(a)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                        JsonValue::Object(o) => format!(
                            "'{}'",
                            serde_json::to_string(o)
                                .unwrap_or_default()
                                .replace('\'', "''")
                        ),
                    })
                    .collect();

                let query = format!(
                    "INSERT INTO {} ({}) VALUES ({})",
                    table_name,
                    columns.join(", "),
                    values.join(", ")
                );

                sqlx::query(&query)
                    .execute(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                Ok("Insert completed successfully".to_string())
            }
        }
    }

    pub async fn get_active_queries(&self) -> Result<Vec<JsonValue>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        pid,
                        usename,
                        application_name,
                        client_addr::text,
                        state,
                        query,
                        extract(epoch from (now() - query_start))::int as duration_seconds
                    FROM pg_stat_activity
                    WHERE state != 'idle'
                    ORDER BY query_start DESC
                "#;

                let rows = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in rows {
                    let mut obj = serde_json::Map::new();
                    obj.insert(
                        "pid".to_string(),
                        serde_json::json!(row.try_get::<i32, _>("pid").ok()),
                    );
                    obj.insert(
                        "username".to_string(),
                        serde_json::json!(row.try_get::<String, _>("usename").ok()),
                    );
                    obj.insert(
                        "application".to_string(),
                        serde_json::json!(row.try_get::<String, _>("application_name").ok()),
                    );
                    obj.insert(
                        "client_addr".to_string(),
                        serde_json::json!(row.try_get::<String, _>("client_addr").ok()),
                    );
                    obj.insert(
                        "state".to_string(),
                        serde_json::json!(row.try_get::<String, _>("state").ok()),
                    );
                    obj.insert(
                        "query".to_string(),
                        serde_json::json!(row.try_get::<String, _>("query").ok()),
                    );
                    obj.insert(
                        "duration_seconds".to_string(),
                        serde_json::json!(row.try_get::<i32, _>("duration_seconds").ok()),
                    );
                    results.push(JsonValue::Object(obj));
                }

                Ok(results)
            }
            _ => Ok(Vec::new()),
        }
    }

    pub async fn get_database_stats(&self) -> Result<JsonValue, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        pg_database_size(current_database()) as database_size,
                        numbackends as active_connections,
                        xact_commit as transactions_committed,
                        xact_rollback as transactions_rolled_back,
                        blks_read as blocks_read,
                        blks_hit as blocks_hit,
                        tup_returned as tuples_returned,
                        tup_fetched as tuples_fetched,
                        tup_inserted as tuples_inserted,
                        tup_updated as tuples_updated,
                        tup_deleted as tuples_deleted
                    FROM pg_stat_database
                    WHERE datname = current_database()
                "#;

                let row = sqlx::query(query)
                    .fetch_one(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut obj = serde_json::Map::new();
                obj.insert(
                    "database_size".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("database_size").ok()),
                );
                obj.insert(
                    "active_connections".to_string(),
                    serde_json::json!(row.try_get::<i32, _>("active_connections").ok()),
                );
                obj.insert(
                    "transactions_committed".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("transactions_committed").ok()),
                );
                obj.insert(
                    "transactions_rolled_back".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("transactions_rolled_back").ok()),
                );
                obj.insert(
                    "blocks_read".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("blocks_read").ok()),
                );
                obj.insert(
                    "blocks_hit".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("blocks_hit").ok()),
                );
                obj.insert(
                    "tuples_returned".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("tuples_returned").ok()),
                );
                obj.insert(
                    "tuples_fetched".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("tuples_fetched").ok()),
                );
                obj.insert(
                    "tuples_inserted".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("tuples_inserted").ok()),
                );
                obj.insert(
                    "tuples_updated".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("tuples_updated").ok()),
                );
                obj.insert(
                    "tuples_deleted".to_string(),
                    serde_json::json!(row.try_get::<i64, _>("tuples_deleted").ok()),
                );

                Ok(JsonValue::Object(obj))
            }
            _ => Ok(JsonValue::Object(serde_json::Map::new())),
        }
    }

    pub async fn get_table_sizes(&self, limit: i32) -> Result<Vec<JsonValue>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        schemaname as schema_name,
                        tablename as table_name,
                        pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
                        pg_total_relation_size(schemaname||'.'||tablename) as size_bytes
                    FROM pg_tables
                    WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
                    ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
                    LIMIT $1
                "#;

                let rows = sqlx::query(query)
                    .bind(limit)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in rows {
                    let mut obj = serde_json::Map::new();
                    obj.insert(
                        "schema_name".to_string(),
                        serde_json::json!(row.try_get::<String, _>("schema_name").ok()),
                    );
                    obj.insert(
                        "table_name".to_string(),
                        serde_json::json!(row.try_get::<String, _>("table_name").ok()),
                    );
                    obj.insert(
                        "size".to_string(),
                        serde_json::json!(row.try_get::<String, _>("size").ok()),
                    );
                    obj.insert(
                        "size_bytes".to_string(),
                        serde_json::json!(row.try_get::<i64, _>("size_bytes").ok()),
                    );
                    results.push(JsonValue::Object(obj));
                }

                Ok(results)
            }
            _ => Ok(Vec::new()),
        }
    }

    pub async fn get_index_usage(&self, limit: i32) -> Result<Vec<JsonValue>, String> {
        match self {
            DbPool::Postgres(pool) => {
                let query = r#"
                    SELECT 
                        schemaname,
                        tablename,
                        indexname,
                        idx_scan as index_scans,
                        idx_tup_read as tuples_read,
                        idx_tup_fetch as tuples_fetched
                    FROM pg_stat_user_indexes
                    ORDER BY idx_scan DESC
                    LIMIT $1
                "#;

                let rows = sqlx::query(query)
                    .bind(limit)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut results = Vec::new();
                for row in rows {
                    let mut obj = serde_json::Map::new();
                    obj.insert(
                        "schema_name".to_string(),
                        serde_json::json!(row.try_get::<String, _>("schemaname").ok()),
                    );
                    obj.insert(
                        "table_name".to_string(),
                        serde_json::json!(row.try_get::<String, _>("tablename").ok()),
                    );
                    obj.insert(
                        "index_name".to_string(),
                        serde_json::json!(row.try_get::<String, _>("indexname").ok()),
                    );
                    obj.insert(
                        "index_scans".to_string(),
                        serde_json::json!(row.try_get::<i64, _>("index_scans").ok()),
                    );
                    obj.insert(
                        "tuples_read".to_string(),
                        serde_json::json!(row.try_get::<i64, _>("tuples_read").ok()),
                    );
                    obj.insert(
                        "tuples_fetched".to_string(),
                        serde_json::json!(row.try_get::<i64, _>("tuples_fetched").ok()),
                    );
                    results.push(JsonValue::Object(obj));
                }

                Ok(results)
            }
            _ => Ok(Vec::new()),
        }
    }

    pub async fn execute_sql(&self, sql: &str) -> Result<JsonValue, String> {
        use std::time::Instant;

        match self {
            DbPool::Postgres(pool) => {
                let start_time = Instant::now();

                // Determine if it's a SELECT query or a mutation query
                let normalized_sql = sql.trim().to_uppercase();
                let is_select = normalized_sql.starts_with("SELECT")
                    || normalized_sql.starts_with("WITH")
                    || normalized_sql.starts_with("TABLE")
                    || normalized_sql.starts_with("VALUES");

                if is_select {
                    // Execute SELECT query and return rows
                    // Use raw SQL to bypass prepared statement caching
                    use sqlx::postgres::PgRow;
                    let rows: Vec<PgRow> = sqlx::raw_sql(sql)
                        .fetch_all(pool)
                        .await
                        .map_err(|e| e.to_string())?;

                    let execution_time = start_time.elapsed().as_millis() as i64;

                    // Get column names from the first row if available
                    let columns: Vec<String> = if !rows.is_empty() {
                        rows[0]
                            .columns()
                            .iter()
                            .map(|col| col.name().to_string())
                            .collect()
                    } else {
                        Vec::new()
                    };

                    // Convert rows to JSON arrays
                    let mut result_rows = Vec::new();
                    for row in &rows {
                        let mut row_data = Vec::new();
                        for col in row.columns() {
                            let col_name = col.name();
                            let value = if let Ok(v) = row.try_get::<Option<String>, _>(col_name) {
                                v.map(JsonValue::String).unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<i32>, _>(col_name) {
                                v.map(|n| JsonValue::Number(n.into()))
                                    .unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<i64>, _>(col_name) {
                                v.map(|n| JsonValue::Number(n.into()))
                                    .unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<f32>, _>(col_name) {
                                v.and_then(|n| serde_json::Number::from_f64(n as f64))
                                    .map(JsonValue::Number)
                                    .unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<f64>, _>(col_name) {
                                v.and_then(|n| serde_json::Number::from_f64(n))
                                    .map(JsonValue::Number)
                                    .unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<bool>, _>(col_name) {
                                v.map(JsonValue::Bool).unwrap_or(JsonValue::Null)
                            } else if let Ok(v) = row.try_get::<Option<JsonValue>, _>(col_name) {
                                v.unwrap_or(JsonValue::Null)
                            } else {
                                // Try to get as a string as fallback
                                row.try_get::<Option<String>, _>(col_name)
                                    .ok()
                                    .and_then(|v| v)
                                    .map(JsonValue::String)
                                    .unwrap_or(JsonValue::Null)
                            };
                            row_data.push(value);
                        }
                        result_rows.push(JsonValue::Array(row_data));
                    }

                    Ok(serde_json::json!({
                        "columns": columns,
                        "rows": result_rows,
                        "rowCount": rows.len(),
                        "executionTime": execution_time
                    }))
                } else {
                    // Execute mutation query (INSERT, UPDATE, DELETE, etc.)
                    // Use raw SQL to bypass prepared statement caching
                    let result = sqlx::raw_sql(sql)
                        .execute(pool)
                        .await
                        .map_err(|e| e.to_string())?;

                    let execution_time = start_time.elapsed().as_millis() as i64;
                    let affected_rows = result.rows_affected();

                    Ok(serde_json::json!({
                        "columns": [],
                        "rows": [],
                        "affectedRows": affected_rows,
                        "executionTime": execution_time
                    }))
                }
            }
            DbPool::MySql(_pool) => Err("MySQL execute_sql not implemented yet".to_string()),
            DbPool::Sqlite(_pool) => Err("SQLite execute_sql not implemented yet".to_string()),
        }
    }
}
