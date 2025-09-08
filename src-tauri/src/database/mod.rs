pub mod traits;
pub mod types;
pub mod error;
pub mod postgres;
mod legacy_impl;
mod enums;

use async_trait::async_trait;
use serde_json::Value as JsonValue;
use url::Url;

use self::{
    traits::DatabaseConnection,
    types::*,
    postgres::PostgresConnection,
};

// Import error types for internal use with aliases
use self::error::{DatabaseError as DbError, DatabaseResult as DbResult};

/// Database enum that wraps all supported database implementations
pub enum Database {
    Postgres(PostgresConnection),
    // MySQL(MySQLConnection),  // TODO: Implement
    // SQLite(SQLiteConnection), // TODO: Implement
    // MongoDB(MongoDBConnection), // TODO: Implement
    // Redis(RedisConnection), // TODO: Implement
}

impl Database {
    /// Connect to a database based on the connection URL
    pub async fn connect(url: &str) -> DbResult<Self> {
        let database_type = parse_database_type(url)?;
        let config = ConnectionConfig {
            url: url.to_string(),
            max_connections: Some(5),
            min_connections: Some(1),
            connection_timeout: Some(30000),
            idle_timeout: Some(600000),
            ssl: None,
        };

        match database_type {
            DatabaseType::PostgreSQL => {
                let conn = PostgresConnection::connect(&config).await?;
                Ok(Database::Postgres(conn))
            }
            DatabaseType::MySQL => {
                Err(DbError::UnsupportedOperation(
                    "MySQL support is not yet implemented".to_string()
                ))
            }
            DatabaseType::SQLite => {
                Err(DbError::UnsupportedOperation(
                    "SQLite support is not yet implemented".to_string()
                ))
            }
            DatabaseType::MongoDB => {
                Err(DbError::UnsupportedOperation(
                    "MongoDB support is not yet implemented".to_string()
                ))
            }
            DatabaseType::Redis => {
                Err(DbError::UnsupportedOperation(
                    "Redis support is not yet implemented".to_string()
                ))
            }
        }
    }

    /// Disconnect from the database
    pub async fn disconnect(&self) -> DbResult<()> {
        match self {
            Database::Postgres(conn) => conn.disconnect().await,
        }
    }

    /// List all collections/tables
    pub async fn list_collections(&self) -> DbResult<Vec<CollectionInfo>> {
        match self {
            Database::Postgres(conn) => conn.list_collections().await,
        }
    }

    /// Get data from a collection/table
    pub async fn get_data(
        &self,
        collection: &str,
        filter: Option<JsonValue>,
        limit: Option<i64>,
    ) -> DbResult<DataResult> {
        match self {
            Database::Postgres(conn) => conn.get_data(collection, filter, limit).await,
        }
    }

    /// Get the schema of a collection/table
    pub async fn get_schema(&self, collection: &str) -> DbResult<Vec<FieldSchema>> {
        match self {
            Database::Postgres(conn) => conn.get_schema(collection).await,
        }
    }

    /// Execute a query
    pub async fn execute(&self, query: Query) -> DbResult<QueryResult> {
        match self {
            Database::Postgres(conn) => conn.execute(query).await,
        }
    }

    /// Check database health
    pub async fn health_check(&self) -> DbResult<HealthStatus> {
        match self {
            Database::Postgres(conn) => conn.health_check().await,
        }
    }

    /// Get database type
    pub fn database_type(&self) -> DatabaseType {
        match self {
            Database::Postgres(_) => DatabaseType::PostgreSQL,
        }
    }

    /// Check if this database supports monitoring
    pub fn supports_monitoring(&self) -> bool {
        match self {
            Database::Postgres(_) => true,
        }
    }

    /// Get metrics (if monitoring is supported)
    pub async fn get_metrics(&self) -> DbResult<Option<DatabaseMetrics>> {
        use traits::Monitoring;
        
        match self {
            Database::Postgres(conn) => Ok(Some(conn.get_metrics().await?)),
        }
    }

