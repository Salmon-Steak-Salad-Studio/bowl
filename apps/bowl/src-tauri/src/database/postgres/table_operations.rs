use tokio_postgres::Client;
use serde_json::Value as JsonValue;
use crate::database::types::{TableInfo, TableData, TableUpdate, TableInsert, TableDelete, ColumnSchema};

/// Get list of tables from PostgreSQL database
pub async fn get_tables(client: &Client) -> Result<Vec<TableInfo>, String> {
    let query = r#"
        SELECT 
            table_schema as schema,
            table_name as name,
            0 as row_count
        FROM information_schema.tables
        WHERE table_type IN ('BASE TABLE', 'VIEW')
        ORDER BY table_schema, table_name
    "#;

    let rows = client.query(query, &[]).await.map_err(|e| e.to_string())?;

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

/// Get system tables from PostgreSQL database
pub async fn get_system_tables(client: &Client) -> Result<Vec<TableInfo>, String> {
    let query = r#"
        SELECT 
            table_schema as schema,
            table_name as name,
            0 as row_count
        FROM information_schema.tables
        WHERE table_schema NOT IN ('public')
        ORDER BY table_schema, table_name
    "#;

    let rows = client.query(query, &[]).await.map_err(|e| e.to_string())?;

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

/// Get table data from PostgreSQL database
pub async fn get_table_data(
    client: &Client,
    table_name: &str,
    table_schema: Option<&str>,
    limit: i64,
) -> Result<TableData, String> {
    let query = if let Some(schema) = table_schema {
        format!(
            "SELECT * FROM \"{}\".\"{}\" LIMIT {}",
            schema, table_name, limit
        )
    } else {
        format!("SELECT * FROM \"{}\" LIMIT {}", table_name, limit)
    };

    let rows = client.query(&query, &[]).await.map_err(|e| e.to_string())?;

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
        for (i, col) in row.columns().iter().enumerate() {
            let value = match col.type_().name() {
                "bool" => {
                    row.try_get::<_, Option<bool>>(i)
                        .unwrap_or(None)
                        .map(JsonValue::Bool)
                        .unwrap_or(JsonValue::Null)
                }
                "int2" => {
                    row.try_get::<_, Option<i16>>(i)
                        .unwrap_or(None)
                        .map(|n| JsonValue::Number(n.into()))
                        .unwrap_or(JsonValue::Null)
                }
                "int4" => {
                    row.try_get::<_, Option<i32>>(i)
                        .unwrap_or(None)
                        .map(|n| JsonValue::Number(n.into()))
                        .unwrap_or(JsonValue::Null)
                }
                "int8" => {
                    row.try_get::<_, Option<i64>>(i)
                        .unwrap_or(None)
                        .map(|n| JsonValue::Number(n.into()))
                        .unwrap_or(JsonValue::Null)
                }
                "float4" => {
                    row.try_get::<_, Option<f32>>(i)
                        .unwrap_or(None)
                        .and_then(|n| serde_json::Number::from_f64(n as f64))
                        .map(JsonValue::Number)
                        .unwrap_or(JsonValue::Null)
                }
                "float8" => {
                    row.try_get::<_, Option<f64>>(i)
                        .unwrap_or(None)
                        .and_then(|n| serde_json::Number::from_f64(n))
                        .map(JsonValue::Number)
                        .unwrap_or(JsonValue::Null)
                }
                "varchar" | "text" | "char" | "name" => {
                    row.try_get::<_, Option<String>>(i)
                        .unwrap_or(None)
                        .map(JsonValue::String)
                        .unwrap_or(JsonValue::Null)
                }
                "uuid" => {
                    row.try_get::<_, Option<uuid::Uuid>>(i)
                        .unwrap_or(None)
                        .map(|u| JsonValue::String(u.to_string()))
                        .unwrap_or(JsonValue::Null)
                }
                "json" | "jsonb" => {
                    row.try_get::<_, Option<JsonValue>>(i)
                        .unwrap_or(None)
                        .unwrap_or(JsonValue::Null)
                }
                "timestamptz" | "timestamp" => {
                    row.try_get::<_, Option<chrono::DateTime<chrono::Utc>>>(i)
                        .unwrap_or(None)
                        .map(|dt| JsonValue::String(dt.to_rfc3339()))
                        .unwrap_or(JsonValue::Null)
                }
                "date" => {
                    row.try_get::<_, Option<chrono::NaiveDate>>(i)
                        .unwrap_or(None)
                        .map(|d| JsonValue::String(d.to_string()))
                        .unwrap_or(JsonValue::Null)
                }
                _ => {
                    // Fallback to string representation
                    row.try_get::<_, Option<String>>(i)
                        .unwrap_or(None)
                        .map(JsonValue::String)
                        .unwrap_or(JsonValue::Null)
                }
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

/// Get table schema from PostgreSQL database
pub async fn get_table_schema(
    client: &Client,
    table_name: &str,
    table_schema: Option<&str>,
) -> Result<Vec<ColumnSchema>, String> {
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

    let rows = client.query(query, &[&schema, &table_name]).await.map_err(|e| e.to_string())?;

    let columns: Vec<ColumnSchema> = rows
        .iter()
        .map(|row| ColumnSchema {
            name: row.get("column_name"),
            data_type: row.get("data_type"),
            is_nullable: row.get::<_, String>("is_nullable") == "YES",
            is_primary: false, // Would need additional query
            default_value: row.try_get("column_default").ok(),
            max_length: row.try_get("character_maximum_length").ok(),
        })
        .collect();

    Ok(columns)
}

/// Update table data in PostgreSQL database
pub async fn update_table_data(
    client: &Client,
    table_name: &str,
    updates: Vec<TableUpdate>,
) -> Result<String, String> {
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

    let primary_key_column: String = client.query_one(schema_query, &[&table_name])
        .await
        .map_err(|e| e.to_string())?
        .try_get("column_name")
        .unwrap_or_else(|_| "id".to_string());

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

        client.execute(&query, &[])
            .await
            .map_err(|e| e.to_string())?;
    }

    Ok(format!("Updated {} rows", updates_len))
}

/// Insert data into PostgreSQL table
pub async fn insert_table_data(
    client: &Client,
    table_name: &str,
    inserts: Vec<TableInsert>,
) -> Result<String, String> {
    if inserts.is_empty() {
        return Ok("No inserts to perform".to_string());
    }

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

    client.execute(&query, &[])
        .await
        .map_err(|e| e.to_string())?;

    Ok("Insert completed successfully".to_string())
}

/// Delete data from PostgreSQL table
pub async fn delete_table_data(
    client: &Client,
    table_name: &str,
    deletes: Vec<TableDelete>,
) -> Result<String, String> {
    if deletes.is_empty() {
        return Ok("No deletes to perform".to_string());
    }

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

    let primary_key_column: String = client.query_one(schema_query, &[&table_name])
        .await
        .map_err(|e| e.to_string())?
        .try_get("column_name")
        .unwrap_or_else(|_| "id".to_string());

    let deletes_len = deletes.len();
    for delete in deletes {
        // Convert primary key to appropriate SQL format
        let pk_sql = match &delete.primary_key {
            JsonValue::Number(n) => n.to_string(),
            JsonValue::String(s) => format!("'{}'", s.replace('\'', "''")),
            _ => return Err("Invalid primary key type".to_string()),
        };

        let query = format!(
            "DELETE FROM {} WHERE {} = {}",
            table_name, primary_key_column, pk_sql
        );

        client.execute(&query, &[])
            .await
            .map_err(|e| e.to_string())?;
    }

    Ok(format!("Deleted {} rows", deletes_len))
}