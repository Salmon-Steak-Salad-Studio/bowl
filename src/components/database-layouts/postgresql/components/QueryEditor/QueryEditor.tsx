import React, { useState, useRef, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { 
  FiPlay, 
  FiX, 
  FiClock,
  FiDownload,
  FiCopy,
  FiMaximize2,
  FiMinimize2,
  FiCode
} from 'react-icons/fi';
import styles from './QueryEditor.module.scss';

interface QueryEditorProps {
  connectionId: string;
  onClose: () => void;
  initialQuery?: string;
}

interface QueryResult {
  columns: string[];
  rows: any[][];
  rowCount?: number;
  executionTime?: number;
  affectedRows?: number;
}

interface QueryTab {
  id: string;
  name: string;
  query: string;
  results: QueryResult | null;
  error: string | null;
  executing: boolean;
  executionTime?: number;
}

interface QueryHistoryItem {
  query: string;
  timestamp: Date;
  executionTime?: number;
  success: boolean;
}

const QueryEditor: React.FC<QueryEditorProps> = ({ connectionId, onClose, initialQuery = '' }) => {
  const [tabs, setTabs] = useState<QueryTab[]>([
    {
      id: '1',
      name: 'Query 1',
      query: initialQuery || '',
      results: null,
      error: null,
      executing: false
    }
  ]);
  const [activeTabId, setActiveTabId] = useState('1');
  const [history, setHistory] = useState<QueryHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeTab = tabs.find(tab => tab.id === activeTabId)!;

  // Load query history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('queryHistory');
    if (savedHistory) {
      const parsedHistory = JSON.parse(savedHistory).map((item: any) => ({
        ...item,
        timestamp: new Date(item.timestamp)
      }));
      setHistory(parsedHistory);
    }
  }, []);

  // Save query history to localStorage
  const saveHistory = (newHistory: QueryHistoryItem[]) => {
    const limitedHistory = newHistory.slice(0, 50); // Keep only last 50 queries
    localStorage.setItem('queryHistory', JSON.stringify(limitedHistory));
    setHistory(limitedHistory);
  };

  const executeQuery = async (tabId: string = activeTabId) => {
    const tab = tabs.find(t => t.id === tabId);
    if (!tab || !tab.query.trim()) return;
    
    // Use selected text if available, otherwise use full query
    const queryToExecute = selectedText || tab.query;
    
    setTabs(prevTabs => prevTabs.map(t => 
      t.id === tabId ? { ...t, executing: true, error: null } : t
    ));
    
    const startTime = Date.now();
    
    try {
      const result = await invoke<QueryResult>('execute_sql', {
        connectionId,
        sql: queryToExecute,
      });
      
      const executionTime = Date.now() - startTime;
      
      setTabs(prevTabs => prevTabs.map(t => 
        t.id === tabId ? { 
          ...t, 
          results: result, 
          executing: false,
          executionTime 
        } : t
      ));
      
      // Add to history
      const historyItem: QueryHistoryItem = {
        query: queryToExecute,
        timestamp: new Date(),
        executionTime,
        success: true
      };
      saveHistory([historyItem, ...history]);
      
    } catch (err) {
      const executionTime = Date.now() - startTime;
      const errorMessage = err instanceof Error ? err.message : String(err);
      
      setTabs(prevTabs => prevTabs.map(t => 
        t.id === tabId ? { 
          ...t, 
          error: errorMessage, 
          results: null, 
          executing: false,
          executionTime 
        } : t
      ));
      
      // Add to history even if failed
      const historyItem: QueryHistoryItem = {
        query: queryToExecute,
        timestamp: new Date(),
        executionTime,
        success: false
      };
      saveHistory([historyItem, ...history]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Cmd/Ctrl + Enter to execute
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      executeQuery();
    }
    // Cmd/Ctrl + S to format (placeholder)
    if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      formatQuery();
    }
  };

  const updateTabQuery = (tabId: string, query: string) => {
    setTabs(prevTabs => prevTabs.map(t => 
      t.id === tabId ? { ...t, query } : t
    ));
  };

  const addNewTab = () => {
    const newTab: QueryTab = {
      id: Date.now().toString(),
      name: `Query ${tabs.length + 1}`,
      query: '',
      results: null,
      error: null,
      executing: false
    };
    setTabs([...tabs, newTab]);
    setActiveTabId(newTab.id);
  };

  const closeTab = (tabId: string) => {
    if (tabs.length === 1) return;
    
    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);
    
    if (activeTabId === tabId) {
      setActiveTabId(newTabs[0].id);
    }
  };

  const formatQuery = () => {
    // Simple SQL formatting (can be enhanced with a proper SQL formatter)
    const formatted = activeTab.query
      .replace(/\s+/g, ' ')
      .replace(/,/g, ',\n  ')
      .replace(/\sFROM\s/gi, '\nFROM ')
      .replace(/\sWHERE\s/gi, '\nWHERE ')
      .replace(/\sJOIN\s/gi, '\nJOIN ')
      .replace(/\sGROUP BY\s/gi, '\nGROUP BY ')
      .replace(/\sORDER BY\s/gi, '\nORDER BY ')
      .replace(/\sLIMIT\s/gi, '\nLIMIT ');
    
    updateTabQuery(activeTabId, formatted);
  };

  const copyResults = () => {
    if (!activeTab.results || !activeTab.results.rows) return;
    
    const csv = [
      activeTab.results.columns.join(','),
      ...activeTab.results.rows.map(row => row.map(cell => 
        cell === null ? 'NULL' : String(cell)
      ).join(','))
    ].join('\n');
    
    navigator.clipboard.writeText(csv);
  };

  const exportResults = () => {
    if (!activeTab.results || !activeTab.results.rows) return;
    
    const csv = [
      activeTab.results.columns.join(','),
      ...activeTab.results.rows.map(row => row.map(cell => 
        cell === null ? 'NULL' : `"${String(cell).replace(/"/g, '""')}"`
      ).join(','))
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `query_results_${new Date().toISOString()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadFromHistory = (item: QueryHistoryItem) => {
    updateTabQuery(activeTabId, item.query);
    setShowHistory(false);
  };

  const handleTextSelection = () => {
    if (textareaRef.current) {
      const start = textareaRef.current.selectionStart;
      const end = textareaRef.current.selectionEnd;
      if (start !== end) {
        setSelectedText(activeTab.query.substring(start, end));
      } else {
        setSelectedText('');
      }
    }
  };

  return (
    <div className={`${styles.queryEditor} ${isFullscreen ? styles.fullscreen : ''}`}>
      <div className={styles.header}>
        <div className={styles.tabs}>
          {tabs.map(tab => (
            <div
              key={tab.id}
              className={`${styles.tab} ${tab.id === activeTabId ? styles.active : ''}`}
              onClick={() => setActiveTabId(tab.id)}
            >
              <span>{tab.name}</span>
              {tabs.length > 1 && (
                <button
                  className={styles.closeTab}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                >
                  <FiX />
                </button>
              )}
            </div>
          ))}
          <button className={styles.addTab} onClick={addNewTab}>+</button>
        </div>
        
        <div className={styles.actions}>
          <button
            className={styles.actionButton}
            onClick={() => executeQuery()}
            disabled={activeTab.executing || !activeTab.query.trim()}
            title="Execute Query (Cmd+Enter)"
          >
            <FiPlay />
            {selectedText ? 'Execute Selection' : 'Execute'}
          </button>
          
          <button
            className={styles.actionButton}
            onClick={formatQuery}
            title="Format SQL (Cmd+S)"
          >
            <FiCode />
            Format
          </button>
          
          <button
            className={styles.actionButton}
            onClick={() => setShowHistory(!showHistory)}
            title="Query History"
          >
            <FiClock />
            History
          </button>
          
          <button
            className={styles.actionButton}
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <FiMinimize2 /> : <FiMaximize2 />}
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
      
      <div className={styles.content}>
        <div className={styles.editorPane}>
          <div className={styles.editorHeader}>
            <span>SQL Editor</span>
            {activeTab.executionTime && (
              <span className={styles.executionTime}>
                Last execution: {activeTab.executionTime}ms
              </span>
            )}
          </div>
          
          <div className={styles.editorContainer}>
            <textarea
              ref={textareaRef}
              className={styles.editor}
              value={activeTab.query}
              onChange={(e) => updateTabQuery(activeTabId, e.target.value)}
              onKeyDown={handleKeyDown}
              onSelect={handleTextSelection}
              placeholder="Enter your SQL query here..."
              spellCheck={false}
              autoFocus
            />
            
            {showHistory && (
              <div className={styles.historyPanel}>
                <div className={styles.historyHeader}>
                  <h4>Query History</h4>
                  <button onClick={() => setShowHistory(false)}>
                    <FiX />
                  </button>
                </div>
                <div className={styles.historyList}>
                  {history.map((item, idx) => (
                    <div
                      key={idx}
                      className={styles.historyItem}
                      onClick={() => loadFromHistory(item)}
                    >
                      <pre className={styles.historyQuery}>
                        {item.query.substring(0, 100)}
                        {item.query.length > 100 && '...'}
                      </pre>
                      <div className={styles.historyMeta}>
                        <span className={item.success ? styles.success : styles.error}>
                          {item.success ? '✓' : '✗'}
                        </span>
                        <span>{new Date(item.timestamp).toLocaleString()}</span>
                        {item.executionTime && (
                          <span>{item.executionTime}ms</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className={styles.resultsPane}>
          <div className={styles.resultsHeader}>
            <span>Results</span>
            {activeTab.results && activeTab.results.rows && (
              <div className={styles.resultActions}>
                <button onClick={copyResults} title="Copy as CSV">
                  <FiCopy />
                </button>
                <button onClick={exportResults} title="Export as CSV">
                  <FiDownload />
                </button>
              </div>
            )}
          </div>
          
          <div className={styles.resultsContainer}>
            {activeTab.executing && (
              <div className={styles.loading}>
                <div className={styles.spinner} />
                Executing query...
              </div>
            )}
            
            {activeTab.error && (
              <div className={styles.error}>
                <strong>Error:</strong>
                <pre>{activeTab.error}</pre>
              </div>
            )}
            
            {activeTab.results && !activeTab.error && (
              <div className={styles.results}>
                {activeTab.results.rows && activeTab.results.rows.length > 0 ? (
                  <>
                    <div className={styles.tableWrapper}>
                      <table className={styles.resultsTable}>
                        <thead>
                          <tr>
                            <th className={styles.rowNumber}>#</th>
                            {activeTab.results.columns?.map((col: string) => (
                              <th key={col}>{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {activeTab.results.rows.map((row: any[], idx: number) => (
                            <tr key={idx}>
                              <td className={styles.rowNumber}>{idx + 1}</td>
                              {row.map((cell, cellIdx) => (
                                <td key={cellIdx}>
                                  {cell === null ? (
                                    <span className={styles.null}>NULL</span>
                                  ) : typeof cell === 'boolean' ? (
                                    <span className={styles.boolean}>{String(cell)}</span>
                                  ) : typeof cell === 'number' ? (
                                    <span className={styles.number}>{cell}</span>
                                  ) : (
                                    String(cell)
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className={styles.resultStats}>
                      <span>{activeTab.results.rows.length} rows returned</span>
                      {activeTab.executionTime && (
                        <span>Execution time: {activeTab.executionTime}ms</span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className={styles.noResults}>
                    Query executed successfully. 
                    {activeTab.results.affectedRows !== undefined && (
                      <span> {activeTab.results.affectedRows} rows affected.</span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QueryEditor;