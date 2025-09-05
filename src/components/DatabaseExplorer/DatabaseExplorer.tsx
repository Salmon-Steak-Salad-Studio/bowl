import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import TableList from './TableList/TableList';
import TableViewer from './TableViewer/TableViewer';
import Dashboard from '../Dashboard/Dashboard';
import styles from './DatabaseExplorer.module.scss';
import { DatabaseConnection, DEFAULT_PORTS } from '../../types/database';
import { buildDatabaseUrl } from '../../utils/databaseUrlParser';
import { useRightPanelStore } from '../../stores/rightPanelStore';

interface DatabaseExplorerProps {
  connection: DatabaseConnection;
}

interface TableInfo {
  name: string;
  row_count: number;
  schema?: string;
}

interface TableData {
  columns: string[];
  rows: any[][];
}

import { useStatus } from '../../stores/statusStore';

const DatabaseExplorer: React.FC<DatabaseExplorerProps> = ({ connection }) => {
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [selectedSchema, setSelectedSchema] = useState<string | undefined>(undefined);
  const [tableData, setTableData] = useState<TableData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [leftPanelWidth, setLeftPanelWidth] = useState(300);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const status = useStatus();
  const { view, selectedTable: panelSelectedTable, selectedSchema: panelSelectedSchema, showTable } = useRightPanelStore();

  // Handle view changes from the store
  useEffect(() => {
    if (view === 'table' && panelSelectedTable) {
      // If switching back to table view, load the selected table data
      if (panelSelectedTable !== selectedTable || panelSelectedSchema !== selectedSchema) {
        handleTableSelect(panelSelectedTable, panelSelectedSchema);
      }
    }
  }, [view, panelSelectedTable, panelSelectedSchema]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const newWidth = e.clientX - containerRect.left;

    // Limit the width between 200 and 600 pixels
    if (newWidth >= 200 && newWidth <= 600) {
      setLeftPanelWidth(newWidth);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging]);


  // Connect to database on mount
  useEffect(() => {
    connectToDatabase();

    // Cleanup on unmount
    return () => {
      disconnectDatabase();
    };
  }, [connection.id]);

  const connectToDatabase = async () => {
    try {
      setLoading(true);
      setError(null);

      // Build database URL from connection info
      const databaseUrl = connection.url || buildDatabaseUrl({
        type: connection.type,
        host: connection.host || 'localhost',
        port: connection.port || DEFAULT_PORTS[connection.type],
        database: connection.database || '',
        username: connection.username || '',
        password: connection.password || '',
        ssl: connection.ssl || false
      });

      console.log('Connecting to database with URL:', databaseUrl);
      console.log('Connection ID:', connection.id);

      // Connect to database
      await invoke('connect_database', {
        connectionId: connection.id,
        databaseUrl
      });

      console.log('Connected successfully');
      setIsConnected(true);
      status.setSuccess('Database connected');

      // Load tables
      await loadTables();
    } catch (err) {
      console.error('Failed to connect:', err);
      setError(err as string);
      setIsConnected(false);
      status.setError(`Connection failed: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const disconnectDatabase = async () => {
    try {
      await invoke('disconnect_database', {
        connectionId: connection.id
      });
      setIsConnected(false);
    } catch (err) {
      console.error('Failed to disconnect:', err);
    }
  };

  const loadTables = async () => {
    try {
      console.log('Loading tables for connection:', connection.id);
      status.setInfo('Loading tables...');
      const tablesData = await invoke<TableInfo[]>('get_tables', {
        connectionId: connection.id
      });

      console.log('Tables loaded:', tablesData);
      setTables(tablesData);
      status.setSuccess(`${tablesData.length} tables loaded`);
    } catch (err) {
      console.error('Failed to load tables:', err);
      setError(err as string);
      status.setError(`Failed to load tables: ${err}`);
    }
  };

  const handleTableSelect = async (tableName: string, schema?: string) => {
    setLoading(true);
    setSelectedTable(tableName);
    setSelectedSchema(schema);
    showTable(tableName, schema); // Update the store
    const fullTableName = schema ? `${schema}.${tableName}` : tableName;
    status.setInfo(`Loading table ${fullTableName}...`);
    setTableData(null);
    setError(null);

    try {
      const data = await invoke<TableData>('get_table_data', {
        connectionId: connection.id,
        tableName,
        tableSchema: schema,
        limit: 100
      });

      setTableData(data);
      status.setSuccess(`Table ${fullTableName}: ${data.rows.length} rows`);
    } catch (err) {
      console.error('Failed to load table data:', err);
      setError(err as string);
      status.setError(`Failed to load table data: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  // const handleDisconnect = async () => {
  //   await disconnectDatabase();
  //   // You might want to emit an event or callback to parent component
  // };

  if (error && !isConnected) {
    return (
      <div className={styles.errorState}>
        <h2>Connection Failed</h2>
        <p>{error}</p>
        <button onClick={connectToDatabase}>Retry Connection</button>
      </div>
    );
  }

  return (
    <div className={styles.explorerContainer}>
      {/* Uncomment if you want the header */}
      {/* <div className={styles.connectionHeader}>
        <div className={styles.connectionInfo}>
          <div className={styles.statusIndicator} />
          <div>
            <h1>{connection.name}</h1>
            <p>{connection.type} • {isConnected ? 'Connected' : 'Connecting...'}</p>
          </div>
        </div>
        <button className={styles.disconnectBtn} onClick={handleDisconnect}>
          Disconnect
        </button>
      </div> */}

      <div className={styles.splitView} ref={containerRef}>
        <div className={styles.leftPanel} style={{ width: `${leftPanelWidth}px` }}>
          <TableList
            tables={tables}
            selectedTable={selectedTable}
            onTableSelect={handleTableSelect}
            connectionId={connection.id}
          />
        </div>

        <div
          className={`${styles.divider} ${isDragging ? styles.dragging : ''}`}
          onMouseDown={handleMouseDown}
        >
          <div className={styles.dividerLine}></div>
        </div>

        <div className={styles.rightPanel} style={{ width: `calc(100% - ${leftPanelWidth}px - 5px)` }}>
          {view === 'dashboard' ? (
            <Dashboard connectionId={connection.id} />
          ) : (
            <TableViewer
              tableName={selectedTable}
              tableSchema={selectedSchema}
              data={tableData}
              loading={loading}
              connectionId={connection.id}
              onRefresh={() => selectedTable && handleTableSelect(selectedTable, selectedSchema)}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default DatabaseExplorer;