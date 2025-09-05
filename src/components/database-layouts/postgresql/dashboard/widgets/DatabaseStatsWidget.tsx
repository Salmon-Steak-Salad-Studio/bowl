import React from 'react';
import styles from './Widget.module.scss';

export interface DatabaseStats {
  datname?: string;
  numbackends?: number;
  xact_commit?: number;
  xact_rollback?: number;
  cache_hit_ratio?: number;
  tup_returned?: number;
  tup_fetched?: number;
}

interface DatabaseStatsWidgetProps {
  stats: DatabaseStats | null;
}

const formatNumber = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
};

const DatabaseStatsWidget: React.FC<DatabaseStatsWidgetProps> = ({ stats }) => {
  if (!stats) return null;

  return (
    <div className={styles.widget}>
      <h3>Database Overview</h3>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.label}>Database</span>
          <span className={styles.value}>{stats.datname || 'N/A'}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Active Connections</span>
          <span className={styles.value}>{stats.numbackends || 0}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Transactions</span>
          <span className={styles.value}>
            <span className={styles.success}>{formatNumber(stats.xact_commit || 0)}</span>
            {' / '}
            <span className={styles.error}>{formatNumber(stats.xact_rollback || 0)}</span>
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Cache Hit Ratio</span>
          <span className={`${styles.value} ${(stats.cache_hit_ratio || 0) > 0.95 ? styles.success : styles.warning}`}>
            {((stats.cache_hit_ratio || 0) * 100).toFixed(2)}%
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Tuples Returned</span>
          <span className={styles.value}>{formatNumber(stats.tup_returned || 0)}</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.label}>Tuples Fetched</span>
          <span className={styles.value}>{formatNumber(stats.tup_fetched || 0)}</span>
        </div>
      </div>
    </div>
  );
};

export default DatabaseStatsWidget;