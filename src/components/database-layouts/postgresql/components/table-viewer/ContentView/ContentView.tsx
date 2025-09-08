import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import styles from './ContentView.module.scss';
import { invoke } from '@tauri-apps/api/core';
import { useStatus } from '../../../../../../stores/statusStore';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, GridApi, GridReadyEvent, CellEditingStoppedEvent, RowDragEndEvent, CellClickedEvent, CellDoubleClickedEvent, ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import 'ag-grid-community/styles/ag-grid.css';
import './ag-grid-theme-custom.scss';

// Register AG-Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

interface TableData {
  columns: string[];
  rows: any[][];
}

interface ColumnSchema {
  name: string;
  data_type: string;
  is_nullable: boolean;
  is_primary: boolean;
  is_unique: boolean;
  default_value?: string;
  max_length?: number;
}

interface ContentViewProps {
  tableName: string;
  tableSchema?: string;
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
  isNew: boolean;
}

const ContentView: React.FC<ContentViewProps> = ({ tableName, tableSchema, data, loading, connectionId, onRefresh }) => {
  const [editedCells, setEditedCells] = useState<Map<string, EditedCell>>(new Map());
  const [newRows, setNewRows] = useState<NewRow[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewQueries, setPreviewQueries] = useState<string[]>([]);
  const [tableData, setTableData] = useState<TableData | null>(data || null);
  const [isLoading, setIsLoading] = useState(loading || false);
  const [columnSchemas, setColumnSchemas] = useState<ColumnSchema[]>([]);
  const [gridApi, setGridApi] = useState<GridApi | null>(null);
  const status = useStatus();
  const gridRef = useRef<AgGridReact>(null);

  const DISPLAY_ROWS = 50;

  // Fetch table data and schema if not provided
  useEffect(() => {
    const fetchTableData = async () => {
      if (!data && connectionId && tableName) {
        setIsLoading(true);
        try {
          // Fetch both table data and schema
          const [dataResult, schemaResult] = await Promise.all([
            invoke<any>('get_table_data', {
              connectionId: connectionId,
              tableName: tableName,
              tableSchema: tableSchema,
              limit: DISPLAY_ROWS
            }),
            invoke<ColumnSchema[]>('get_table_schema', {
              connectionId: connectionId,
              tableName: tableName
            })
          ]);

          setTableData({
            columns: dataResult.columns || [],
            rows: dataResult.rows || []
          });

          setColumnSchemas(schemaResult || []);
        } catch (error) {
          console.error('Failed to fetch table data:', error);
          status.setError(`Failed to load table data: ${error}`);
        } finally {
          setIsLoading(false);
        }
      } else if (data) {
        setTableData(data);
        // Also fetch schema for existing data
        if (connectionId && tableName) {
          try {
            const schemaResult = await invoke<ColumnSchema[]>('get_table_schema', {
              connectionId: connectionId,
              tableName: tableName
            });
            setColumnSchemas(schemaResult || []);
          } catch (error) {
            console.error('Failed to fetch table schema:', error);
          }
        }
      }
    };

    fetchTableData();
  }, [connectionId, tableName, data]);

  useEffect(() => {
    // Clear edited cells and new rows when table changes
    setEditedCells(new Map());
    setNewRows([]);
  }, [tableName, tableData]);

  // Convert table data to AG-Grid format
  const rowData = useMemo(() => {
    if (!tableData) return [];

    const existingRows = tableData.rows.map((row, index) => {
      const rowObj: any = { __rowIndex: index, __isNew: false };
      tableData.columns.forEach((col, colIndex) => {
        const cellKey = `${index}-${colIndex}`;
        const editedCell = editedCells.get(cellKey);
        rowObj[col] = editedCell ? editedCell.value : row[colIndex];
      });
      return rowObj;
    });

    // Add new rows
    const newRowsData = newRows.map((newRow, index) => {
      const rowObj: any = {
        __rowIndex: tableData.rows.length + index,
        __isNew: true,
        __tempId: newRow.tempId
      };
      tableData.columns.forEach((col, colIndex) => {
        rowObj[col] = newRow.values[colIndex] || null;
      });
      return rowObj;
    });

    // Add empty rows to reach DISPLAY_ROWS
    const totalRows = existingRows.length + newRowsData.length;
    const emptyRows = [];
    for (let i = totalRows; i < DISPLAY_ROWS; i++) {
      const rowObj: any = { __rowIndex: i, __isNew: true, __isEmpty: true };
      tableData.columns.forEach((col) => {
        rowObj[col] = null;
      });
      emptyRows.push(rowObj);
    }

    return [...existingRows, ...newRowsData, ...emptyRows];
  }, [tableData, editedCells, newRows]);

  // Column definitions for AG-Grid
  // Helper function to check if column is a date type based on schema
  const isDateColumn = (columnName: string): boolean => {
    const schema = columnSchemas.find(s => s.name === columnName);
    if (!schema) return false;

    console.log(`schema ${schema.name} ${schema.data_type}`);
    const dateTypes = ['Date', 'Time', 'DateTime', 'Timestamp', 'timestamp', 'timestamptz', 'date', 'time', 'datetime'];
    return dateTypes.includes(schema.data_type);
  };

  // Helper function to format date from various formats
  const formatDate = (value: any): string => {
    let date: Date;

    if (typeof value === 'number') {
      // Check if it's seconds (10 digits) or milliseconds (13 digits)
      if (value < 10000000000) {
        date = new Date(value * 1000); // Convert seconds to milliseconds
      } else {
        date = new Date(value);
      }
    } else {
      date = new Date(value);
    }

    if (isNaN(date.getTime())) return String(value);

    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const columnDefs = useMemo<ColDef[]>(() => {
    if (!tableData) return [];

    return tableData.columns.map((column, index) => {
      const schema = columnSchemas.find(s => s.name === column);
      const isPrimaryKey = schema?.is_primary || index === 0;
      const firstRow = tableData.rows[0];
      const cellValue = firstRow?.[index];
      const isDate = isDateColumn(column);
      const isNumber = typeof cellValue === 'number' && !isDate;
      const isBoolean = typeof cellValue === 'boolean';
      const isObject = typeof cellValue === 'object' && cellValue !== null && !isDate;

      return {
        field: column,
        headerName: column,
        editable: (params) => {
          // Primary key is not editable for existing rows
          if (isPrimaryKey && !params.data.__isNew) return false;
          return true;
        },
        sortable: true,
        resizable: true,
        filter: true,
        cellClass: (params) => {
          const classes = [];
          if (isNumber) classes.push(styles.numberCell);
          if (isBoolean) classes.push(styles.booleanCell);
          if (isDate) classes.push(styles.dateCell);
          if (isObject) classes.push(styles.objectCell);

          const cellKey = `${params.data.__rowIndex}-${index}`;
          if (editedCells.has(cellKey)) {
            classes.push(styles.editedCell);
          }
          if (params.data.__isNew) {
            classes.push(styles.newRowCell);
          }
          if (params.data.__isEmpty) {
            classes.push(styles.emptyRowCell);
          }
          return classes.join(' ');
        },
        cellRenderer: (params: any) => {
          const value = params.value;
          if (value === null || value === undefined || value === '') {
            if (params.data.__isEmpty) return '';
            return <span className={styles.nullValue}>NULL</span>;
          }
          if (isBoolean) {
            return <span className={styles.booleanValue}>{value.toString()}</span>;
          }
          if (isNumber) {
            return <span className={styles.numberValue}>{value.toLocaleString()}</span>;
          }
          if (isDate) {
            return <span className={styles.dateValue}>{formatDate(value)}</span>;
          }
          // Handle objects and arrays
          if (typeof value === 'object') {
            return <span className={styles.objectValue}>{JSON.stringify(value)}</span>;
          }
          return String(value);
        },
        cellEditor: isDate ? 'agDateCellEditor' : undefined,
        cellEditorParams: isDate ? {
          // Date editor parameters
        } : undefined,
        cellStyle: isNumber || isBoolean ? { textAlign: 'right' } : undefined,
        headerClass: isNumber || isBoolean ? 'right-aligned-header' : ''
      };
    });
  }, [tableData, editedCells, columnSchemas]);

  const onGridReady = useCallback((params: GridReadyEvent) => {
    setGridApi(params.api);
  }, []);

  const onCellEditingStopped = useCallback((event: CellEditingStoppedEvent) => {
    const { data, colDef, newValue, oldValue } = event;
    const columnIndex = tableData?.columns.indexOf(colDef.field!) || 0;

    if (newValue === oldValue) return;

    if (data.__isNew) {
      // Handle new row editing
      const actualRowIndex = data.__rowIndex - (tableData?.rows.length || 0);

      if (data.__isEmpty) {
        // Creating a new row from empty slot
        const newRow: NewRow = {
          tempId: `new-${Date.now()}-${actualRowIndex}`,
          values: new Array(tableData?.columns.length || 0).fill(null),
          isNew: true
        };
        newRow.values[columnIndex] = newValue;
        setNewRows([...newRows, newRow]);
      } else {
        // Updating existing new row
        const newRowsCopy = [...newRows];
        const newRow = newRowsCopy.find(r => r.tempId === data.__tempId);
        if (newRow) {
          newRow.values[columnIndex] = newValue;
          setNewRows(newRowsCopy);
        }
      }
    } else {
      // Handle existing row editing
      const cellKey = `${data.__rowIndex}-${columnIndex}`;
      const originalValue = tableData?.rows[data.__rowIndex][columnIndex];

      if (newValue !== originalValue) {
        const newEditedCells = new Map(editedCells);
        newEditedCells.set(cellKey, {
          rowIndex: data.__rowIndex,
          columnIndex,
          value: newValue,
          originalValue
        });
        setEditedCells(newEditedCells);
      } else {
        const newEditedCells = new Map(editedCells);
        newEditedCells.delete(cellKey);
        setEditedCells(newEditedCells);
      }
    }
  }, [tableData, editedCells, newRows]);

  const onRowDragEnd = useCallback((event: RowDragEndEvent) => {
    // Handle row reordering if needed
    console.log('Row dragged', event);
  }, []);

  const onCellClicked = useCallback((event: CellClickedEvent) => {
    // Single click selects the row
    event.api.deselectAll();
    event.node.setSelected(true);
  }, []);

  const onCellDoubleClicked = useCallback((_event: CellDoubleClickedEvent) => {
    // Double click enters edit mode (AG-Grid handles this automatically)
  }, []);

  const generatePreviewQueries = (): string[] => {
    const queries: string[] = [];
    const pkColumn = tableData?.columns[0] || 'id';

    // Generate UPDATE queries
    editedCells.forEach((cell) => {
      const columnName = tableData!.columns[cell.columnIndex];
      const primaryKeyValue = tableData!.rows[cell.rowIndex][0];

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

    // Generate INSERT queries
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

      // Handle UPDATE operations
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
            column: tableData!.columns[cell.columnIndex],
            value: cell.value,
            primary_key: tableData!.rows[cell.rowIndex][0]
          });
        });

        await invoke('update_table_data', {
          connectionId,
          tableName,
          updates
        });
      }

      // Handle INSERT operations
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
                column: tableData!.columns[index],
                value: value
              });
            }
          });

          if (inserts.length > 0) {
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

      // Clear and refresh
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

  const handleDiscardChanges = () => {
    setEditedCells(new Map());
    setNewRows([]);
    setShowPreview(false);
    setPreviewQueries([]);
    // Refresh grid
    if (gridApi) {
      gridApi.refreshCells();
    }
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
          <button className={styles.actionBtn} onClick={handleDiscardChanges}>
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
        {/* {<>{JSON.stringify(rowData)}</>} */}
        <div className="ag-theme-custom" style={{ height: '100%', width: '100%', minWidth: '100%', display: 'flex', flexDirection: 'column' }}>
          <AgGridReact
            ref={gridRef}
            rowData={rowData}
            columnDefs={columnDefs}
            theme="legacy"
            defaultColDef={{
              resizable: true,
              sortable: true,
              filter: true,
              editable: false,
              // flex: 1,
              // minWidth: 100
            }}
            onGridReady={onGridReady}
            onCellEditingStopped={onCellEditingStopped}
            onRowDragEnd={onRowDragEnd}
            onCellClicked={onCellClicked}
            onCellDoubleClicked={onCellDoubleClicked}
            rowSelection="single"
            animateRows={true}
            rowDragManaged={true}
            editType="singleCell"
            stopEditingWhenCellsLoseFocus={true}
            singleClickEdit={false}
            domLayout="normal"
          />
        </div>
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