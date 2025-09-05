// PostgreSQL-specific query utilities and helpers

use sqlx::{PgPool, Row, Column};
use serde_json::Value as JsonValue;
use crate::database::error::DatabaseResult;

/// Execute a raw SQL query and return results as JSON
pub async fn execute_raw_query(pool: &PgPool, sql: &str) -> DatabaseResult<Vec<JsonValue>> {
    let rows = sqlx::query(sql)
        .fetch_all(pool)
        .await?;

    let mut results = Vec::new();
    for row in rows {
        let mut obj = serde_json::Map::new();
        
        for (i, column) in row.columns().iter().enumerate() {
            let name = column.name();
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
            
            obj.insert(name.to_string(), value);
        }
        
        results.push(JsonValue::Object(obj));
    }

    Ok(results)
}