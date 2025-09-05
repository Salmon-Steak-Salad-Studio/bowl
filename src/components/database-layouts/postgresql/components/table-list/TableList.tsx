import React, { useState, useEffect } from 'react';
import styles from './TableList.module.scss';
import { Tabs, Tab } from '../../../../common/Tabs';
import { useRightPanelStore } from '../../../../../stores/rightPanelStore';

interface Table {
  name: string;
  rowCount?: number;
  row_count?: number;
  schema?: string;
}

interface TableListProps {
  tables: Table[];
  selectedTable: string | null;
  onTableSelect: (tableName: string, schema?: string) => void;
  connectionId: string;
}

interface SchemaGroup {
  schema: string;
  tables: Table[];
  isExpanded: boolean;
}

const TableList: React.FC<TableListProps> = ({ tables, selectedTable, onTableSelect }) => {
  const { showDashboard, showTable } = useRightPanelStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [schemaGroups, setSchemaGroups] = useState<SchemaGroup[]>([]);
  const [systemSchemaGroups, setSystemSchemaGroups] = useState<SchemaGroup[]>([]);
  const [activeTab, setActiveTab] = useState<string>('tables');

  useEffect(() => {
    // System schemas for PostgreSQL
    const systemSchemas = ['pg_catalog', 'information_schema', 'pg_toast', 'pg_temp_1', 'pg_toast_temp_1'];

    // Group tables by schema
    const regularGroups: { [key: string]: Table[] } = {};
    const systemGroups: { [key: string]: Table[] } = {};

    tables.forEach(table => {
      const schema = table.schema || 'public';

      // Separate system schemas from regular schemas
      if (systemSchemas.includes(schema)) {
        if (!systemGroups[schema]) {
          systemGroups[schema] = [];
        }
        systemGroups[schema].push(table);
      } else {
        if (!regularGroups[schema]) {
          regularGroups[schema] = [];
        }
        regularGroups[schema].push(table);
      }
    });

    // Sort regular schemas with 'public' first
    const sortedRegularSchemas = Object.entries(regularGroups).sort((a, b) => {
      if (a[0] === 'public') return -1;
      if (b[0] === 'public') return 1;
      return a[0].localeCompare(b[0]);
    });

    const groupedRegularSchemas = sortedRegularSchemas.map(([schema, tables]) => ({
      schema,
      tables,
      isExpanded: schema === 'public' // Only public schema expanded by default
    }));

    // Sort system schemas
    const sortedSystemSchemas = Object.entries(systemGroups).sort((a, b) => {
      // pg_catalog and information_schema first
      if (a[0] === 'pg_catalog') return -1;
      if (b[0] === 'pg_catalog') return 1;
      if (a[0] === 'information_schema') return -1;
      if (b[0] === 'information_schema') return 1;
      return a[0].localeCompare(b[0]);
    });

    const groupedSystemSchemas = sortedSystemSchemas.map(([schema, tables]) => ({
      schema,
      tables,
      isExpanded: false // System schemas collapsed by default
    }));

    setSchemaGroups(groupedRegularSchemas);
    setSystemSchemaGroups(groupedSystemSchemas);
  }, [tables]);

  const toggleSchema = (schemaName: string, isSystem: boolean = false) => {
    if (isSystem) {
      setSystemSchemaGroups(prev =>
        prev.map(group =>
          group.schema === schemaName
            ? { ...group, isExpanded: !group.isExpanded }
            : group
        )
      );
    } else {
      setSchemaGroups(prev =>
        prev.map(group =>
          group.schema === schemaName
            ? { ...group, isExpanded: !group.isExpanded }
            : group
        )
      );
    }
  };

  const currentGroups = activeTab === 'tables' ? schemaGroups : systemSchemaGroups;

  const filteredSchemaGroups = currentGroups.map(group => ({
    ...group,
    tables: group.tables.filter(table =>
      table.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(group => searchQuery === '' || group.tables.length > 0);

  // const totalTableCount = filteredSchemaGroups.reduce((acc, g) => acc + g.tables.length, 0);

  const tabs: Tab[] = [
    {
      id: 'tables',
      label: 'Tables',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      id: 'system',
      label: 'System',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <path d="M12 8v4m0 4h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
      disabled: systemSchemaGroups.length === 0,
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
  ];

  return (
    <div className={styles.tableList}>
      <div className={styles.tabContainer}>
        <Tabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={(tabId) => {
            if (tabId === 'dashboard') {
              showDashboard();
            } else {
              setActiveTab(tabId);
            }
          }}
        />
      </div>

      <div className={styles.tables}>
        {filteredSchemaGroups.length === 0 ? (
          <div className={styles.emptyState}>
            <p>No tables found</p>
          </div>
        ) : (
          filteredSchemaGroups.map((group) => (
            <div key={group.schema} className={styles.schemaGroup}>
              <div
                className={styles.schemaHeader}
                onClick={() => toggleSchema(group.schema, activeTab === 'system')}
              >
                <div className={styles.expandIcon}>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    style={{ transform: group.isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
                  >
                    <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className={styles.schemaIcon}>
                  {group.schema === 'public' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                      <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <path d="M3 7H21L19 2H5L3 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      <path d="M3 12H21" stroke="currentColor" strokeWidth="2" />
                      <path d="M8 12V22" stroke="currentColor" strokeWidth="2" />
                      <path d="M16 12V22" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  )}
                </div>
                <span className={styles.schemaName}>{group.schema}</span>
                <span className={styles.schemaCount}>{group.tables.length}</span>
              </div>
              {group.isExpanded && (
                <div className={styles.schemaTables}>
                  {group.tables.map((table) => (
                    <div
                      key={`${group.schema}.${table.name}`}
                      className={`${styles.tableItem} ${styles.nestedTable} ${selectedTable === table.name ? styles.selected : ''
                        }`}
                      onClick={() => {
                        onTableSelect(table.name, group.schema === 'public' ? undefined : group.schema);
                        showTable(table.name, group.schema === 'public' ? undefined : group.schema);
                      }}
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
                        {group.schema !== 'public' && (
                          <span className={styles.schemaLabel}>{group.schema}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className={styles.searchBox}>
        <input
          type="text"
          placeholder="Search tables"
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

    </div>
  );
};

export default TableList;