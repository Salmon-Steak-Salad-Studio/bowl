use async_trait::async_trait;
use sqlx::Row;
use serde_json::{json, Value as JsonValue};

use crate::database::{
    traits::Monitoring,
    types::{DatabaseMetrics, ActiveConnection},
    error::DatabaseResult,
};
use super::connection::PostgresConnection;

#[async_trait]
impl Monitoring for PostgresConnection {
    async fn get_metrics(&self) -> DatabaseResult<DatabaseMetrics> {
        let query = r#"
            SELECT 
                (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') as active_connections,
                (SELECT count(*) FROM pg_stat_activity WHERE state = 'idle') as idle_connections,
                (SELECT sum(xact_commit + xact_rollback)::float / 
                    GREATEST(EXTRACT(EPOCH FROM (now() - stats_reset)), 1) 
                 FROM pg_stat_database WHERE datname = current_database()) as queries_per_second,
                (SELECT CASE 
                    WHEN (blks_hit + blks_read) = 0 THEN 0
                    ELSE blks_hit::float / (blks_hit + blks_read)
                 END FROM pg_stat_database WHERE datname = current_database()) as cache_hit_ratio,
                pg_database_size(current_database()) as disk_usage_bytes
        "#;

        let row = sqlx::query(query)
            .fetch_one(self.pool())
            .await?;

        Ok(DatabaseMetrics {
            connections_active: row.try_get::<i64, _>("active_connections").unwrap_or(0) as u32,
            connections_idle: row.try_get::<i64, _>("idle_connections").unwrap_or(0) as u32,
            queries_per_second: row.try_get::<f64, _>("queries_per_second").unwrap_or(0.0),
            cache_hit_ratio: row.try_get::<f64, _>("cache_hit_ratio").unwrap_or(0.0),
            disk_usage_bytes: row.try_get::<i64, _>("disk_usage_bytes").unwrap_or(0),
            custom_metrics: None,
        })
    }

    async fn get_active_connections(&self) -> DatabaseResult<Vec<ActiveConnection>> {
        let query = r#"
            SELECT 
                pid::text as id,
                usename as user,
                datname as database,
                state,
                EXTRACT(EPOCH FROM (now() - query_start)) * 1000 as duration_ms,
                query
            FROM pg_stat_activity 
            WHERE state != 'idle' 
              AND pid != pg_backend_pid()
            ORDER BY query_start
        "#;

        let rows = sqlx::query(query)
            .fetch_all(self.pool())
            .await?;

        let mut connections = Vec::new();
        for row in rows {
            connections.push(ActiveConnection {
                id: row.get("id"),
                user: row.try_get("user").unwrap_or_else(|_| "unknown".to_string()),
                database: row.try_get("database").ok(),
                state: row.try_get("state").unwrap_or_else(|_| "unknown".to_string()),
                duration_ms: row.try_get::<f64, _>("duration_ms").unwrap_or(0.0) as u64,
                query: row.try_get("query").ok(),
            });
        }

        Ok(connections)
    }

    async fn get_statistics(&self) -> DatabaseResult<JsonValue> {
        // Database statistics
        let db_stats_query = r#"
            SELECT 
                datname,
                numbackends,
                xact_commit,
                xact_rollback,
                blks_read,
                blks_hit,
                tup_returned,
                tup_fetched,
                tup_inserted,
                tup_updated,
                tup_deleted,
                conflicts,
                deadlocks,
                temp_files,
                temp_bytes,
                stats_reset
            FROM pg_stat_database
            WHERE datname = current_database()
        "#;

        let db_row = sqlx::query(db_stats_query)
            .fetch_one(self.pool())
            .await?;

        // Table sizes
        let table_sizes_query = r#"
            SELECT 
                schemaname,
                tablename,
                pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
            FROM pg_tables
            WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
            ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
            LIMIT 10
        "#;

        let table_rows = sqlx::query(table_sizes_query)
            .fetch_all(self.pool())
            .await?;

        let mut largest_tables = Vec::new();
        for row in table_rows {
            largest_tables.push(json!({
                "schema": row.try_get::<String, _>("schemaname").unwrap_or_default(),
                "table": row.try_get::<String, _>("tablename").unwrap_or_default(),
                "size": row.try_get::<String, _>("size").unwrap_or_default(),
            }));
        }

        // Index usage
        let index_usage_query = r#"
            SELECT 
                schemaname,
                tablename,
                indexrelname,
                idx_scan,
                idx_tup_read,
                idx_tup_fetch
            FROM pg_stat_user_indexes
            ORDER BY idx_scan DESC
            LIMIT 10
        "#;

        let index_rows = sqlx::query(index_usage_query)
            .fetch_all(self.pool())
            .await?;

        let mut index_usage = Vec::new();
        for row in index_rows {
            index_usage.push(json!({
                "schema": row.try_get::<String, _>("schemaname").unwrap_or_default(),
                "table": row.try_get::<String, _>("tablename").unwrap_or_default(),
                "index": row.try_get::<String, _>("indexrelname").unwrap_or_default(),
                "scans": row.try_get::<i64, _>("idx_scan").unwrap_or(0),
                "tuples_read": row.try_get::<i64, _>("idx_tup_read").unwrap_or(0),
                "tuples_fetched": row.try_get::<i64, _>("idx_tup_fetch").unwrap_or(0),
            }));
        }

        Ok(json!({
            "database": {
                "name": db_row.try_get::<String, _>("datname").unwrap_or_default(),
                "connections": db_row.try_get::<i32, _>("numbackends").unwrap_or(0),
                "transactions": {
                    "committed": db_row.try_get::<i64, _>("xact_commit").unwrap_or(0),
                    "rolled_back": db_row.try_get::<i64, _>("xact_rollback").unwrap_or(0),
                },
                "blocks": {
                    "read": db_row.try_get::<i64, _>("blks_read").unwrap_or(0),
                    "hit": db_row.try_get::<i64, _>("blks_hit").unwrap_or(0),
                },
                "tuples": {
                    "returned": db_row.try_get::<i64, _>("tup_returned").unwrap_or(0),
                    "fetched": db_row.try_get::<i64, _>("tup_fetched").unwrap_or(0),
                    "inserted": db_row.try_get::<i64, _>("tup_inserted").unwrap_or(0),
                    "updated": db_row.try_get::<i64, _>("tup_updated").unwrap_or(0),
                    "deleted": db_row.try_get::<i64, _>("tup_deleted").unwrap_or(0),
                },
                "conflicts": db_row.try_get::<i64, _>("conflicts").unwrap_or(0),
                "deadlocks": db_row.try_get::<i64, _>("deadlocks").unwrap_or(0),
                "temp_files": db_row.try_get::<i64, _>("temp_files").unwrap_or(0),
                "temp_bytes": db_row.try_get::<i64, _>("temp_bytes").unwrap_or(0),
            },
            "largest_tables": largest_tables,
            "index_usage": index_usage,
        }))
    }
}

// Additional PostgreSQL-specific monitoring functions
impl PostgresConnection {
    /// Get active queries with detailed information
    pub async fn get_active_queries(&self) -> DatabaseResult<Vec<JsonValue>> {
        let query = r#"
            SELECT 
                pid,
                usename,
                application_name,
                client_addr,
                state,
                query_start,
                state_change,
                now() - query_start AS duration,
                wait_event_type,
                wait_event,
                query
            FROM pg_stat_activity 
            WHERE state = 'active' 
              AND pid != pg_backend_pid()
            ORDER BY duration DESC
        "#;

        let rows = sqlx::query(query)
            .fetch_all(self.pool())
            .await?;

        let mut results = Vec::new();
        for row in rows {
            results.push(json!({
                "pid": row.try_get::<i32, _>("pid").unwrap_or(0),
                "user": row.try_get::<String, _>("usename").unwrap_or_default(),
                "application": row.try_get::<String, _>("application_name").unwrap_or_default(),
                "client_address": row.try_get::<String, _>("client_addr").ok(),
                "state": row.try_get::<String, _>("state").unwrap_or_default(),
                "query_start": row.try_get::<String, _>("query_start").ok(),
                "duration": row.try_get::<String, _>("duration").ok(),
                "wait_event_type": row.try_get::<String, _>("wait_event_type").ok(),
                "wait_event": row.try_get::<String, _>("wait_event").ok(),
                "query": row.try_get::<String, _>("query").unwrap_or_default(),
            }));
        }

        Ok(results)
    }

