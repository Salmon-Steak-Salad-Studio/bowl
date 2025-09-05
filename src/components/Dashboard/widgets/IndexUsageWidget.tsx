import React from 'react';
import styles from './Widget.module.scss';

export interface IndexUsage {
  schemaname: string;
  indexname: string;
  idx_scan: number;
  idx_tup_read: number;
}

interface IndexUsageWidgetProps {
  indexes: IndexUsage[];
}

const formatNumber = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
};

const IndexUsageWidget: React.FC<IndexUsageWidgetProps> = ({ indexes }) => {
  return (
    <div className={styles.widget}>
      <h3>Most Used Indexes</h3>
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Index</th>
              <th>Scans</th>
              <th>Rows Read</th>
            </tr>
          </thead>
          <tbody>
            {indexes.length === 0 ? (
              <tr>
                <td colSpan={3} className={styles.empty}>No index statistics available</td>
              </tr>
            ) : (
              indexes.map((index) => (
                <tr key={`${index.schemaname}.${index.indexname}`}>
                  <td className={styles.indexName}>
                    <span className={styles.schema}>{index.schemaname}.</span>
                    {index.indexname}
                  </td>
                  <td>{formatNumber(index.idx_scan)}</td>
                  <td>{formatNumber(index.idx_tup_read)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default IndexUsageWidget;