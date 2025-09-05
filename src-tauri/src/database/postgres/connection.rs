use async_trait::async_trait;
use sqlx::{postgres::PgPoolOptions, PgPool, Row, Column};
use serde_json::Value as JsonValue;

use crate::database::{
    traits::{DatabaseConnection, Transactional, Monitoring, SchemaManagement},
    types::*,
    error::{DatabaseError, DatabaseResult},
};

pub struct PostgresConnection {
    pool: PgPool,
    config: ConnectionConfig,
}

impl PostgresConnection {
    /// Create a new PostgreSQL connection
    pub async fn new(config: ConnectionConfig) -> DatabaseResult<Self> {
        let pool = PgPoolOptions::new()
            .max_connections(config.max_connections.unwrap_or(5))
            .min_connections(config.min_connections.unwrap_or(1))
            .connect(&config.url)
            .await?;

        Ok(Self { pool, config })
    }

    /// Get the underlying connection pool
    pub fn pool(&self) -> &PgPool {
        &self.pool
    }

    // PostgreSQL-specific methods
    
    /// Vacuum a table
    pub async fn vacuum(&self, table: &str, full: bool) -> DatabaseResult<()> {
        let query = if full {
            format!("VACUUM FULL {}", table)
        } else {
            format!("VACUUM {}", table)
        };
        
        sqlx::query(&query)
            .execute(&self.pool)
            .await?;
        
        Ok(())
    }

    /// Analyze a table for query optimization
    pub async fn analyze(&self, table: &str) -> DatabaseResult<()> {
        let query = format!("ANALYZE {}", table);
        sqlx::query(&query)
            .execute(&self.pool)
            .await?;
        Ok(())
    }

    /// Get query execution plan
    pub async fn explain(&self, query: &str) -> DatabaseResult<Vec<String>> {
        let explain_query = format!("EXPLAIN {}", query);
        let rows = sqlx::query(&explain_query)
            .fetch_all(&self.pool)
            .await?;

        let mut plan = Vec::new();
        for row in rows {
            if let Ok(line) = row.try_get::<String, _>(0) {
                plan.push(line);
            }
        }
        
        Ok(plan)
    }

    /// Get detailed query execution plan with analyze
    pub async fn explain_analyze(&self, query: &str) -> DatabaseResult<Vec<String>> {
        let explain_query = format!("EXPLAIN ANALYZE {}", query);
        let rows = sqlx::query(&explain_query)
            .fetch_all(&self.pool)
            .await?;

        let mut plan = Vec::new();
        for row in rows {
            if let Ok(line) = row.try_get::<String, _>(0) {
                plan.push(line);
            }
        }
        
        Ok(plan)
    }
}

#[async_trait]
impl DatabaseConnection for PostgresConnection {
    async fn connect(config: &ConnectionConfig) -> DatabaseResult<Self> 
    where 
        Self: Sized 
    {
        PostgresConnection::new(config.clone()).await
    }

    async fn disconnect(&self) -> DatabaseResult<()> {
        self.pool.close().await;
        Ok(())
    }

    async fn list_collections(&self) -> DatabaseResult<Vec<CollectionInfo>> {
        let query = r#"
            SELECT 
                table_schema as schema,
                table_name as name,
                table_type,
                0 as row_count
            FROM information_schema.tables
            WHERE table_type IN ('BASE TABLE', 'VIEW', 'MATERIALIZED VIEW')
            ORDER BY table_schema, table_name
        "#;

        let rows = sqlx::query(query)
            .fetch_all(&self.pool)
            .await?;

        let mut collections = Vec::new();
        for row in rows {
            let collection_type = match row.try_get::<String, _>("table_type")?.as_str() {
                "BASE TABLE" => CollectionType::Table,
                "VIEW" => CollectionType::View,
                "MATERIALIZED VIEW" => CollectionType::MaterializedView,
                _ => CollectionType::Table,
            };

            collections.push(CollectionInfo {
                name: row.get("name"),
                schema: row.try_get("schema").ok(),
                collection_type,
                row_count: row.try_get("row_count").ok(),
                size_bytes: None,
            });
        }

        Ok(collections)
    }

