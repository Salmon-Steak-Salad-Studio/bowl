use std::fmt;
use serde::{Deserialize, Serialize};

/// Database error types
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum DatabaseError {
    /// Connection-related errors
    ConnectionError(String),
    
    /// Authentication failures
    AuthenticationError(String),
    
    /// Query execution errors
    QueryError(String),
    
    /// Transaction-related errors
    TransactionError(String),
    
    /// Schema/structure errors
    SchemaError(String),
    
    /// Data validation errors
    ValidationError(String),
    
    /// Timeout errors
    TimeoutError(String),
    
    /// Resource not found
    NotFound(String),
    
    /// Permission denied
    PermissionDenied(String),
    
    /// Database-specific errors
    DatabaseSpecific { 
        database: String, 
        code: Option<String>,
        message: String 
    },
    
    /// Network errors
    NetworkError(String),
    
    /// Serialization/Deserialization errors
    SerializationError(String),
    
    /// Unsupported operation
    UnsupportedOperation(String),
    
    /// Generic internal error
    InternalError(String),
}

impl fmt::Display for DatabaseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DatabaseError::ConnectionError(msg) => write!(f, "Connection error: {}", msg),
            DatabaseError::AuthenticationError(msg) => write!(f, "Authentication error: {}", msg),
            DatabaseError::QueryError(msg) => write!(f, "Query error: {}", msg),
            DatabaseError::TransactionError(msg) => write!(f, "Transaction error: {}", msg),
            DatabaseError::SchemaError(msg) => write!(f, "Schema error: {}", msg),
            DatabaseError::ValidationError(msg) => write!(f, "Validation error: {}", msg),
            DatabaseError::TimeoutError(msg) => write!(f, "Timeout error: {}", msg),
            DatabaseError::NotFound(msg) => write!(f, "Not found: {}", msg),
            DatabaseError::PermissionDenied(msg) => write!(f, "Permission denied: {}", msg),
            DatabaseError::DatabaseSpecific { database, code, message } => {
                write!(f, "{} error", database)?;
                if let Some(c) = code {
                    write!(f, " [{}]", c)?;
                }
                write!(f, ": {}", message)
            },
            DatabaseError::NetworkError(msg) => write!(f, "Network error: {}", msg),
            DatabaseError::SerializationError(msg) => write!(f, "Serialization error: {}", msg),
            DatabaseError::UnsupportedOperation(msg) => write!(f, "Unsupported operation: {}", msg),
            DatabaseError::InternalError(msg) => write!(f, "Internal error: {}", msg),
        }
    }
}

impl std::error::Error for DatabaseError {}

// Conversion from sqlx errors
impl From<sqlx::Error> for DatabaseError {
    fn from(err: sqlx::Error) -> Self {
        match err {
            sqlx::Error::Configuration(msg) => DatabaseError::ConnectionError(msg.to_string()),
            sqlx::Error::Database(db_err) => {
                DatabaseError::DatabaseSpecific {
                    database: "SQL".to_string(),
                    code: db_err.code().map(|c| c.to_string()),
                    message: db_err.message().to_string(),
                }
            },
            sqlx::Error::Io(io_err) => DatabaseError::NetworkError(io_err.to_string()),
            sqlx::Error::Tls(tls_err) => DatabaseError::ConnectionError(format!("TLS error: {}", tls_err)),
            sqlx::Error::Protocol(msg) => DatabaseError::ConnectionError(format!("Protocol error: {}", msg)),
            sqlx::Error::RowNotFound => DatabaseError::NotFound("Row not found".to_string()),
            sqlx::Error::TypeNotFound { type_name } => {
                DatabaseError::SchemaError(format!("Type not found: {}", type_name))
            },
            sqlx::Error::ColumnIndexOutOfBounds { index, len } => {
                DatabaseError::QueryError(format!("Column index {} out of bounds (len: {})", index, len))
            },
            sqlx::Error::ColumnNotFound(col) => {
                DatabaseError::QueryError(format!("Column not found: {}", col))
            },
            sqlx::Error::ColumnDecode { index, source } => {
                DatabaseError::SerializationError(format!("Failed to decode column {}: {}", index, source))
            },
            sqlx::Error::PoolTimedOut => DatabaseError::TimeoutError("Connection pool timeout".to_string()),
            sqlx::Error::PoolClosed => DatabaseError::ConnectionError("Connection pool closed".to_string()),
            sqlx::Error::WorkerCrashed => DatabaseError::InternalError("Worker crashed".to_string()),
            _ => DatabaseError::InternalError(err.to_string()),
        }
    }
}

// Conversion from serde_json errors
impl From<serde_json::Error> for DatabaseError {
    fn from(err: serde_json::Error) -> Self {
        DatabaseError::SerializationError(err.to_string())
    }
}

// Result type alias for cleaner code
pub type DatabaseResult<T> = Result<T, DatabaseError>;