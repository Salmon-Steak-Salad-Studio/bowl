import React, { useState, useEffect, useRef } from 'react';
import styles from './ContentView.module.scss';
import { invoke } from '@tauri-apps/api/core';
import { useStatus } from '../../../../../../stores/statusStore';
interface TableData {
  columns: string[];
  rows: any[][];
}

interface ContentViewProps {
  tableName: string;
  data?: TableData | null;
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

interface NewRow {
  tempId: string;
  values: any[];
}

const ContentView: React.FC<ContentViewProps> = ({ tableName, data, loading, connectionId, onRefresh }) => {
  const [editedCells, setEditedCells] = useState<Map<string, EditedCell>>(new Map());
  const [newRows, setNewRows] = useState<NewRow[]>([]);
  const [editingCell, setEditingCell] = useState<{ row: number; col: number; isNew?: boolean } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewQueries, setPreviewQueries] = useState<string[]>([]);
  const [tableData, setTableData] = useState<TableData | null>(data || null);
  const [isLoading, setIsLoading] = useState(loading || false);
  const inputRef = useRef<HTMLInputElement>(null);
  const status = useStatus();

  const DISPLAY_ROWS = 50;

  // Fetch table data if not provided
  useEffect(() => {
    const fetchTableData = async () => {
      if (!data && connectionId && tableName) {
        setIsLoading(true);
        try {
          const result = await invoke<any>('get_table_data', {
            connectionId: connectionId,
            tableName: tableName,
            limit: DISPLAY_ROWS
          });
          
          setTableData({
            columns: result.columns || [],
            rows: result.rows || []
          });
        } catch (error) {
          console.error('Failed to fetch table data:', error);
          status.setError(`Failed to load table data: ${error}`);
        } finally {
          setIsLoading(false);
        }
      } else if (data) {
        setTableData(data);
      }
    };
    
    fetchTableData();
  }, [connectionId, tableName, data]);

