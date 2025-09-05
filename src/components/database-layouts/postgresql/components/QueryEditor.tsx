import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { FiPlay, FiX, FiSave } from 'react-icons/fi';
import styles from './QueryEditor.module.scss';

interface QueryEditorProps {
  connectionId: string;
  onClose: () => void;
}

const QueryEditor: React.FC<QueryEditorProps> = ({ connectionId, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);

  const executeQuery = async () => {
    if (!query.trim()) return;
    
    setExecuting(true);
    setError(null);
    
    try {
      const result = await invoke('execute_sql', {
        connectionId,
        sql: query,
      });
      setResults(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResults(null);
    } finally {
      setExecuting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      executeQuery();
    }
  };

  return (
    <div className={styles.queryEditor}>
      <div className={styles.header}>
        <h3>SQL Query Editor</h3>
        <div className={styles.actions}>
          <button
            className={styles.actionButton}
            onClick={executeQuery}
            disabled={executing || !query.trim()}
            title="Execute Query (Cmd+Enter)"
          >
            <FiPlay />
            Execute
          </button>
          <button
            className={styles.actionButton}
            onClick={onClose}
            title="Close"
          >
            <FiX />
          </button>
        </div>
      </div>
      
      <div className={styles.editorContainer}>
        <textarea
          className={styles.editor}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter your SQL query here..."
          spellCheck={false}
        />
      </div>
      
      <div className={styles.resultsContainer}>
        {executing && (
          <div className={styles.loading}>Executing query...</div>
        )}
        
        {error && (
          <div className={styles.error}>
            <strong>Error:</strong> {error}
          </div>
        )}
        
        {results && !error && (
          <div className={styles.results}>
            {results.rows && results.rows.length > 0 ? (
              <table className={styles.resultsTable}>
                <thead>
                  <tr>
                    {results.columns?.map((col: string) => (
                      <th key={col}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.rows.map((row: any[], idx: number) => (
                    <tr key={idx}>
                      {row.map((cell, cellIdx) => (
                        <td key={cellIdx}>
                          {cell === null ? 'NULL' : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className={styles.noResults}>
                Query executed successfully. {results.affectedRows} rows affected.
              </div>
            )}
            
            {results.executionTime && (
              <div className={styles.executionTime}>
                Execution time: {results.executionTime}ms
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default QueryEditor;