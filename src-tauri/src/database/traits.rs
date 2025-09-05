use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;

use super::types::*;
use super::error::DatabaseError;

/// Core database connection trait that all databases must implement
#[async_trait]
pub trait DatabaseConnection: Send + Sync {
    /// Connect to the database
    async fn connect(config: &ConnectionConfig) -> Result<Self, DatabaseError>
    where
        Self: Sized;

    /// Disconnect from the database
    async fn disconnect(&self) -> Result<(), DatabaseError>;

    /// List all collections/tables in the database
    async fn list_collections(&self) -> Result<Vec<CollectionInfo>, DatabaseError>;

    /// Get data from a collection/table
    async fn get_data(
        &self,
        collection: &str,
        filter: Option<JsonValue>,
        limit: Option<i64>,
    ) -> Result<DataResult, DatabaseError>;

    /// Get the schema/structure of a collection/table
    async fn get_schema(&self, collection: &str) -> Result<Vec<FieldSchema>, DatabaseError>;

    /// Execute a query
    async fn execute(&self, query: Query) -> Result<QueryResult, DatabaseError>;

    /// Check database health
    async fn health_check(&self) -> Result<HealthStatus, DatabaseError>;
}

/// Transaction support for SQL databases
#[async_trait]
pub trait Transactional: DatabaseConnection {
    type Transaction;

    /// Begin a new transaction
    async fn begin_transaction(&self) -> Result<Self::Transaction, DatabaseError>;

    /// Commit a transaction
    async fn commit(&self, tx: Self::Transaction) -> Result<(), DatabaseError>;

    /// Rollback a transaction
    async fn rollback(&self, tx: Self::Transaction) -> Result<(), DatabaseError>;
}

/// Monitoring capabilities for databases that support it
#[async_trait]
pub trait Monitoring: DatabaseConnection {
    /// Get database metrics
    async fn get_metrics(&self) -> Result<DatabaseMetrics, DatabaseError>;

    /// Get active connections/sessions
    async fn get_active_connections(&self) -> Result<Vec<ActiveConnection>, DatabaseError>;

    /// Get database statistics
    async fn get_statistics(&self) -> Result<JsonValue, DatabaseError>;
}

/// Schema management for SQL databases
#[async_trait]
pub trait SchemaManagement: DatabaseConnection {
    /// Create a new table/collection
    async fn create_table(&self, definition: &TableDefinition) -> Result<(), DatabaseError>;

    /// Drop a table/collection
    async fn drop_table(&self, name: &str, cascade: bool) -> Result<(), DatabaseError>;

    /// Alter a table/collection structure
    async fn alter_table(&self, name: &str, changes: &TableChanges) -> Result<(), DatabaseError>;

    /// Create an index
    async fn create_index(&self, definition: &IndexDefinition) -> Result<(), DatabaseError>;

    /// Drop an index
    async fn drop_index(&self, name: &str) -> Result<(), DatabaseError>;
}

/// Bulk operations support
#[async_trait]
pub trait BulkOperations: DatabaseConnection {
    /// Insert multiple records
    async fn bulk_insert(
        &self,
        collection: &str,
        records: Vec<JsonValue>,
    ) -> Result<BulkResult, DatabaseError>;

    /// Update multiple records
    async fn bulk_update(
        &self,
        collection: &str,
        updates: Vec<UpdateOperation>,
    ) -> Result<BulkResult, DatabaseError>;

    /// Delete multiple records
    async fn bulk_delete(
        &self,
        collection: &str,
        filter: JsonValue,
    ) -> Result<BulkResult, DatabaseError>;
}

/// NoSQL specific operations
#[async_trait]
pub trait NoSQLOperations: DatabaseConnection {
    /// Perform aggregation pipeline
    async fn aggregate(
        &self,
        collection: &str,
        pipeline: Vec<JsonValue>,
    ) -> Result<Vec<JsonValue>, DatabaseError>;

    /// Find documents with advanced query
    async fn find(
        &self,
        collection: &str,
        filter: JsonValue,
        options: FindOptions,
    ) -> Result<Vec<JsonValue>, DatabaseError>;

    /// Update documents with operators
    async fn update_with_operators(
        &self,
        collection: &str,
        filter: JsonValue,
        update: JsonValue,
    ) -> Result<UpdateResult, DatabaseError>;
}

/// Key-Value operations for Redis-like databases
#[async_trait]
pub trait KeyValueOperations: DatabaseConnection {
    /// Get a value by key
    async fn get(&self, key: &str) -> Result<Option<Vec<u8>>, DatabaseError>;

    /// Set a key-value pair
    async fn set(&self, key: &str, value: Vec<u8>, ttl: Option<i64>) -> Result<(), DatabaseError>;

    /// Delete a key
    async fn delete(&self, key: &str) -> Result<bool, DatabaseError>;

    /// Get keys matching a pattern
    async fn keys(&self, pattern: &str) -> Result<Vec<String>, DatabaseError>;

    /// Set multiple key-value pairs
    async fn mset(&self, pairs: Vec<(String, Vec<u8>)>) -> Result<(), DatabaseError>;

    /// Get multiple values by keys
    async fn mget(&self, keys: Vec<String>) -> Result<Vec<Option<Vec<u8>>>, DatabaseError>;
}