  useEffect(() => {
    // Clear edited cells and new rows when table changes
    setEditedCells(new Map());
    setNewRows([]);
    setEditingCell(null);
  }, [tableName, tableData]);

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingCell]);

  const handleCellDoubleClick = (rowIndex: number, columnIndex: number, currentValue: any, isNewRow: boolean = false) => {
    if (isNewRow) {
      // For new rows, all columns are editable
      setEditingCell({ row: rowIndex, col: columnIndex, isNew: true });
      setEditValue(currentValue?.toString() || '');
    } else {
      const primaryKeyIndex = 0; // Assuming first column is primary key
      const isEditable = columnIndex !== primaryKeyIndex; // Don't edit primary keys

      if (!isEditable) return;

      setEditingCell({ row: rowIndex, col: columnIndex, isNew: false });
      setEditValue(currentValue?.toString() || '');
    }
  };

  const handleCellEdit = (rowIndex: number, columnIndex: number, newValue: string, isNewRow: boolean = false) => {
    // Get the initial value that was there when editing started
    const initialValue = editingCell ? editValue : '';

    if (isNewRow) {
      // Handle editing for new rows
      const actualRowIndex = rowIndex - (tableData?.rows.length || 0);

      // Parse value based on expected type (infer from existing data if available)
      let parsedValue: any = newValue;
      if (tableData && tableData.rows.length > 0 && tableData.rows[0][columnIndex] !== undefined) {
        const sampleValue = tableData.rows[0][columnIndex];
        if (typeof sampleValue === 'number') {
          parsedValue = newValue === '' ? null : (parseFloat(newValue) || 0);
        } else if (typeof sampleValue === 'boolean') {
          parsedValue = newValue.toLowerCase() === 'true';
        }
      }

      // Only update if value actually changed and is not empty
      if (newValue !== '' && newValue !== initialValue) {
        const newRowsCopy = [...newRows];

        // Find or create the new row
        let newRow = newRowsCopy[actualRowIndex];
        if (!newRow) {
          newRow = {
            tempId: `new-${Date.now()}-${actualRowIndex}`,
            values: new Array(tableData?.columns.length || 0).fill(null)
          };
          newRowsCopy[actualRowIndex] = newRow;
        }

        newRow.values[columnIndex] = parsedValue === '' ? null : parsedValue;
        setNewRows(newRowsCopy);
      } else if (newValue === '') {
        // If clearing the value, check if we should remove the row entirely
        const actualRowIndex = rowIndex - (tableData?.rows.length || 0);
        const newRowsCopy = [...newRows];
        const newRow = newRowsCopy[actualRowIndex];

        if (newRow) {
          newRow.values[columnIndex] = null;

          // If all values are null, remove the row from newRows
          if (newRow.values.every(v => v === null || v === '')) {
            newRowsCopy.splice(actualRowIndex, 1);
          }

          setNewRows(newRowsCopy);
        }
      }
    } else {
      // Handle editing for existing rows
      const originalValue = tableData?.rows[rowIndex][columnIndex];
      const cellKey = `${rowIndex}-${columnIndex}`;

      // Parse value based on original type
      let parsedValue: any = newValue;
      if (typeof originalValue === 'number') {
        parsedValue = newValue === '' ? null : (parseFloat(newValue) || 0);
      } else if (typeof originalValue === 'boolean') {
        parsedValue = newValue.toLowerCase() === 'true';
      }

      // Only add to edited cells if value actually changed
      if (parsedValue !== originalValue && newValue !== originalValue?.toString()) {
        const newEditedCells = new Map(editedCells);
        newEditedCells.set(cellKey, {
          rowIndex,
          columnIndex,
          value: parsedValue,
          originalValue
        });
        setEditedCells(newEditedCells);
      } else {
        // If value is same as original or user didn't change anything, remove from edited cells
        const newEditedCells = new Map(editedCells);
        newEditedCells.delete(cellKey);
        setEditedCells(newEditedCells);
      }
    }

    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, columnIndex: number, isNewRow: boolean = false) => {
    if (e.key === 'Enter') {
      handleCellEdit(rowIndex, columnIndex, editValue, isNewRow);
    } else if (e.key === 'Escape') {
      // Cancel editing without saving
      setEditingCell(null);
      setEditValue('');
    }
  };

  const generatePreviewQueries = (): string[] => {
    const queries: string[] = [];
    const pkColumn = tableData?.columns[0] || 'id'; // Assuming first column is primary key

    // Generate UPDATE queries for edited cells
    editedCells.forEach((cell) => {
      const columnName = data!.columns[cell.columnIndex];
      const primaryKeyValue = data!.rows[cell.rowIndex][0];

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

      const fullQuery = `UPDATE ${tableName} SET ${columnName} = ${valueDisplay} WHERE ${pkColumn} = ${pkDisplay};`;
      queries.push(fullQuery);
    });

    // Generate INSERT queries for new rows
    newRows.forEach((newRow) => {
      if (newRow.values.some(v => v !== null && v !== '')) {
        const columns = tableData?.columns || [];
        const nonNullColumns: string[] = [];
        const nonNullValues: string[] = [];

        newRow.values.forEach((value, index) => {
          if (value !== null && value !== '') {
            nonNullColumns.push(columns[index]);

            let valueDisplay: string;
            if (value === null) {
              valueDisplay = 'NULL';
            } else if (typeof value === 'string') {
              valueDisplay = `'${value.replace(/'/g, "''")}'`;
            } else if (typeof value === 'boolean') {
              valueDisplay = value ? 'TRUE' : 'FALSE';
            } else {
              valueDisplay = value.toString();
            }
            nonNullValues.push(valueDisplay);
          }
        });

        if (nonNullColumns.length > 0) {
          const insertQuery = `INSERT INTO ${tableName} (${nonNullColumns.join(', ')}) VALUES (${nonNullValues.join(', ')});`;
          queries.push(insertQuery);
        }
      }
    });

    return queries;
  };

  const handlePreview = () => {
    const hasChanges = editedCells.size > 0 || newRows.some(row => row.values.some(v => v !== null && v !== ''));
    if (!hasChanges) return;

    const queries = generatePreviewQueries();
    setPreviewQueries(queries);
    setShowPreview(true);
  };

  const handleApplyChanges = async () => {
    const hasChanges = editedCells.size > 0 || newRows.some(row => row.values.some(v => v !== null && v !== ''));
    if (!connectionId || !tableName || !hasChanges) return;

    try {
      status.setInfo('Applying changes...');

      // Handle UPDATE operations for edited cells
      if (editedCells.size > 0) {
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
      }

      // Handle INSERT operations for new rows
      const validNewRows = newRows.filter(row => row.values.some(v => v !== null && v !== ''));
      if (validNewRows.length > 0) {
        for (const newRow of validNewRows) {
          const inserts: Array<{
            column: string;
            value: any;
          }> = [];

          newRow.values.forEach((value, index) => {
            if (value !== null && value !== '') {
              inserts.push({
                column: data!.columns[index],
                value: value
              });
            }
          });

          if (inserts.length > 0) {
            // Call Rust command to insert into database
            await invoke('insert_table_data', {
              connectionId,
              tableName,
              inserts
            });
          }
        }
      }

      const totalChanges = editedCells.size + validNewRows.length;
      status.setSuccess(`Applied ${totalChanges} changes`);

      // Clear edited cells and new rows, then refresh data
      setEditedCells(new Map());
      setNewRows([]);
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
    return editedCell ? editedCell.value : tableData?.rows[rowIndex][columnIndex];
  };

  const isCellEdited = (rowIndex: number, columnIndex: number) => {
    const cellKey = `${rowIndex}-${columnIndex}`;
    return editedCells.has(cellKey);
  };

  if (isLoading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.spinner}></div>
        <p>Loading table data...</p>
      </div>
    );
  }

  if (!tableData || tableData.rows.length === 0) {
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
    <div className={styles.dataView}>
      {(editedCells.size > 0 || newRows.some(row => row.values.some(v => v !== null && v !== ''))) && (
        <div className={styles.actionsBar}>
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
            Apply {editedCells.size + newRows.filter(row => row.values.some(v => v !== null && v !== '')).length} change{(editedCells.size + newRows.filter(row => row.values.some(v => v !== null && v !== '')).length) > 1 ? 's' : ''}
          </button>
          <button className={styles.actionBtn} onClick={() => { setEditedCells(new Map()); setNewRows([]); setShowPreview(false); }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Discard
          </button>
        </div>
      )}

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
              {tableData.columns.map((column, index) => {
                // Check first row to determine column type
                const firstRow = tableData.rows[0];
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
            {(() => {
              const existingRows = tableData.rows || [];
              const totalRows = Math.max(DISPLAY_ROWS, existingRows.length + newRows.length);
              const allRows = [];

              // Add existing rows
              for (let i = 0; i < existingRows.length && i < totalRows; i++) {
                allRows.push({ type: 'existing', data: existingRows[i], index: i });
              }

              // Add new rows
              for (let i = 0; i < newRows.length && allRows.length < totalRows; i++) {
                allRows.push({ type: 'new', data: newRows[i], index: existingRows.length + i });
              }

              // Add empty rows to reach DISPLAY_ROWS
              while (allRows.length < totalRows) {
                allRows.push({ type: 'empty', data: null, index: allRows.length });
              }

              return allRows.map((rowInfo, displayIndex) => {
                const isNewRow = rowInfo.type === 'new';
                const isEmpty = rowInfo.type === 'empty';
                const rowData = isEmpty ?
                  new Array(tableData?.columns.length || 0).fill(null) :
                  (isNewRow ? (rowInfo.data as NewRow).values : rowInfo.data as any[]);

                return (
                  <tr
                    key={displayIndex}
                    className={isNewRow ? styles.newRow : isEmpty ? styles.emptyRow : ''}
                  >
                    {(tableData?.columns || []).map((_, cellIndex) => {
                      const cellValue = isEmpty ? null :
                        (isNewRow ? rowData[cellIndex] : getCellValue(rowInfo.index, cellIndex));
                      const isNumber = typeof cellValue === 'number';
                      const isBoolean = typeof cellValue === 'boolean';
                      const isEditing = editingCell?.row === rowInfo.index &&
                        editingCell?.col === cellIndex &&
                        editingCell?.isNew === (isNewRow || isEmpty);
                      const isEdited = !isNewRow && !isEmpty && isCellEdited(rowInfo.index, cellIndex);
                      const isPrimaryKey = cellIndex === 0 && !isNewRow && !isEmpty;

                      return (
                        <td
                          key={cellIndex}
                          className={`
                            ${isNumber ? styles.numberCell : isBoolean ? styles.booleanCell : ''}
                            ${isEdited ? styles.editedCell : ''}
                            ${(!isPrimaryKey || isNewRow || isEmpty) ? styles.editableCell : ''}
                          `}
                          onDoubleClick={() => !isEditing && handleCellDoubleClick(rowInfo.index, cellIndex, cellValue, isNewRow || isEmpty)}
                        >
                          {isEditing ? (
                            <input
                              ref={inputRef}
                              type="text"
                              className={styles.cellInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => handleCellEdit(rowInfo.index, cellIndex, editValue, isNewRow || isEmpty)}
                              onKeyDown={(e) => handleKeyDown(e, rowInfo.index, cellIndex, isNewRow || isEmpty)}
                            />
                          ) : (
                            <div className={styles.cellContent}>
                              {cellValue === null || cellValue === '' ? (
                                <span className={styles.nullValue}>
                                  {isEmpty || (isNewRow && cellValue === null) ? '' : 'NULL'}
                                </span>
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
                );
              });
            })()}
          </tbody>
        </table>
      </div>

      <div className={styles.footer}>
        <span>Showing {tableData.rows.length} rows (50 total slots)</span>
        <div className={styles.pagination}>
          <button disabled>Previous</button>
          <span>Page 1 of 1</span>
          <button disabled>Next</button>
        </div>
      </div>
    </div>
  );
};

export default ContentView;