    /// Get table sizes with details
    pub async fn get_table_sizes(&self, limit: i32) -> DatabaseResult<Vec<JsonValue>> {
        let query = format!(r#"
            SELECT 
                n.nspname as schemaname,
                c.relname as tablename,
                pg_size_pretty(pg_total_relation_size(c.oid)) as total_size,
                pg_size_pretty(pg_relation_size(c.oid)) as table_size,
                pg_size_pretty(pg_indexes_size(c.oid)) as indexes_size,
                pg_total_relation_size(c.oid) as raw_size
            FROM pg_class c
            LEFT JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relkind IN ('r', 'm')
              AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
            ORDER BY pg_total_relation_size(c.oid) DESC
            LIMIT {}
        "#, limit);

        let rows = sqlx::query(&query)
            .fetch_all(self.pool())
            .await?;

        let mut results = Vec::new();
        for row in rows {
            results.push(json!({
                "schema": row.try_get::<String, _>("schemaname").unwrap_or_default(),
                "table": row.try_get::<String, _>("tablename").unwrap_or_default(),
                "total_size": row.try_get::<String, _>("total_size").unwrap_or_default(),
                "table_size": row.try_get::<String, _>("table_size").unwrap_or_default(),
                "indexes_size": row.try_get::<String, _>("indexes_size").unwrap_or_default(),
                "raw_size": row.try_get::<i64, _>("raw_size").unwrap_or(0),
            }));
        }

        Ok(results)
    }

    /// Get index usage statistics
    pub async fn get_index_usage(&self, limit: i32) -> DatabaseResult<Vec<JsonValue>> {
        let query = format!(r#"
            SELECT 
                s.schemaname,
                s.tablename,
                s.indexrelname as indexname,
                s.idx_scan,
                s.idx_tup_read,
                s.idx_tup_fetch,
                pg_size_pretty(pg_relation_size(i.indexrelid)) as index_size
            FROM pg_stat_user_indexes s
            JOIN pg_index i ON s.indexrelid = i.indexrelid
            ORDER BY s.idx_scan DESC
            LIMIT {}
        "#, limit);

        let rows = sqlx::query(&query)
            .fetch_all(self.pool())
            .await?;

        let mut results = Vec::new();
        for row in rows {
            results.push(json!({
                "schema": row.try_get::<String, _>("schemaname").unwrap_or_default(),
                "table": row.try_get::<String, _>("tablename").unwrap_or_default(),
                "index": row.try_get::<String, _>("indexname").unwrap_or_default(),
                "scans": row.try_get::<i64, _>("idx_scan").unwrap_or(0),
                "tuples_read": row.try_get::<i64, _>("idx_tup_read").unwrap_or(0),
                "tuples_fetched": row.try_get::<i64, _>("idx_tup_fetch").unwrap_or(0),
                "size": row.try_get::<String, _>("index_size").unwrap_or_default(),
            }));
        }

        Ok(results)
    }
}