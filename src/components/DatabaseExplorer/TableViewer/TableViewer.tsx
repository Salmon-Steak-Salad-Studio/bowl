import React from 'react';
import styles from './TableViewer.module.scss';

interface TableData {
  columns: string[];
  rows: any[][];
}

interface TableViewerProps {
  tableName: string | null;
  data: TableData | null;
  loading?: boolean;
}

const TableViewer: React.FC<TableViewerProps> = ({ tableName, data, loading }) => {
  if (!tableName) {
    return (
      <div className={styles.emptyState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5"/>
          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5"/>
          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5"/>
          <line x1="15" y1="9" x2="15" y2="21" stroke="currentColor" strokeWidth="1.5"/>
        </svg>
        <h3>Select a table</h3>
        <p>Choose a table from the list to view its contents</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner}></div>
        <p>Loading table data...</p>
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className={styles.emptyState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="1.5"/>
          <path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M11 8v6M8 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <h3>No data found</h3>
        <p>This table doesn't contain any rows</p>
      </div>
    );
  }

  return (
    <div className={styles.tableViewer}>
      <div className={styles.header}>
        <h2>{tableName}</h2>
        <div className={styles.actions}>
          <button className={styles.actionBtn}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              <polyline points="16 6 12 2 8 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              <line x1="12" y1="2" x2="12" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
            Export
          </button>
          <button className={styles.actionBtn}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
              <path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
            Filter
          </button>
        </div>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              {data.columns.map((column, index) => (
                <th key={index}>
                  <div className={styles.columnHeader}>
                    <span>{column}</span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                      <path d="M7 10l5-5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M7 14l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>
                    <div className={styles.cellContent}>
                      {cell === null ? (
                        <span className={styles.nullValue}>NULL</span>
                      ) : typeof cell === 'boolean' ? (
                        <span className={styles.booleanValue}>{cell.toString()}</span>
                      ) : typeof cell === 'number' ? (
                        <span className={styles.numberValue}>{cell}</span>
                      ) : (
                        <span>{cell}</span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.footer}>
        <span>Showing {data.rows.length} rows</span>
        <div className={styles.pagination}>
          <button disabled>Previous</button>
          <span>Page 1 of 1</span>
          <button disabled>Next</button>
        </div>
      </div>
    </div>
  );
};

export default TableViewer;