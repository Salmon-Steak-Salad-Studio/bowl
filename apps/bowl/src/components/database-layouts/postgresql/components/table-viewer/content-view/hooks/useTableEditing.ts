import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useStatus } from '@/stores/statusStore';
import { 
  EditedCell, 
  NewRow, 
  TableData, 
  TableBatchOperations, 
  TableInsert 
} from '../types/table';

interface UseTableEditingProps {
  tableName: string;
  connectionId?: string;
  tableData: TableData | null;
  onRefresh?: () => void;
}

export const useTableEditing = ({
  tableName,
  connectionId,
  tableData,
  onRefresh
}: UseTableEditingProps) => {
  const status = useStatus();
  const [editedCells, setEditedCells] = useState<Map<string, EditedCell>>(new Map());
  const [newRows, setNewRows] = useState<NewRow[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [previewQueries, setPreviewQueries] = useState<string[]>([]);

  const createBatchOperations = (): TableBatchOperations => {
    const operations: TableBatchOperations = {
      updates: Array.from(editedCells.entries()).map(([_, cell]) => ({
        column: tableData!.columns[cell.columnIndex],
        value: cell.value,
        primary_key: tableData!.rows[cell.rowIndex][0]
      })),
      inserts: newRows
        .filter(row => row.values.some(v => v !== null && v !== ''))
        .map(row =>
          row.values
            .map((value, index) => ({
              column: tableData!.columns[index],
              value: value
            }))
            .filter(item => item.value !== null && item.value !== '')
        ),
      deletes: [] // Will be populated when delete functionality is added
    };

    return operations;
  };

  const generatePreviewQueries = async (): Promise<string[]> => {
    if (!tableName) return [];

    try {
      const operations = createBatchOperations();
      const queries = await invoke('preview_table_changes', {
        tableName,
        operations
      }) as string[];
      return queries;
    } catch (error) {
      console.error('Failed to generate preview queries:', error);
      return [];
    }
  };

  const handlePreviewChanges = async () => {
    if (!tableName) return;

    try {
      status.setInfo('Generating preview...');
      const queries = await generatePreviewQueries();
      setPreviewQueries(queries);
      setShowPreview(true);
      status.clear();
    } catch (error) {
      status.setError(`Failed to generate preview: ${error}`);
    }
  };

  const executeTableChanges = async () => {
    const hasChanges = editedCells.size > 0 || newRows.some(row => row.values.some(v => v !== null && v !== ''));
    if (!connectionId || !tableName || !hasChanges) return;

    try {
      status.setInfo('Applying changes...');

      // Create batch operations
      const operations = createBatchOperations();

      // Execute all operations in a single batch
      const result = await invoke('execute_table_batch_operations', {
        connectionId,
        tableName,
        operations
      }) as string;

      const totalChanges = operations.updates.length + operations.inserts.length + operations.deletes.length;
      status.setSuccess(`Applied ${totalChanges} changes successfully`);

      // Clear all pending changes
      setEditedCells(new Map());
      setNewRows([]);
      setShowPreview(false);

      // Refresh the table data
      if (onRefresh) {
        onRefresh();
      }
    } catch (error) {
      status.setError(`Failed to apply changes: ${error}`);
    }
  };

  const addNewRow = () => {
    const newRow: NewRow = {
      tempId: `new-${Date.now()}`,
      values: new Array(tableData?.columns.length || 0).fill(null),
      isNew: true
    };

    setNewRows(prev => [...prev, newRow]);
  };

  const updateEditedCell = (rowIndex: number, columnIndex: number, value: any, originalValue: any) => {
    const cellKey = `${rowIndex}-${columnIndex}`;
    
    if (value === originalValue) {
      // Remove from edited cells if value matches original
      setEditedCells(prev => {
        const newMap = new Map(prev);
        newMap.delete(cellKey);
        return newMap;
      });
    } else {
      // Add to edited cells
      setEditedCells(prev => new Map(prev.set(cellKey, {
        rowIndex,
        columnIndex,
        value,
        originalValue
      })));
    }
  };

  const updateNewRowValue = (tempId: string, columnIndex: number, value: any) => {
    setNewRows(prev => prev.map(row => {
      if (row.tempId === tempId) {
        const newValues = [...row.values];
        newValues[columnIndex] = value;
        return { ...row, values: newValues };
      }
      return row;
    }));
  };

  const discardChanges = () => {
    setEditedCells(new Map());
    setNewRows([]);
    setShowPreview(false);
    status.clear();
  };

  const hasChanges = editedCells.size > 0 || newRows.some(row => row.values.some(v => v !== null && v !== ''));

  return {
    editedCells,
    newRows,
    showPreview,
    previewQueries,
    hasChanges,
    setShowPreview,
    handlePreviewChanges,
    executeTableChanges,
    addNewRow,
    updateEditedCell,
    updateNewRowValue,
    discardChanges
  };
};