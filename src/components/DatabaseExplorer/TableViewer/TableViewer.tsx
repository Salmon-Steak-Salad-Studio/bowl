import React, { useState, useEffect, useRef } from 'react';
import styles from './TableViewer.module.scss';
import { invoke } from '@tauri-apps/api/core';
import { useStatus } from '../../../stores/statusStore';

interface TableData {
  columns: string[];
  rows: any[][];
}

interface TableViewerProps {
  tableName: string | null;
  data: TableData | null;
  loading?: boolean;
  connectionId?: string;
  onRefresh?: () => void;
}

interface EditedCell {
  rowIndex: number;
  columnIndex: number;
  value: any;
  originalValue: any;
}

const TableViewer: React.FC<TableViewerProps> = ({ tableName, data, loading, connectionId, onRefresh }) => {
  const [editedCells, setEditedCells] = useState<Map<string, EditedCell>>(new Map());
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewQueries, setPreviewQueries] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const status = useStatus();

  useEffect(() => {
    // Clear edited cells when table changes
    setEditedCells(new Map());
    setEditingCell(null);
  }, [tableName, data]);

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);
  const handleCellClick = (rowIndex: number, columnIndex: number, currentValue: any) => {
    const primaryKeyIndex = 0; // Assuming first column is primary key
    const isEditable = columnIndex !== primaryKeyIndex; // Don't edit primary keys
    
    if (!isEditable) return;
    
    setEditingCell({ row: rowIndex, col: columnIndex });
    setEditValue(currentValue?.toString() || '');
  };

  const handleCellEdit = (rowIndex: number, columnIndex: number, newValue: string) => {
    const originalValue = data?.rows[rowIndex][columnIndex];
    const cellKey = `${rowIndex}-${columnIndex}`;
    
    // Parse value based on original type
    let parsedValue: any = newValue;
    if (typeof originalValue === 'number') {
      parsedValue = parseFloat(newValue) || 0;
    } else if (typeof originalValue === 'boolean') {
      parsedValue = newValue.toLowerCase() === 'true';
    }
    
    if (parsedValue !== originalValue) {
      const newEditedCells = new Map(editedCells);
      newEditedCells.set(cellKey, {
        rowIndex,
        columnIndex,
        value: parsedValue,
        originalValue
      });
      setEditedCells(newEditedCells);
    } else {
      // If value is same as original, remove from edited cells
      const newEditedCells = new Map(editedCells);
      newEditedCells.delete(cellKey);
      setEditedCells(newEditedCells);
    }
    
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, columnIndex: number) => {
    if (e.key === 'Enter') {
      handleCellEdit(rowIndex, columnIndex, editValue);
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  const generatePreviewQueries = (): string[] => {
    const queries: string[] = [];
    const pkColumn = data?.columns[0] || 'id'; // Assuming first column is primary key
    
    // Generate the same queries that will be sent to backend
    // These use parameterized placeholders that will be bound in Rust
    editedCells.forEach((cell) => {
      const columnName = data!.columns[cell.columnIndex];
      const primaryKeyValue = data!.rows[cell.rowIndex][0];
      
      // Show the parameterized query format
      const query = `UPDATE ${tableName} SET ${columnName} = $1 WHERE ${pkColumn} = $2`;
      
      // Format the actual values that will be bound
      let valueDisplay: string;
      if (cell.value === null) {
        valueDisplay = 'NULL';
      } else if (typeof cell.value === 'string') {
        valueDisplay = `'${cell.value.replace(/'/g, "''")}'`;
      } else if (typeof cell.value === 'boolean') {
        valueDisplay = cell.value ? 'TRUE' : 'FALSE';
      } else {
        valueDisplay = cell.value.toString();
      }
      
      let pkDisplay: string;
      if (typeof primaryKeyValue === 'string') {
        pkDisplay = `'${primaryKeyValue.replace(/'/g, "''")}'`;
      } else {
        pkDisplay = primaryKeyValue.toString();
      }
      
      // Show the full query with values that will be executed
      const fullQuery = `UPDATE ${tableName} SET ${columnName} = ${valueDisplay} WHERE ${pkColumn} = ${pkDisplay};`;
      queries.push(fullQuery);
    });
    
    return queries;
  };

  const handlePreview = () => {
    if (editedCells.size === 0) return;
    
    const queries = generatePreviewQueries();
    setPreviewQueries(queries);
    setShowPreview(true);
  };

  const handleApplyChanges = async () => {
    if (!connectionId || !tableName || editedCells.size === 0) return;
    
    try {
      status.setInfo('Applying changes...');
      
      // Convert edited cells to update statements
      const updates: Array<{
        row: number;
        column: string;
        value: any;
        primary_key: any;
      }> = [];
      
      editedCells.forEach((cell) => {
        updates.push({
          row: cell.rowIndex,
          column: data!.columns[cell.columnIndex],
          value: cell.value,
          primary_key: data!.rows[cell.rowIndex][0] // Assuming first column is primary key
        });
      });
      
      // Call Rust command to update the database
      await invoke('update_table_data', {
        connectionId,
        tableName,
        updates
      });
      
      status.setSuccess(`Applied ${editedCells.size} changes`);
      
      // Clear edited cells and refresh data
      setEditedCells(new Map());
      setShowPreview(false);
      setPreviewQueries([]);
      if (onRefresh) {
        onRefresh();
      }
    } catch (error) {
      status.setError(`Failed to apply changes: ${error}`);
    }
  };

  const getCellValue = (rowIndex: number, columnIndex: number) => {
    const cellKey = `${rowIndex}-${columnIndex}`;
    const editedCell = editedCells.get(cellKey);
    return editedCell ? editedCell.value : data?.rows[rowIndex][columnIndex];
  };

  const isCellEdited = (rowIndex: number, columnIndex: number) => {
    const cellKey = `${rowIndex}-${columnIndex}`;
    return editedCells.has(cellKey);
  };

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

  if (loading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner}></div>
        <p>Loading table data...</p>
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className={styles.emptyState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="1.5" />
          <path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M11 8v6M8 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <h3>No data found</h3>
        <p>This table doesn't contain any rows</p>
      </div>
    );
  }

  return (
    <div className={styles.tableViewer}>
      <div className={styles.header}>
        <h2>{tableName}</h2>
        {editedCells.size > 0 && (
          <div className={styles.actions}>
            <button className={styles.actionBtn} onClick={handlePreview}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Preview
            </button>
            <button className={styles.actionBtn} onClick={handleApplyChanges}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Apply {editedCells.size} change{editedCells.size > 1 ? 's' : ''}
            </button>
            <button className={styles.actionBtn} onClick={() => { setEditedCells(new Map()); setShowPreview(false); }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Discard
            </button>
          </div>
        )}
      </div>

      {showPreview && previewQueries.length > 0 && (
        <div className={styles.previewContainer}>
          <div className={styles.previewHeader}>
            <h3>SQL Preview - Queries to be executed</h3>
            <button className={styles.closeBtn} onClick={() => setShowPreview(false)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className={styles.previewContent}>
            <div className={styles.previewInfo}>
              These are the exact queries that will be executed when you click Apply:
            </div>
            {previewQueries.map((query, index) => (
              <pre key={index} className={styles.sqlQuery}>{query}</pre>
            ))}
          </div>
        </div>
      )}

      <div className={styles.tableContainer}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              {data.columns.map((column, index) => {
                // Check first row to determine column type
                const firstRow = data.rows[0];
                const cellValue = firstRow?.[index];
                const isNumber = typeof cellValue === 'number';
                const isBoolean = typeof cellValue === 'boolean';

                return (
                  <th
                    key={index}
                    className={isNumber ? styles.numberColumn : isBoolean ? styles.booleanColumn : ''}
                  >
                    <div className={styles.columnHeader}>
                      <span>{column}</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                        <path d="M7 10l5-5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        <path d="M7 14l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => {
                  const cellValue = getCellValue(rowIndex, cellIndex);
                  const isNumber = typeof cellValue === 'number';
                  const isBoolean = typeof cellValue === 'boolean';
                  const isEditing = editingCell?.row === rowIndex && editingCell?.col === cellIndex;
                  const isEdited = isCellEdited(rowIndex, cellIndex);
                  const isPrimaryKey = cellIndex === 0; // Assuming first column is primary key

                  return (
                    <td
                      key={cellIndex}
                      className={`
                        ${isNumber ? styles.numberCell : isBoolean ? styles.booleanCell : ''}
                        ${isEdited ? styles.editedCell : ''}
                        ${!isPrimaryKey ? styles.editableCell : ''}
                      `}
                      onClick={() => !isEditing && handleCellClick(rowIndex, cellIndex, cellValue)}
                    >
                      {isEditing ? (
                        <input
                          ref={inputRef}
                          type="text"
                          className={styles.cellInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={() => handleCellEdit(rowIndex, cellIndex, editValue)}
                          onKeyDown={(e) => handleKeyDown(e, rowIndex, cellIndex)}
                        />
                      ) : (
                        <div className={styles.cellContent}>
                          {cellValue === null ? (
                            <span className={styles.nullValue}>NULL</span>
                          ) : isBoolean ? (
                            <span className={styles.booleanValue}>{cellValue.toString()}</span>
                          ) : isNumber ? (
                            <span className={styles.numberValue}>{cellValue.toLocaleString()}</span>
                          ) : (
                            <span>{cellValue}</span>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.footer}>
        <span>Showing {data.rows.length} rows</span>
        <div className={styles.pagination}>
          <button disabled>Previous</button>
          <span>Page 1 of 1</span>
          <button disabled>Next</button>
        </div>
      </div>
    </div>
  );
};

export default TableViewer;