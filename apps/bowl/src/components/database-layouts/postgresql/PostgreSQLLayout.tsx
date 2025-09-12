import React, { useState, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  FiDatabase,
  FiTable,
  FiEye,
  FiCode,
  FiBox,
  FiRefreshCw,
  FiTerminal,
  FiActivity
} from 'react-icons/fi';
import { TiMediaEject } from 'react-icons/ti';
import { DatabaseLayoutWrapper } from '../base/DatabaseLayoutWrapper';
import { useDatabaseLayout } from '@/hooks/useDatabaseLayout';
import SchemaExplorer from './components/SchemaExplorer';
import Dashboard from './dashboard/Dashboard';
import { useRightPanelStore } from '@/stores/rightPanelStore';
import {
  DatabaseLayoutProps,
  ViewMode,
  SidebarStructure,
  CollectionItem,
  QueryResult
} from '../base/types';
import styles from './PostgreSQLLayout.module.scss';
import Button from '@/components/button/Button';
import TableViewer from './components/table-viewer/TableViewer';
import QueryEditor from './components/query-editor/QueryEditor';


const PostgreSQLLayout: React.FC<DatabaseLayoutProps> = ({ connection, onDisconnect, onRefresh }) => {
  // Custom hook for shared layout functionality
  const layout = useDatabaseLayout({
    initialWidth: 300,
    onRefresh,
    onDisconnect
  });

  // PostgreSQL-specific state
  const [tables, setTables] = useState<CollectionItem[]>([]);
  const [currentSchema, setCurrentSchema] = useState('public');
  const [queryMode, setQueryMode] = useState(false);

  const rightPanelView = useRightPanelStore(state => state.view);
  const selectedTable = useRightPanelStore(state => state.selectedTable);
  const selectedSchema = useRightPanelStore(state => state.selectedSchema);
  const showTable = useRightPanelStore(state => state.showTable);
  const showDashboard = useRightPanelStore(state => state.showDashboard);
  const resetRightPanel = useRightPanelStore(state => state.reset);

  // PostgreSQL-specific data fetching

  const getCollections = useCallback(async (): Promise<CollectionItem[]> => {
    console.log('### getCollections ###', connection.id);
    try {
      const tablesData = await invoke<any[]>('get_tables', {
        connectionId: connection.id,
      });

      return tablesData.map(table => ({
        name: table.name,
        type: table.table_type === 'VIEW' ? 'view' : 'table',
        schema: table.schema || 'public',
        count: table.row_count,
        size: table.size,
        metadata: table,
      }));
    } catch (error) {
      console.error('Failed to get tables:', error);
      throw error;
    }
  }, [connection.id]);

  const executeQuery = useCallback(async (query: string): Promise<QueryResult> => {
    try {
      const result = await invoke<any>('execute_sql', {
        connectionId: connection.id,
        sql: query,
      });

      return {
        columns: result.columns || [],
        rows: result.rows || [],
        rowCount: result.rowCount || result.rows?.length || 0,
        executionTime: result.executionTime,
      };
    } catch (error) {
      console.error('Failed to execute query:', error);
      throw error;
    }
  }, [connection.id]);

  // Initial data loading
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // Reset right panel state when connection changes
        resetRightPanel();
        
        // Build database URL
        const databaseUrl = connection.url ||
          `postgresql://${connection.username}:${connection.password}@${connection.host}:${connection.port}/${connection.database}`;

        // First ensure connection is established
        await invoke('connect_database', {
          connectionId: connection.id,
          databaseUrl: databaseUrl
        });

        const tablesData = await getCollections();
        console.log('### Loaded tables ###', tablesData);
        console.log('Loaded tables:', tablesData);
        setTables(tablesData);
      } catch (error) {
        console.error('Failed to load initial data:', error);
      }
    };

    loadInitialData();
    
    // Cleanup function to disconnect when component unmounts or connection changes
    return () => {
      // Don't disconnect here as it might be called during React strict mode double mounting
      // The App component will handle disconnection when switching connections
    };
  }, [connection, getCollections, resetRightPanel]);


  // Event handlers
  const handleTableSelect = useCallback((schema: string, table: string) => {
    showTable(table, schema);
    layout.handleItemSelect(`table-${schema}-${table}`);
    setCurrentSchema(schema);
  }, [showTable, layout]);

  const handleShowDashboard = useCallback(() => {
    showDashboard();
  }, [showDashboard]);

  // Build sidebar structure with all schemas grouped
  const getSidebarStructure = (): SidebarStructure => {
    console.log('Building sidebar structure with tables:', tables);

    // Group tables by schema
    const schemaGroups: { [key: string]: CollectionItem[] } = {};

    tables.forEach(table => {
      const schema = table.schema || 'public';
      if (!schemaGroups[schema]) {
        schemaGroups[schema] = [];
      }
      schemaGroups[schema].push(table);
    });

    console.log('Schema groups:', schemaGroups);

    // Sort schemas alphabetically with 'public' first
    const sortedSchemas = Object.keys(schemaGroups).sort((a, b) => {
      if (a === 'public') return -1;
      if (b === 'public') return 1;
      return a.localeCompare(b);
    });

    return {
      type: 'tree',
      sections: [
        // All schemas as a flat list
        ...sortedSchemas.map(schema => ({
          id: `schema-${schema}`,
          title: schema,
          icon: schema === 'public' ? (
            <FiDatabase />
          ) : (
            <FiBox />
          ),
          expandable: true,
          badge: schemaGroups[schema].length,
          children: schemaGroups[schema]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(table => ({
              id: `table-${schema}-${table.name}`,
              title: table.name,
              icon: table.type === 'view' ? <FiEye /> : <FiTable />,
              onClick: () => handleTableSelect(schema, table.name),
              badge: table.count ? `${table.count}` : undefined,
            })),
        })),
        {
          id: 'divider1',
          title: '',
          icon: null,
          expandable: false,
        },
        {
          id: 'functions',
          title: 'Functions',
          icon: <FiCode />,
          expandable: true,
          children: [],
        },
        {
          id: 'monitoring',
          title: 'Monitoring',
          icon: <FiActivity />,
          onClick: () => handleShowDashboard(),
        },
      ],
    };
  };

  // Render components
  const renderToolbar = () => {
    const viewModes: ViewMode[] = ['table', 'json', 'graph'];

    return (
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <Button icon={<TiMediaEject size={20} />} onClick={() => { }} />
          <span className={styles.connectionInfo}>
            <FiDatabase />
            {connection.name}
          </span>
        </div>

        {/* <div className={styles.toolbarCenter}>
          <div className={styles.viewModeSelector}>
            {viewModes.map(mode => (
              <button
                key={mode}
                className={`${styles.viewModeButton} ${layout.viewMode === mode ? styles.active : ''}`}
                onClick={() => layout.handleViewModeChange(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
        </div> */}

        <div className={styles.toolbarRight}>
          <Button
            icon={<FiTerminal />}
            onClick={() => setQueryMode(true)}
          />
          <Button
            icon={<FiActivity />}
            onClick={handleShowDashboard}
          />
          <Button
            icon={<FiRefreshCw />}
            onClick={layout.handleRefresh}
          />
        </div>
      </div>
    );
  };

  const renderSidebar = () => {
    return (
      <SchemaExplorer
        structure={getSidebarStructure()}
        searchQuery={layout.searchQuery}
        onSearch={layout.handleSearch}
        onItemSelect={layout.handleItemSelect}
        collapsed={false}
        selectedItemId={layout.selectedItem}
      />
    );
  };

  const renderMainView = () => {
    console.log('renderMainView:', {
      loading: layout.loading,
      error: layout.error,
      queryMode,
      rightPanelView,
      selectedItem: layout.selectedItem
    });

    if (layout.loading) {
      return (
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>Loading PostgreSQL data...</span>
        </div>
      );
    }

    if (layout.error) {
      return (
        <div className={styles.error}>
          <div className={styles.errorIcon}>⚠️</div>
          <div className={styles.errorMessage}>Error loading data</div>
          <div className={styles.errorDetails}>{layout.error}</div>
        </div>
      );
    }

    if (queryMode) {
      return (
        <QueryEditor
          connectionId={connection.id}
          onClose={() => setQueryMode(false)}
        />
      );
    }

    if (rightPanelView === 'dashboard') {
      return <Dashboard connectionId={connection.id} />;
    }

    if (rightPanelView === 'table' && selectedTable) {
      console.log('Showing table:', { selectedTable, selectedSchema });

      return (
        <TableViewer
          connectionId={connection.id}
          tableName={selectedTable}
          tableSchema={selectedSchema}
          onRefresh={() => layout.handleRefresh()}
        />
      );
    }

    return (
      <div className={styles.empty}>
        <div className={styles.emptyIcon}>
          <FiDatabase />
        </div>
        <div className={styles.emptyMessage}>Select a table to view data</div>
        <div className={styles.emptyHint}>
          Or press Cmd+N to open the query editor
        </div>
      </div>
    );
  };

  const renderStatusBar = () => {
    return (
      <div className={styles.statusBar}>
        <span>Schema: {currentSchema}</span>
        <span>•</span>
        <span>{tables.length} tables</span>
        <span>•</span>
        <span>PostgreSQL</span>
      </div>
    );
  };

  // Render the layout using the wrapper
  return (
    <DatabaseLayoutWrapper
      connection={connection}
      layout={layout}
      toolbar={renderToolbar()}
      sidebar={renderSidebar()}
      mainView={renderMainView()}
      statusBar={renderStatusBar()}
    />
  );
};

export default PostgreSQLLayout;