    async fn get_data(
        &self,
        collection: &str,
        filter: Option<JsonValue>,
        limit: Option<i64>,
    ) -> DatabaseResult<DataResult> {
        let query = format!(
            "SELECT * FROM {} LIMIT {}",
            collection,
            limit.unwrap_or(100)
        );

        let rows = sqlx::query(&query)
            .fetch_all(&self.pool)
            .await?;

        if rows.is_empty() {
            return Ok(DataResult {
                columns: vec![],
                rows: vec![],
                total_count: Some(0),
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
        let data_rows: Vec<Vec<JsonValue>> = rows
            .iter()
            .map(|row| {
                columns
                    .iter()
                    .map(|col_name| {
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
                            JsonValue::Null
                        }
                    })
                    .collect()
            })
            .collect();

        Ok(DataResult {
            columns,
            rows: data_rows,
            total_count: Some(rows.len() as i64),
        })
    }

    async fn get_schema(&self, collection: &str) -> DatabaseResult<Vec<FieldSchema>> {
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
                (SELECT EXISTS(
                    SELECT 1 FROM pg_index i 
                    WHERE i.indrelid = a.attrelid 
                    AND a.attnum = ANY(i.indkey) 
                    AND i.indisunique
                )) as is_unique,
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

        let rows = sqlx::query(query)
            .bind(collection)
            .fetch_all(&self.pool)
            .await?;

        let mut schema = Vec::new();
        for row in rows {
            let pg_type: String = row.get("data_type");
            let data_type = parse_postgres_type(&pg_type);

            schema.push(FieldSchema {
                name: row.get("column_name"),
                data_type,
                is_nullable: row.get("is_nullable"),
                is_primary: row.get("is_primary"),
                is_unique: row.get("is_unique"),
                default_value: row.try_get("default_value").ok(),
                max_length: row.try_get("max_length").ok(),
            });
        }

        Ok(schema)
    }

    async fn execute(&self, query: Query) -> DatabaseResult<QueryResult> {
        match query {
            Query::Sql(sql) => {
                let result = sqlx::query(&sql)
                    .execute(&self.pool)
                    .await?;

                Ok(QueryResult {
                    affected_rows: Some(result.rows_affected() as i64),
                    data: None,
                    message: Some("Query executed successfully".to_string()),
                })
            }
            Query::Select { collection, fields, filter, sort, limit, offset } => {
                let mut sql = String::from("SELECT ");
                
                // Fields
                if let Some(ref field_list) = fields {
                    sql.push_str(&field_list.join(", "));
                } else {
                    sql.push('*');
                }
                
                // From
                sql.push_str(&format!(" FROM {}", collection));
                
                // Where (simplified - in production, use proper parameter binding)
                if let Some(ref f) = filter {
                    sql.push_str(&format!(" WHERE {}", serde_json::to_string(f)?));
                }
                
                // Order by
                if let Some(ref sorts) = sort {
                    let sort_clauses: Vec<String> = sorts
                        .iter()
                        .map(|s| format!("{} {}", s.field, match s.order {
                            SortOrder::Asc => "ASC",
                            SortOrder::Desc => "DESC",
                        }))
                        .collect();
                    sql.push_str(&format!(" ORDER BY {}", sort_clauses.join(", ")));
                }
                
                // Limit and offset
                if let Some(l) = limit {
                    sql.push_str(&format!(" LIMIT {}", l));
                }
                if let Some(o) = offset {
                    sql.push_str(&format!(" OFFSET {}", o));
                }
                
                let rows = sqlx::query(&sql)
                    .fetch_all(&self.pool)
                    .await?;
                
                // Convert rows to JSON (simplified)
                let data: Vec<JsonValue> = vec![];
                
                Ok(QueryResult {
                    affected_rows: None,
                    data: Some(data),
                    message: None,
                })
            }
            _ => Err(DatabaseError::UnsupportedOperation(
                "This query type is not yet implemented for PostgreSQL".to_string()
            ))
        }
    }

    async fn health_check(&self) -> DatabaseResult<HealthStatus> {
        let start = std::time::Instant::now();
        
        let row = sqlx::query("SELECT version(), current_database()")
            .fetch_one(&self.pool)
            .await?;
        
        let version: String = row.get(0);
        let latency_ms = start.elapsed().as_millis() as u64;
        
        Ok(HealthStatus {
            is_healthy: true,
            latency_ms,
            version,
            details: None,
        })
    }
}

// Helper function to parse PostgreSQL types to our generic DataType
fn parse_postgres_type(pg_type: &str) -> DataType {
    match pg_type.to_lowercase().as_str() {
        s if s.contains("int") => DataType::Integer,
        s if s.contains("bigint") => DataType::BigInt,
        s if s.contains("float") || s.contains("real") => DataType::Float,
        s if s.contains("double") => DataType::Double,
        s if s.contains("decimal") || s.contains("numeric") => DataType::Decimal(10, 2),
        s if s.contains("char") => DataType::String,
        s if s.contains("text") => DataType::Text,
        s if s.contains("bool") => DataType::Boolean,
        s if s.contains("date") && !s.contains("time") => DataType::Date,
        s if s.contains("time") && !s.contains("stamp") => DataType::Time,
        s if s.contains("timestamp") => DataType::Timestamp,
        s if s.contains("uuid") => DataType::Uuid,
        s if s.contains("json") => DataType::Json,
        s if s.contains("bytea") => DataType::Binary,
        s if s.contains("[]") => DataType::Array(Box::new(DataType::Unknown(s.to_string()))),
        _ => DataType::Unknown(pg_type.to_string()),
    }
}