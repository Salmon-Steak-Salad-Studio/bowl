import React, { useState } from 'react';
import TableList from './TableList/TableList';
import TableViewer from './TableViewer/TableViewer';
import styles from './DatabaseExplorer.module.scss';

// Mock data - replace with actual database queries
const mockTables = [
  { name: 'users', rowCount: 1543 },
  { name: 'posts', rowCount: 8921 },
  { name: 'comments', rowCount: 23456 },
  { name: 'categories', rowCount: 12 },
  { name: 'tags', rowCount: 89 },
  { name: 'user_sessions', rowCount: 3421 },
  { name: 'audit_logs', rowCount: 45678 },
  { name: 'settings', rowCount: 234 },
  { name: 'notifications', rowCount: 5678 },
  { name: 'messages', rowCount: 9012 },
];

const mockTableData = {
  users: {
    columns: ['id', 'username', 'email', 'created_at', 'last_login', 'is_active'],
    rows: [
      [1, 'john_doe', 'john@example.com', '2024-01-15 10:30:00', '2024-12-20 15:45:00', true],
      [2, 'jane_smith', 'jane@example.com', '2024-01-20 14:20:00', '2024-12-19 09:30:00', true],
      [3, 'bob_wilson', 'bob@example.com', '2024-02-01 09:15:00', '2024-12-18 16:20:00', false],
      [4, 'alice_jones', 'alice@example.com', '2024-02-10 11:45:00', '2024-12-20 10:15:00', true],
      [5, 'charlie_brown', 'charlie@example.com', '2024-03-05 16:30:00', null, false],
      [6, 'diana_prince', 'diana@example.com', '2024-03-15 13:20:00', '2024-12-20 14:30:00', true],
      [7, 'edward_norton', 'edward@example.com', '2024-04-01 10:10:00', '2024-12-15 11:45:00', true],
      [8, 'fiona_green', 'fiona@example.com', '2024-04-20 15:55:00', '2024-12-19 13:20:00', true],
    ],
  },
  posts: {
    columns: ['id', 'title', 'author_id', 'status', 'views', 'created_at'],
    rows: [
      [1, 'Getting Started with React', 1, 'published', 1234, '2024-11-01 10:00:00'],
      [2, 'Advanced TypeScript Patterns', 2, 'published', 892, '2024-11-05 14:30:00'],
      [3, 'Database Optimization Tips', 1, 'draft', 0, '2024-11-10 09:15:00'],
      [4, 'Building Scalable APIs', 4, 'published', 567, '2024-11-15 16:45:00'],
      [5, 'CSS Grid Layout Guide', 6, 'published', 2341, '2024-11-20 11:20:00'],
      [6, 'State Management in 2024', 2, 'review', 45, '2024-11-25 13:30:00'],
    ],
  },
  comments: {
    columns: ['id', 'post_id', 'user_id', 'content', 'likes', 'created_at'],
    rows: [
      [1, 1, 3, 'Great article! Very helpful.', 12, '2024-11-01 11:30:00'],
      [2, 1, 5, 'Thanks for sharing this.', 8, '2024-11-01 15:45:00'],
      [3, 2, 1, 'Excellent TypeScript tips!', 15, '2024-11-06 10:20:00'],
      [4, 4, 7, 'Could you elaborate on caching?', 3, '2024-11-16 09:10:00'],
      [5, 5, 2, 'CSS Grid is amazing!', 20, '2024-11-21 14:00:00'],
    ],
  },
};

interface DatabaseExplorerProps {
  connectionName: string;
  databaseType: string;
}

const DatabaseExplorer: React.FC<DatabaseExplorerProps> = ({ connectionName, databaseType }) => {
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTableSelect = (tableName: string) => {
    setLoading(true);
    setSelectedTable(tableName);

    // Simulate loading
    setTimeout(() => {
      setLoading(false);
    }, 500);
  };

  const getTableData = () => {
    if (!selectedTable) return null;
    return mockTableData[selectedTable as keyof typeof mockTableData] || {
      columns: ['id', 'name', 'value'],
      rows: [[1, 'Sample', 'Data']],
    };
  };

  return (
    <div className={styles.explorerContainer}>
      {/* <div className={styles.connectionHeader}>
        <div className={styles.connectionInfo}>
          <div className={styles.statusIndicator} />
          <div>
            <h1>{connectionName}</h1>
            <p>{databaseType} • Connected</p>
          </div>
        </div>
        <button className={styles.disconnectBtn}>Disconnect</button>
      </div> */}

      <div className={styles.splitView}>
        <div className={styles.sidebar}>
          <TableList
            tables={mockTables}
            selectedTable={selectedTable}
            onTableSelect={handleTableSelect}
          />
        </div>
        <div className={styles.content}>
          <TableViewer
            tableName={selectedTable}
            data={getTableData()}
            loading={loading}
          />
        </div>
      </div>
    </div>
  );
};

export default DatabaseExplorer;