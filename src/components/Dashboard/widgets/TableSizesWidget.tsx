import React from 'react';
import styles from './Widget.module.scss';

export interface TableSize {
  schemaname: string;
  tablename: string;
  size: string;
}

interface TableSizesWidgetProps {
  tables: TableSize[];
}

const TableSizesWidget: React.FC<TableSizesWidgetProps> = ({ tables }) => {
  return (
    <div className={styles.widget}>
      <h3>Largest Tables</h3>
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Schema</th>
              <th>Table</th>
              <th>Size</th>
            </tr>
          </thead>
          <tbody>
            {tables.length === 0 ? (
              <tr>
                <td colSpan={3} className={styles.empty}>No tables found</td>
              </tr>
            ) : (
              tables.map((table) => (
                <tr key={`${table.schemaname}.${table.tablename}`}>
                  <td>{table.schemaname}</td>
                  <td>{table.tablename}</td>
                  <td className={styles.size}>{table.size}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TableSizesWidget;