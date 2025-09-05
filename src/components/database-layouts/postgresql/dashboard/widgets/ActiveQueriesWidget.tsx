import React from 'react';
import styles from './Widget.module.scss';

export interface ActiveQuery {
  pid: number;
  usename: string;
  duration: string;
  state: string;
  query: string;
}

interface ActiveQueriesWidgetProps {
  queries: ActiveQuery[];
}

const formatDuration = (duration: string): string => {
  const match = duration.match(/(\d+):(\d+):(\d+\.?\d*)/);
  if (match) {
    const hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);
    const seconds = parseFloat(match[3]);

    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${Math.floor(seconds)}s`;
    return `${seconds.toFixed(1)}s`;
  }
  return duration;
};

const ActiveQueriesWidget: React.FC<ActiveQueriesWidgetProps> = ({ queries }) => {
  return (
    <div className={`${styles.widget} ${styles.wide}`}>
      <h3>Active Queries ({queries.length})</h3>
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>PID</th>
              <th>User</th>
              <th>Duration</th>
              <th>State</th>
              <th>Query</th>
            </tr>
          </thead>
          <tbody>
            {queries.length === 0 ? (
              <tr>
                <td colSpan={5} className={styles.empty}>No active queries</td>
              </tr>
            ) : (
              queries.map((query) => (
                <tr key={query.pid}>
                  <td>{query.pid}</td>
                  <td>{query.usename}</td>
                  <td className={styles.duration}>{formatDuration(query.duration)}</td>
                  <td>
                    <span className={`${styles.state} ${styles[query.state]}`}>
                      {query.state}
                    </span>
                  </td>
                  <td className={styles.query}>
                    <code>{query.query.substring(0, 100)}...</code>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ActiveQueriesWidget;