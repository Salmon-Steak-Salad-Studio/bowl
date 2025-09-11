import React, { useState } from 'react';
import styles from './TableViewer.module.scss';
import StructureView from './structure-view/StructureView';
import ContentView from './content-view/ContentView';
import Tabs, { Tab } from '@/components/common/tabs/Tabs';

interface TableData {
  columns: string[];
  rows: any[][];
}

interface TableViewerProps {
  tableName: string | null;
  tableSchema?: string;
  data?: TableData | null;
  loading?: boolean;
  connectionId?: string;
  onRefresh?: () => void;
}

const TableViewer: React.FC<TableViewerProps> = ({ tableName, tableSchema, data, loading, connectionId, onRefresh }) => {
  const [activeTab, setActiveTab] = useState<string>('content');

  const tabs: Tab[] = [
    {
      id: 'content',
      label: 'Content',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5" />
          <line x1="15" y1="9" x2="15" y2="21" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      id: 'structure',
      label: 'Structure',
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M12 3v18M3 12h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
      disabled: !tableName || !connectionId,
    },
  ];

  if (!tableName) {
    return (
      <div className={styles.emptyState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5" />
          <line x1="15" y1="9" x2="15" y2="21" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <h3>Select a table</h3>
        <p>Choose a table from the list to view its contents</p>
      </div>
    );
  }

  return (
    <div className={styles.tableViewer}>
      <Tabs
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        className={styles.tabs}
      />

      <div className={styles.tabContent}>
        {activeTab === 'content' && (
          <ContentView
            tableName={tableName}
            tableSchema={tableSchema}
            data={data}
            loading={loading}
            connectionId={connectionId}
            onRefresh={onRefresh}
          />
        )}
        {activeTab === 'structure' && connectionId && (
          <StructureView
            tableName={tableName}
            tableSchema={tableSchema}
            connectionId={connectionId}
          />
        )}
      </div>
    </div>
  );
};

export default TableViewer;