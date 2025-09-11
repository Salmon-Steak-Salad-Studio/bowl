use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;

/// Table information type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableInfo {
    pub name: String,
    pub row_count: i64,
    pub schema: Option<String>,
}

/// Table data type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableData {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<JsonValue>>,
}

/// Table update type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableUpdate {
    pub row: usize,
    pub column: String,
    pub value: JsonValue,
    pub primary_key: JsonValue,
}

/// Table insert type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableInsert {
    pub column: String,
    pub value: JsonValue,
}

/// Table delete type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableDelete {
    pub primary_key: JsonValue,
}

/// Batch table operations
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableBatchOperations {
    pub updates: Vec<TableUpdate>,
    pub inserts: Vec<Vec<TableInsert>>, // Each Vec<TableInsert> represents one row
    pub deletes: Vec<TableDelete>,
}

/// Column schema type
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ColumnSchema {
    pub name: String,
    pub data_type: String,
    pub is_nullable: bool,
    pub is_primary: bool,
    pub default_value: Option<String>,
    pub max_length: Option<i64>,
}