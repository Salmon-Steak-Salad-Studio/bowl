import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { TableData, ColumnSchema } from '../types/table';

interface UseTableDataProps {
  tableName: string;
  tableSchema?: string;
  data?: TableData | null;
  loading?: boolean;
  connectionId?: string;
  onRefresh?: () => void;
}

export const useTableData = ({
  tableName,
  tableSchema,
  data,
  loading,
  connectionId
}: UseTableDataProps) => {
  const [tableData, setTableData] = useState<TableData | null>(data || null);
  const [isLoading, setIsLoading] = useState(loading || false);
  const [columnSchemas, setColumnSchemas] = useState<ColumnSchema[]>([]);

  // Update table data when props change
  useEffect(() => {
    if (data) {
      setTableData(data);
      setIsLoading(false);
    }
  }, [data]);

  // Update loading state when props change
  useEffect(() => {
    setIsLoading(loading || false);
  }, [loading]);

  // Fetch column schemas when table changes
  useEffect(() => {
    const fetchColumnSchemas = async () => {
      if (!connectionId || !tableName) return;

      try {
        const schemas = await invoke('get_table_schema', {
          connectionId,
          tableName,
          tableSchema
        }) as ColumnSchema[];
        
        setColumnSchemas(schemas);
      } catch (error) {
        console.error('Failed to fetch column schemas:', error);
        setColumnSchemas([]);
      }
    };

    fetchColumnSchemas();
  }, [connectionId, tableName, tableSchema]);

  return {
    tableData,
    setTableData,
    isLoading,
    setIsLoading,
    columnSchemas,
    setColumnSchemas
  };
};