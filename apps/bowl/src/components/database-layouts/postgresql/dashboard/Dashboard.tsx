import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import styles from './Dashboard.module.scss';
import { useStatus } from '../../../../stores/statusStore';
import DatabaseStatsWidget, { DatabaseStats } from './widgets/DatabaseStatsWidget';
import ActiveQueriesWidget, { ActiveQuery } from './widgets/ActiveQueriesWidget';
import TableSizesWidget, { TableSize } from './widgets/TableSizesWidget';
import IndexUsageWidget, { IndexUsage } from './widgets/IndexUsageWidget';

interface DashboardProps {
  connectionId: string;
}

const Dashboard: React.FC<DashboardProps> = ({ connectionId }) => {
  const [activeQueries, setActiveQueries] = useState<ActiveQuery[]>([]);
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);
  const [tableSizes, setTableSizes] = useState<TableSize[]>([]);
  const [indexUsage, setIndexUsage] = useState<IndexUsage[]>([]);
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
    }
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
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Refresh Now
          </button>
        </div>
      </div>

      <div className={styles.grid}>
        <DatabaseStatsWidget stats={dbStats} />
        <ActiveQueriesWidget queries={activeQueries} />
        <TableSizesWidget tables={tableSizes} />
        <IndexUsageWidget indexes={indexUsage} />
      </div>
    </div>
  );
};

export default Dashboard;