import React, { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import styles from './StructureView.module.scss';
import { ColumnSchema } from '../../../../../../types/database';

interface StructureViewProps {
  tableName: string;
  tableSchema?: string;
  connectionId: string;
}

const StructureView: React.FC<StructureViewProps> = ({ tableName, tableSchema, connectionId }) => {
  const [schema, setSchema] = useState<ColumnSchema[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSchema = async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await invoke<ColumnSchema[]>('get_table_schema', {
          connectionId,
          tableName,
          tableSchema,
        });
        setSchema(result);
      } catch (err) {
        setError(err as string);
      } finally {
        setLoading(false);
      }
    };

    fetchSchema();
  }, [tableName, tableSchema, connectionId]);

  const getTypeIcon = (dataType: string, isPrimary: boolean) => {
    if (isPrimary) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"
            fill="var(--warning)"
            stroke="var(--warning)"
            strokeWidth="1" />
        </svg>
      );
    }

    const type = dataType.toLowerCase();
    if (type.includes('int') || type.includes('number') || type.includes('decimal') || type.includes('float')) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="6" width="18" height="12" rx="2" stroke="var(--info)" strokeWidth="2" fill="var(--info)" fillOpacity="0.1" />
          <path d="M8 10h2v4H8zm4-2h2v6h-2z" fill="var(--info)" />
        </svg>
      );
    }

    if (type.includes('text') || type.includes('varchar') || type.includes('char')) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M4 7V4a1 1 0 011-1h14a1 1 0 011 1v3M4 7h16M4 7v13a1 1 0 001 1h14a1 1 0 001-1V7"
            stroke="var(--success)" strokeWidth="2" fill="none" />
          <path d="M8 11h8M8 15h6" stroke="var(--success)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    if (type.includes('bool') || type.includes('boolean')) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity="0.1" />
          <path d="M9 12l2 2 4-4" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    }

    if (type.includes('date') || type.includes('time') || type.includes('timestamp')) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4" width="18" height="16" rx="2" stroke="var(--text-secondary)" strokeWidth="2" fill="none" />
          <path d="M8 2v4M16 2v4M3 10h18" stroke="var(--text-secondary)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    // Default for other types
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="var(--text-secondary)" strokeWidth="2" fill="none" />
        <path d="M12 8v4M12 16h.01" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  };

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner}></div>
        <p>Loading schema...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="var(--error)" strokeWidth="2" />
          <path d="M9 9l6 6M15 9l-6 6" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <h3>Failed to load schema</h3>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className={styles.schemaView}>
      <div className={styles.header}>
        <h3>Schema for {tableName}</h3>
        <div className={styles.stats}>
          {schema.length} column{schema.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className={styles.schemaTable}>
        <table>
          <thead>
            <tr>
              <th>Column</th>
              <th>Type</th>
              <th>Nullable</th>
              <th>Default</th>
              <th>Constraints</th>
            </tr>
          </thead>
          <tbody>
            {schema.map((column, index) => (
              <tr key={index} className={column.is_primary ? styles.primaryKey : ''}>
                <td>
                  <div className={styles.columnName}>
                    <span className={styles.typeIcon}>
                      {getTypeIcon(column.data_type, column.is_primary)}
                    </span>
                    <span className={styles.name}>{column.name}</span>
                  </div>
                </td>
                <td>
                  <div className={styles.dataType}>
                    <span className={styles.type}>{column.data_type}</span>
                    {column.max_length && (
                      <span className={styles.length}>({column.max_length})</span>
                    )}
                  </div>
                </td>
                <td>
                  <span className={`${styles.nullable} ${column.is_nullable ? styles.yes : styles.no}`}>
                    {column.is_nullable ? (
                      <>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="var(--success)" strokeWidth="2" />
                          <path d="M9 12l2 2 4-4" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        True
                      </>
                    ) : (
                      <>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="var(--error)" strokeWidth="2" />
                          <path d="M15 9l-6 6M9 9l6 6" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        False
                      </>
                    )}
                  </span>
                </td>
                <td>
                  <span className={styles.default}>
                    {column.default_value ? (
                      <code>{column.default_value}</code>
                    ) : (
                      <span className={styles.none}>—</span>
                    )}
                  </span>
                </td>
                <td>
                  <div className={styles.constraints}>
                    {column.is_primary && (
                      <span className={styles.constraint} title="Primary Key">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"
                            fill="var(--warning)" stroke="var(--warning)" strokeWidth="1" />
                        </svg>
                        PK
                      </span>
                    )}
                    {!column.is_nullable && !column.is_primary && (
                      <span className={styles.constraint} title="Not Nullable">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="9" stroke="var(--error)" strokeWidth="2" />
                          <path d="M15 9l-6 6M9 9l6 6" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                        NN
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StructureView;