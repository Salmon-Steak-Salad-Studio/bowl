use tokio_postgres::Client;
use serde_json::Value as JsonValue;

/// Get database statistics
pub async fn get_database_stats(client: &Client) -> Result<JsonValue, String> {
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

    let row = client.query_one(query, &[]).await.map_err(|e| e.to_string())?;

    let mut obj = serde_json::Map::new();
    obj.insert(
        "database_size".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("database_size").unwrap_or(None)),
    );
    obj.insert(
        "active_connections".to_string(),
        serde_json::json!(row.try_get::<_, Option<i32>>("active_connections").unwrap_or(None)),
    );
    obj.insert(
        "transactions_committed".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("transactions_committed").unwrap_or(None)),
    );
    obj.insert(
        "transactions_rolled_back".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("transactions_rolled_back").unwrap_or(None)),
    );
    obj.insert(
        "blocks_read".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("blocks_read").unwrap_or(None)),
    );
    obj.insert(
        "blocks_hit".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("blocks_hit").unwrap_or(None)),
    );
    obj.insert(
        "tuples_returned".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("tuples_returned").unwrap_or(None)),
    );
    obj.insert(
        "tuples_fetched".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("tuples_fetched").unwrap_or(None)),
    );
    obj.insert(
        "tuples_inserted".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("tuples_inserted").unwrap_or(None)),
    );
    obj.insert(
        "tuples_updated".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("tuples_updated").unwrap_or(None)),
    );
    obj.insert(
        "tuples_deleted".to_string(),
        serde_json::json!(row.try_get::<_, Option<i64>>("tuples_deleted").unwrap_or(None)),
    );

    Ok(JsonValue::Object(obj))
}

/// Get active queries with detailed information
pub async fn get_active_queries(client: &Client) -> Result<Vec<JsonValue>, String> {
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

    let rows = client.query(query, &[]).await.map_err(|e| e.to_string())?;

    let mut results = Vec::new();
    for row in rows {
        let mut obj = serde_json::Map::new();
        obj.insert(
            "pid".to_string(),
            serde_json::json!(row.try_get::<_, Option<i32>>("pid").unwrap_or(None)),
        );
        obj.insert(
            "username".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("usename").unwrap_or(None)),
        );
        obj.insert(
            "application".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("application_name").unwrap_or(None)),
        );
        obj.insert(
            "client_addr".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("client_addr").unwrap_or(None)),
        );
        obj.insert(
            "state".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("state").unwrap_or(None)),
        );
        obj.insert(
            "query".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("query").unwrap_or(None)),
        );
        obj.insert(
            "duration_seconds".to_string(),
            serde_json::json!(row.try_get::<_, Option<i32>>("duration_seconds").unwrap_or(None)),
        );
        results.push(JsonValue::Object(obj));
    }

    Ok(results)
}

/// Get table sizes with details
pub async fn get_table_sizes(client: &Client, limit: i32) -> Result<Vec<JsonValue>, String> {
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

    let rows = client.query(query, &[&limit]).await.map_err(|e| e.to_string())?;

    let mut results = Vec::new();
    for row in rows {
        let mut obj = serde_json::Map::new();
        obj.insert(
            "schema_name".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("schema_name").unwrap_or(None)),
        );
        obj.insert(
            "table_name".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("table_name").unwrap_or(None)),
        );
        obj.insert(
            "size".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("size").unwrap_or(None)),
        );
        obj.insert(
            "size_bytes".to_string(),
            serde_json::json!(row.try_get::<_, Option<i64>>("size_bytes").unwrap_or(None)),
        );
        results.push(JsonValue::Object(obj));
    }

    Ok(results)
}

/// Get index usage statistics
pub async fn get_index_usage(client: &Client, limit: i32) -> Result<Vec<JsonValue>, String> {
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

    let rows = client.query(query, &[&limit]).await.map_err(|e| e.to_string())?;

    let mut results = Vec::new();
    for row in rows {
        let mut obj = serde_json::Map::new();
        obj.insert(
            "schema_name".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("schemaname").unwrap_or(None)),
        );
        obj.insert(
            "table_name".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("tablename").unwrap_or(None)),
        );
        obj.insert(
            "index_name".to_string(),
            serde_json::json!(row.try_get::<_, Option<String>>("indexname").unwrap_or(None)),
        );
        obj.insert(
            "index_scans".to_string(),
            serde_json::json!(row.try_get::<_, Option<i64>>("index_scans").unwrap_or(None)),
        );
        obj.insert(
            "tuples_read".to_string(),
            serde_json::json!(row.try_get::<_, Option<i64>>("tuples_read").unwrap_or(None)),
        );
        obj.insert(
            "tuples_fetched".to_string(),
            serde_json::json!(row.try_get::<_, Option<i64>>("tuples_fetched").unwrap_or(None)),
        );
        results.push(JsonValue::Object(obj));
    }

    Ok(results)
}