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
  const [tableData, setTableData] = useState<TableData | null>(null);
  const [isLoading, setIsLoading] = useState(loading || false);
  const [columnSchemas, setColumnSchemas] = useState<ColumnSchema[]>([]);

  // Fetch table data when connection and table info is available
  useEffect(() => {
    console.log('useTableData: effect triggered', { data, connectionId, tableName, tableSchema });
    
    if (data) {
      console.log('useTableData: using provided data:', data);
      setTableData(data);
      setIsLoading(false);
      return;
    }

    if (!connectionId || !tableName) {
      console.log('useTableData: missing connectionId or tableName, clearing data');
      setTableData(null);
      setIsLoading(false);
      return;
    }

    console.log('useTableData: fetching data for table:', tableName, 'schema:', tableSchema);
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const result = await invoke('get_table_data', {
          connectionId,
          tableName,
          tableSchema,
          limit: 100
        }) as TableData;
        console.log('useTableData: fetched table data:', result);
        setTableData(result);
      } catch (error) {
        console.error('useTableData: Failed to fetch table data:', error);
        setTableData(null);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [data, connectionId, tableName, tableSchema]);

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