    /// Get active connections (if monitoring is supported)
    pub async fn get_active_connections(&self) -> DbResult<Option<Vec<ActiveConnection>>> {
        use traits::Monitoring;
        
        match self {
            Database::Postgres(conn) => Ok(Some(conn.get_active_connections().await?)),
        }
    }

    /// Get statistics (if monitoring is supported)
    pub async fn get_statistics(&self) -> DbResult<Option<JsonValue>> {
        use traits::Monitoring;
        
        match self {
            Database::Postgres(conn) => Ok(Some(conn.get_statistics().await?)),
        }
    }

    /// PostgreSQL-specific operations
    pub fn as_postgres(&self) -> Option<&PostgresConnection> {
        match self {
            Database::Postgres(conn) => Some(conn),
            _ => None,
        }
    }
}

/// Database type enumeration
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DatabaseType {
    PostgreSQL,
    MySQL,
    SQLite,
    MongoDB,
    Redis,
}

/// Parse database type from connection URL
fn parse_database_type(url: &str) -> DbResult<DatabaseType> {
    // Try to parse as URL
    if let Ok(parsed_url) = Url::parse(url) {
        match parsed_url.scheme() {
            "postgresql" | "postgres" => Ok(DatabaseType::PostgreSQL),
            "mysql" => Ok(DatabaseType::MySQL),
            "sqlite" | "sqlite3" => Ok(DatabaseType::SQLite),
            "mongodb" | "mongodb+srv" => Ok(DatabaseType::MongoDB),
            "redis" | "rediss" => Ok(DatabaseType::Redis),
            scheme => Err(DbError::ConnectionError(
                format!("Unknown database scheme: {}", scheme)
            )),
        }
    } else {
        // Fallback: check for common patterns
        if url.starts_with("postgresql://") || url.starts_with("postgres://") {
            Ok(DatabaseType::PostgreSQL)
        } else if url.starts_with("mysql://") {
            Ok(DatabaseType::MySQL)
        } else if url.starts_with("sqlite://") || url.starts_with("sqlite3://") {
            Ok(DatabaseType::SQLite)
        } else if url.starts_with("mongodb://") || url.starts_with("mongodb+srv://") {
            Ok(DatabaseType::MongoDB)
        } else if url.starts_with("redis://") || url.starts_with("rediss://") {
            Ok(DatabaseType::Redis)
        } else {
            Err(DbError::ConnectionError(
                "Unable to determine database type from URL".to_string()
            ))
        }
    }
}

// Re-export commonly used types for convenience
pub use self::{
    traits::{DatabaseConnection as _, Monitoring as _, Transactional as _},
    types::{
        CollectionInfo, CollectionType, FieldSchema, DataType,
        Query, QueryResult, DataResult, HealthStatus,
        DatabaseMetrics, ActiveConnection,
        // Legacy types for backward compatibility
        TableInfo, TableData, TableUpdate, TableInsert, ColumnSchema,
    },
};

// Re-export error types separately to avoid conflicts
pub use self::error::{DatabaseError, DatabaseResult};

// Backward compatibility wrapper for existing code
// This allows gradual migration from the old structure
pub mod legacy {
    use super::*;
    use sqlx::{PgPool, Pool};
    
    /// Legacy DbPool enum for backward compatibility
    #[derive(Debug, Clone)]
    pub enum DbPool {
        Postgres(Pool<sqlx::Postgres>),
        MySql(Pool<sqlx::MySql>),
        Sqlite(Pool<sqlx::Sqlite>),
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
        
        // Add other legacy methods as needed for backward compatibility
    }
    
    // Re-export old types for backward compatibility
    pub use super::types::{
        TableInfo,
        TableData,
        TableInsert,
        TableUpdate,
        ColumnSchema,
    };
    
    // Re-export enum types
    pub use super::enums::EnumInfo;
}