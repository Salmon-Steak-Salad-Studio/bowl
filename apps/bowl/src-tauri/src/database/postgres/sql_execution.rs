use tokio_postgres::Client;
use serde_json::Value as JsonValue;
use std::time::Instant;

/// Execute SQL query on PostgreSQL database
pub async fn execute_sql(client: &Client, sql: &str) -> Result<JsonValue, String> {
    let start_time = Instant::now();

    // Determine if it's a SELECT query or a mutation query
    let normalized_sql = sql.trim().to_uppercase();
    let is_select = normalized_sql.starts_with("SELECT")
        || normalized_sql.starts_with("WITH")
        || normalized_sql.starts_with("TABLE")
        || normalized_sql.starts_with("VALUES");

    if !is_select {
        // Execute mutation query (INSERT, UPDATE, DELETE, etc.)
        let affected_rows = client.execute(sql, &[]).await.map_err(|e| e.to_string())?;
        
        let execution_time = start_time.elapsed().as_millis() as i64;

        return Ok(serde_json::json!({
            "columns": [],
            "rows": [],
            "affectedRows": affected_rows,
            "executionTime": execution_time
        }));
    }

    // Execute SELECT query and return rows
    let rows = client.query(sql, &[]).await.map_err(|e| e.to_string())?;
        
    let execution_time = start_time.elapsed().as_millis() as i64;

    // Get column names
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
        result_rows.push(JsonValue::Array(row_data));
    }

    Ok(serde_json::json!({
        "columns": columns,
        "rows": result_rows,
        "rowCount": rows.len(),
        "executionTime": execution_time
    }))
}