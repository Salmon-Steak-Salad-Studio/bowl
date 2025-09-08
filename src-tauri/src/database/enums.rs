use serde::{Deserialize, Serialize};
use sqlx::postgres::PgRow;
use sqlx::Row;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnumInfo {
    pub name: String,
    pub schema: String,
    pub values: Vec<String>,
    pub description: Option<String>,
}

impl super::legacy::DbPool {
    pub async fn get_enums(&self) -> Result<Vec<EnumInfo>, String> {
        match self {
            super::legacy::DbPool::Postgres(pool) => {
                // Query to get all enum types and their values
                let query = r#"
                    WITH enum_types AS (
                        SELECT 
                            n.nspname AS schema_name,
                            t.typname AS enum_name,
                            t.oid AS enum_oid,
                            obj_description(t.oid, 'pg_type') AS description
                        FROM pg_type t
                        JOIN pg_namespace n ON n.oid = t.typnamespace
                        WHERE t.typtype = 'e'
                        AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
                        ORDER BY n.nspname, t.typname
                    )
                    SELECT 
                        et.schema_name,
                        et.enum_name,
                        et.description,
                        array_agg(e.enumlabel ORDER BY e.enumsortorder) AS enum_values
                    FROM enum_types et
                    JOIN pg_enum e ON e.enumtypid = et.enum_oid
                    GROUP BY et.schema_name, et.enum_name, et.description
                    ORDER BY et.schema_name, et.enum_name
                "#;

                let rows: Vec<PgRow> = sqlx::query(query)
                    .fetch_all(pool)
                    .await
                    .map_err(|e| e.to_string())?;

                let mut enums = Vec::new();
                for row in rows {
                    let schema: String = row.try_get("schema_name").unwrap_or_else(|_| "public".to_string());
                    let name: String = row.try_get("enum_name").map_err(|e| e.to_string())?;
                    let description: Option<String> = row.try_get("description").ok();
                    let values: Vec<String> = row.try_get("enum_values").unwrap_or_default();

                    enums.push(EnumInfo {
                        name,
                        schema,
                        values,
                        description,
                    });
                }

                Ok(enums)
            }
            _ => {
                // For non-PostgreSQL databases, return empty list as they don't have enum types
                Ok(Vec::new())
            }
        }
    }
}