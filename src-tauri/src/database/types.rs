use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;

/// Database connection configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectionConfig {
    pub url: String,
    pub max_connections: Option<u32>,
    pub min_connections: Option<u32>,
    pub connection_timeout: Option<u64>,
    pub idle_timeout: Option<u64>,
    pub ssl: Option<bool>,
}

/// Information about a collection/table
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CollectionInfo {
    pub name: String,
    pub schema: Option<String>,
    pub collection_type: CollectionType,
    pub row_count: Option<i64>,
    pub size_bytes: Option<i64>,
}

/// Type of collection/table
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum CollectionType {
    Table,
    View,
    MaterializedView,
    Collection,  // MongoDB
    KeySpace,    // Redis
}

/// Field/Column schema information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FieldSchema {
    pub name: String,
    pub data_type: DataType,
    pub is_nullable: bool,
    pub is_primary: bool,
    pub is_unique: bool,
    pub default_value: Option<String>,
    pub max_length: Option<i64>,
}

/// Supported data types across databases
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum DataType {
    // Numeric types
    Integer,
    BigInt,
    Float,
    Double,
    Decimal(u32, u32),
    
    // String types
    String,
    Text,
    Char(u32),
    VarChar(u32),
    
    // Date/Time types
    Date,
    Time,
    DateTime,
    Timestamp,
    
    // Boolean
    Boolean,
    
    // Binary
    Binary,
    Blob,
    
    // JSON/Document
    Json,
    Document,
    
    // Array
    Array(Box<DataType>),
    
    // Other
    Uuid,
    Unknown(String),
}

/// Generic query type supporting different database paradigms
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum Query {
    // SQL queries
    Sql(String),
    
    // Structured queries
    Select {
        collection: String,
        fields: Option<Vec<String>>,
        filter: Option<JsonValue>,
        sort: Option<Vec<SortField>>,
        limit: Option<i64>,
        offset: Option<i64>,
    },
    Insert {
        collection: String,
        data: JsonValue,
    },
    Update {
        collection: String,
        filter: JsonValue,
        data: JsonValue,
    },
    Delete {
        collection: String,
        filter: JsonValue,
    },
    
    // NoSQL specific
    Aggregate {
        collection: String,
        pipeline: Vec<JsonValue>,
    },
    
    // Key-Value specific
    KeyValue(KeyValueCommand),
}

/// Key-Value database commands
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum KeyValueCommand {
    Get(String),
    Set { key: String, value: Vec<u8>, ttl: Option<i64> },
    Delete(String),
    Keys(String),
    Expire { key: String, ttl: i64 },
}

/// Sort field specification
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SortField {
    pub field: String,
    pub order: SortOrder,
}

/// Sort order
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum SortOrder {
    Asc,
    Desc,
}

/// Query execution result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QueryResult {
    pub affected_rows: Option<i64>,
    pub data: Option<Vec<JsonValue>>,
    pub message: Option<String>,
}

/// Data retrieval result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DataResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<JsonValue>>,
    pub total_count: Option<i64>,
}

/// Database health status
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthStatus {
    pub is_healthy: bool,
    pub latency_ms: u64,
    pub version: String,
    pub details: Option<JsonValue>,
}

/// Database metrics
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatabaseMetrics {
    pub connections_active: u32,
    pub connections_idle: u32,
    pub queries_per_second: f64,
    pub cache_hit_ratio: f64,
    pub disk_usage_bytes: i64,
    pub custom_metrics: Option<JsonValue>,
}

/// Active connection information
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveConnection {
    pub id: String,
    pub user: String,
    pub database: Option<String>,
    pub state: String,
    pub duration_ms: u64,
    pub query: Option<String>,
}

/// Table definition for schema management
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableDefinition {
    pub name: String,
    pub schema: Option<String>,
    pub columns: Vec<ColumnDefinition>,
    pub primary_key: Option<Vec<String>>,
    pub indexes: Option<Vec<IndexDefinition>>,
    pub constraints: Option<Vec<ConstraintDefinition>>,
}

/// Column definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnDefinition {
    pub name: String,
    pub data_type: DataType,
    pub nullable: bool,
    pub default: Option<String>,
    pub unique: bool,
    pub auto_increment: bool,
}

/// Index definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IndexDefinition {
    pub name: String,
    pub table: String,
    pub columns: Vec<String>,
    pub unique: bool,
    pub index_type: Option<IndexType>,
}

/// Index types
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum IndexType {
    BTree,
    Hash,
    GiST,
    GIN,
    BRIN,
}

/// Constraint definition
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConstraintDefinition {
    pub name: String,
    pub constraint_type: ConstraintType,
}

/// Constraint types
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ConstraintType {
    PrimaryKey(Vec<String>),
    ForeignKey {
        columns: Vec<String>,
        references_table: String,
        references_columns: Vec<String>,
    },
    Unique(Vec<String>),
    Check(String),
}

/// Table alteration changes
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableChanges {
    pub add_columns: Option<Vec<ColumnDefinition>>,
    pub drop_columns: Option<Vec<String>>,
    pub modify_columns: Option<Vec<ColumnDefinition>>,
    pub add_constraints: Option<Vec<ConstraintDefinition>>,
    pub drop_constraints: Option<Vec<String>>,
}

/// Bulk operation result
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BulkResult {
    pub success_count: i64,
    pub error_count: i64,
    pub errors: Option<Vec<String>>,
}

/// Update operation for bulk updates
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateOperation {
    pub filter: JsonValue,
    pub update: JsonValue,
}

/// Find options for NoSQL databases
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FindOptions {
    pub projection: Option<JsonValue>,
    pub sort: Option<JsonValue>,
    pub limit: Option<i64>,
    pub skip: Option<i64>,
}

/// Update result for NoSQL operations
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateResult {
    pub matched_count: i64,
    pub modified_count: i64,
    pub upserted_id: Option<JsonValue>,
}

// Legacy compatibility types for existing code
/// Legacy table information type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableInfo {
    pub name: String,
    pub row_count: i64,
    pub schema: Option<String>,
}

/// Legacy table data type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableData {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<JsonValue>>,
}

/// Legacy table update type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableUpdate {
    pub row: usize,
    pub column: String,
    pub value: JsonValue,
    pub primary_key: JsonValue,
}

/// Legacy table insert type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableInsert {
    pub column: String,
    pub value: JsonValue,
}

/// Legacy column schema type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnSchema {
    pub name: String,
    pub data_type: String,
    pub is_nullable: bool,
    pub is_primary: bool,
    pub default_value: Option<String>,
    pub max_length: Option<i64>,
}