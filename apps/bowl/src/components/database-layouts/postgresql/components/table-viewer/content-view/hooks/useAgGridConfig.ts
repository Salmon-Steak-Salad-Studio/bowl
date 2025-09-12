import { useState, useCallback, useMemo } from 'react';
import { 
  ColDef, 
  GridApi, 
  GridReadyEvent, 
  CellEditingStoppedEvent, 
  RowDragEndEvent, 
  CellClickedEvent, 
  CellDoubleClickedEvent 
} from 'ag-grid-community';
import { TableData, ColumnSchema, EditedCell, NewRow } from '../types/table';

interface UseAgGridConfigProps {
  tableData: TableData | null;
  columnSchemas: ColumnSchema[];
  editedCells: Map<string, EditedCell>;
  newRows: NewRow[];
  updateEditedCell: (rowIndex: number, columnIndex: number, value: any, originalValue: any) => void;
  updateNewRowValue: (tempId: string, columnIndex: number, value: any) => void;
}

export const useAgGridConfig = ({
  tableData,
  columnSchemas,
  editedCells,
  newRows,
  updateEditedCell,
  updateNewRowValue
}: UseAgGridConfigProps) => {
  const [gridApi, setGridApi] = useState<GridApi | null>(null);

  const onGridReady = useCallback((params: GridReadyEvent) => {
    setGridApi(params.api);
  }, []);

  const onCellEditingStopped = useCallback((event: CellEditingStoppedEvent) => {
    const { data, colDef, oldValue } = event;
    let { newValue } = event;

    // Convert undefined to null for database compatibility
    if (newValue === undefined) {
      newValue = null;
    }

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
        updateNewRowValue(newRow.tempId, columnIndex, newValue);
      } else {
        // Updating existing new row
        updateNewRowValue(data.__tempId, columnIndex, newValue);
      }
    } else {
      // Handle existing row editing
      const rowIndex = data.__rowIndex;
      updateEditedCell(rowIndex, columnIndex, newValue, oldValue);
    }
  }, [tableData, updateEditedCell, updateNewRowValue]);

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

  // Generate column definitions
  const columnDefs = useMemo((): ColDef[] => {
    if (!tableData || !tableData.columns) return [];

    return tableData.columns.map((column, index) => {
      const schema = columnSchemas.find(s => s.name === column);
      const isNumeric = schema?.data_type?.includes('int') || 
                       schema?.data_type?.includes('decimal') || 
                       schema?.data_type?.includes('float') ||
                       schema?.data_type?.includes('double') ||
                       schema?.data_type?.includes('numeric');
      const isBoolean = schema?.data_type?.includes('bool');

      return {
        headerName: column,
        field: column,
        editable: true,
        cellClass: (params) => {
          const classes = [];
          
          if (params.value === null || params.value === undefined) {
            classes.push('nullCell');
          }
          
          if (isNumeric) {
            classes.push('numberCell');
          }
          
          if (isBoolean) {
            classes.push('booleanCell');
            if (params.value === true) {
              classes.push('booleanTrue');
            } else if (params.value === false) {
              classes.push('booleanFalse');
            }
          }
          
          // Check if this cell is edited
          const rowIndex = params.node?.rowIndex ?? 0;
          const cellKey = `${rowIndex}-${index}`;
          if (editedCells.has(cellKey)) {
            classes.push('editedCell');
          }
          
          // Check if this is a new row
          if (params.data?.__isNew) {
            classes.push('newRowCell');
          }
          
          return classes.join(' ');
        },
        valueFormatter: (params) => {
          if (params.value === null || params.value === undefined) {
            return 'NULL';
          }
          if (typeof params.value === 'boolean') {
            return params.value ? 'TRUE' : 'FALSE';
          }
          return params.value;
        }
      };
    });
  }, [tableData, editedCells, columnSchemas]);

  // Generate row data including new rows
  const rowData = useMemo(() => {
    if (!tableData) return [];

    const existingRows = tableData.rows.map((row, index) => {
      const rowObj: any = { __rowIndex: index };
      tableData.columns.forEach((col, colIndex) => {
        rowObj[col] = row[colIndex];
      });
      return rowObj;
    });

    // Add new rows
    const newRowsData = newRows.map((newRow, index) => {
      const rowObj: any = { 
        __isNew: true,
        __tempId: newRow.tempId,
        __rowIndex: (tableData?.rows.length || 0) + index
      };
      
      tableData?.columns.forEach((col, colIndex) => {
        rowObj[col] = newRow.values[colIndex];
      });
      
      return rowObj;
    });

    // Don't add empty rows - they cause unnecessary null displays
    // Empty rows will be handled by the editing functionality when needed
    return [...existingRows, ...newRowsData];
  }, [tableData, editedCells, newRows]);

  const gridConfig = {
    rowData,
    columnDefs,
    defaultColDef: {
      resizable: true,
      sortable: true,
      filter: true,
      editable: false,
      minWidth: 120,
      flex: 1,
      suppressAutoSize: true,
      suppressSizeToFit: false
    },
    // UI Components
    statusBar: {
      statusPanels: [
        { statusPanel: 'agTotalRowCountComponent', align: 'left' },
        { statusPanel: 'agFilteredRowCountComponent' },
        { statusPanel: 'agSelectedRowCountComponent' },
        { statusPanel: 'agAggregationComponent' },
      ],
    },
    // Pagination
    pagination: true,
    paginationPageSize: 100,
    paginationPageSizeSelector: [25, 50, 100, 200, 500],
    // Grid behavior
    suppressHorizontalScroll: false,
    alwaysShowHorizontalScroll: false,
    suppressScrollOnNewData: true,
    ensureDomOrder: true,
    // Event handlers
    onGridReady,
    onCellEditingStopped,
    onRowDragEnd,
    onCellClicked,
    onCellDoubleClicked,
    // Selection and editing
    rowSelection: "single" as const,
    animateRows: true,
    rowDragManaged: true,
    editType: "singleCell" as const,
    stopEditingWhenCellsLoseFocus: true,
    singleClickEdit: false,
    // Navigation
    tabToNextCell: (params: any) => {
      // Excel-like behavior: Tab moves to next cell
      if (params.nextCellPosition) {
        return {
          rowIndex: params.nextCellPosition.rowIndex,
          column: params.nextCellPosition.column,
          rowPinned: params.nextCellPosition.rowPinned || null
        };
      }
      return false;
    },
    tabToNextHeader: (params: any) => {
      // Allow header navigation with proper return type
      if (params.backwards && params.previousHeaderPosition) {
        return params.previousHeaderPosition;
      }
      if (!params.backwards && params.nextHeaderPosition) {
        return params.nextHeaderPosition;
      }
      return false;
    },
    // Layout
    domLayout: "normal" as const,
    // Hide empty rows when no data
    suppressNoRowsOverlay: false,
    noRowsOverlayComponent: () => 'No data to display',
  };

  return {
    gridApi,
    gridConfig
  };
};