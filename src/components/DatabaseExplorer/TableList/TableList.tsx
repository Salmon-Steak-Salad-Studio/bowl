import React, { useState, useEffect } from 'react';
import styles from './TableList.module.scss';

interface Table {
  name: string;
  rowCount?: number;
  row_count?: number;
  schema?: string;
}

interface TableListProps {
  tables: Table[];
  selectedTable: string | null;
  onTableSelect: (tableName: string, schema?: string) => void;
  connectionId: string;
}

interface SchemaGroup {
  schema: string;
  tables: Table[];
  isExpanded: boolean;
}

const TableList: React.FC<TableListProps> = ({ tables, selectedTable, onTableSelect }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [schemaGroups, setSchemaGroups] = useState<SchemaGroup[]>([]);

  useEffect(() => {
    // Group tables by schema
    const groups: { [key: string]: Table[] } = {};
    tables.forEach(table => {
      const schema = table.schema || 'public';
      if (!groups[schema]) {
        groups[schema] = [];
      }
      groups[schema].push(table);
    });

    // Sort schemas with 'public' first
    const sortedSchemas = Object.entries(groups).sort((a, b) => {
      if (a[0] === 'public') return -1;
      if (b[0] === 'public') return 1;
      return a[0].localeCompare(b[0]);
    });

    const groupedSchemas = sortedSchemas.map(([schema, tables]) => ({
      schema,
      tables,
      isExpanded: schema === 'public' // Only public schema expanded by default
    }));

    setSchemaGroups(groupedSchemas);
  }, [tables]);

  const toggleSchema = (schemaName: string) => {
    setSchemaGroups(prev =>
      prev.map(group =>
        group.schema === schemaName
          ? { ...group, isExpanded: !group.isExpanded }
          : group
      )
    );
  };

  const filteredSchemaGroups = schemaGroups.map(group => ({
    ...group,
    tables: group.tables.filter(table =>
      table.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(group => searchQuery === '' || group.tables.length > 0);

  const totalTableCount = filteredSchemaGroups.reduce((acc, g) => acc + g.tables.length, 0);

  return (
    <div className={styles.tableList}>
      {/* <div className={styles.header}>
        <h3>Tables</h3>
        <span className={styles.tableCount}>{totalTableCount}</span>
      </div> */}

      {/* <div className={styles.searchBox}>
        <input
          type="text"
          placeholder="Search tables..."
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div> */}

      <div className={styles.tables}>
        {filteredSchemaGroups.length === 0 ? (
          <div className={styles.emptyState}>
            <p>No tables found</p>
          </div>
        ) : (
          filteredSchemaGroups.map((group) => (
            <div key={group.schema} className={styles.schemaGroup}>
              <div
                className={styles.schemaHeader}
                onClick={() => toggleSchema(group.schema)}
              >
                <div className={styles.expandIcon}>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    style={{ transform: group.isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
                  >
                    <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className={styles.schemaIcon}>
                  {group.schema === 'public' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                      <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M3 7H21L19 2H5L3 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      <path d="M3 12H21" stroke="currentColor" strokeWidth="2" />
                      <path d="M8 12V22" stroke="currentColor" strokeWidth="2" />
                      <path d="M16 12V22" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </div>
                <span className={styles.schemaName}>{group.schema}</span>
                <span className={styles.schemaCount}>{group.tables.length}</span>
              </div>
              {group.isExpanded && (
                <div className={styles.schemaTables}>
                  {group.tables.map((table) => (
                    <div
                      key={`${group.schema}.${table.name}`}
                      className={`${styles.tableItem} ${styles.nestedTable} ${selectedTable === table.name ? styles.selected : ''
                        }`}
                      onClick={() => onTableSelect(table.name, group.schema === 'public' ? undefined : group.schema)}
                    >
                      <div className={styles.tableIcon}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
                          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="2" />
                          <line x1="15" y1="9" x2="15" y2="21" stroke="currentColor" strokeWidth="2" />
                        </svg>
                      </div>
                      <div className={styles.tableInfo}>
                        <span className={styles.tableName}>{table.name}</span>
                        {group.schema !== 'public' && (
                          <span className={styles.schemaLabel}>{group.schema}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className={styles.searchBox}>
        <input
          type="text"
          placeholder="Search tables..."
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

    </div>
  );
};

export default TableList;