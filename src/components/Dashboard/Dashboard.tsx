import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import styles from './Dashboard.module.scss';
import { useStatus } from '../../stores/statusStore';

// Types match the JSON returned from backend
type ActiveQuery = Record<string, any>;
type DatabaseStats = Record<string, any>;
type TableSize = Record<string, any>;
type IndexUsage = Record<string, any>;

interface DashboardProps {
  connectionId: string;
}

const Dashboard: React.FC<DashboardProps> = ({ connectionId }) => {
  const [activeQueries, setActiveQueries] = useState<ActiveQuery[]>([]);
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);
  const [tableSizes, setTableSizes] = useState<TableSize[]>([]);
  const [indexUsage, setIndexUsage] = useState<IndexUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const status = useStatus();

  useEffect(() => {
    fetchDashboardData();
    
    if (autoRefresh) {
      const interval = setInterval(fetchDashboardData, 5000); // Refresh every 5 seconds
      return () => clearInterval(interval);
    }
  }, [connectionId, autoRefresh]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch all monitoring data in parallel
      const [queries, stats, sizes, indexes] = await Promise.all([
        invoke<any[]>('get_active_queries', { connectionId }),
        invoke<any>('get_database_stats', { connectionId }),
        invoke<any[]>('get_table_sizes', { connectionId, limit: 10 }),
        invoke<any[]>('get_index_usage', { connectionId, limit: 10 })
      ]);

      setActiveQueries(queries);
      setDbStats(stats);
      setTableSizes(sizes);
      setIndexUsage(indexes);
      
      status.setSuccess('Dashboard data refreshed');
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      status.setError(`Failed to load dashboard: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (duration: string) => {
    // Parse PostgreSQL interval format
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

  const formatNumber = (num: number): string => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  return (
    <div className={styles.dashboard}>
      <div className={styles.header}>
        <h2>Database Performance Dashboard</h2>
        <div className={styles.controls}>
          <button 
            className={`${styles.refreshToggle} ${autoRefresh ? styles.active : ''}`}
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            {autoRefresh ? 'Auto Refresh: ON' : 'Auto Refresh: OFF'}
          </button>
          <button className={styles.refreshButton} onClick={fetchDashboardData}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M21 2v6h-6M3 12a9 9 0 0115-6.7L21 8M3 22v-6h6M21 12a9 9 0 01-15 6.7L3 16" 
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Refresh Now
          </button>
        </div>
      </div>

      {loading && <div className={styles.loading}>Loading dashboard data...</div>}

      <div className={styles.grid}>
        {/* Database Statistics */}
        {dbStats && (
          <div className={styles.widget}>
            <h3>Database Overview</h3>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <span className={styles.label}>Database</span>
                <span className={styles.value}>{dbStats.datname || 'N/A'}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Active Connections</span>
                <span className={styles.value}>{dbStats.numbackends || 0}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Transactions</span>
                <span className={styles.value}>
                  <span className={styles.success}>{formatNumber(dbStats.xact_commit || 0)}</span>
                  {' / '}
                  <span className={styles.error}>{formatNumber(dbStats.xact_rollback || 0)}</span>
                </span>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Cache Hit Ratio</span>
                <span className={`${styles.value} ${(dbStats.cache_hit_ratio || 0) > 0.95 ? styles.success : styles.warning}`}>
                  {((dbStats.cache_hit_ratio || 0) * 100).toFixed(2)}%
                </span>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Tuples Returned</span>
                <span className={styles.value}>{formatNumber(dbStats.tup_returned || 0)}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.label}>Tuples Fetched</span>
                <span className={styles.value}>{formatNumber(dbStats.tup_fetched || 0)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Active Queries */}
        <div className={`${styles.widget} ${styles.wide}`}>
          <h3>Active Queries ({activeQueries.length})</h3>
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
                {activeQueries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={styles.empty}>No active queries</td>
                  </tr>
                ) : (
                  activeQueries.map((query) => (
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

        {/* Table Sizes */}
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
                {tableSizes.map((table) => (
                  <tr key={`${table.schemaname}.${table.tablename}`}>
                    <td>{table.schemaname}</td>
                    <td>{table.tablename}</td>
                    <td className={styles.size}>{table.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Index Usage */}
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
                {indexUsage.map((index) => (
                  <tr key={`${index.schemaname}.${index.indexname}`}>
                    <td className={styles.indexName}>
                      <span className={styles.schema}>{index.schemaname}.</span>
                      {index.indexname}
                    </td>
                    <td>{formatNumber(index.idx_scan)}</td>
                    <td>{formatNumber(index.idx_tup_read)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;