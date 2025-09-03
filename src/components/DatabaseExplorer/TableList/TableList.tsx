import React from 'react';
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
  onTableSelect: (tableName: string) => void;
}

const TableList: React.FC<TableListProps> = ({ tables, selectedTable, onTableSelect }) => {
  return (
    <div className={styles.tableList}>
      <div className={styles.header}>
        <h3>Tables</h3>
        <span className={styles.tableCount}>{tables.length}</span>
      </div>

      <div className={styles.searchBox}>
        <input
          type="text"
          placeholder="Search tables..."
          className={styles.searchInput}
        />
      </div>

      <div className={styles.tables}>
        {tables.map((table) => (
          <div
            key={table.name}
            className={`${styles.tableItem} ${selectedTable === table.name ? styles.selected : ''}`}
            onClick={() => onTableSelect(table.name)}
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
              {/* <span className={styles.rowCount}>{((table.rowCount ?? table.row_count ?? 0)).toLocaleString()} rows</span> */}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TableList;