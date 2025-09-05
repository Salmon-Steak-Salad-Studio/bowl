import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  DatabaseLayoutContext,
  ViewMode,
  DatabaseFeatures,
  CollectionItem,
  QueryResult,
  DatabaseType,
} from './types';
import { DatabaseConnection } from '../../../types/database';

const DatabaseLayoutContextInstance = createContext<DatabaseLayoutContext | null>(null);

export const useDatabaseLayout = () => {
  const context = useContext(DatabaseLayoutContextInstance);
  if (!context) {
    throw new Error('useDatabaseLayout must be used within DatabaseLayoutProvider');
  }
  return context;
};

interface DatabaseLayoutProviderProps {
  connection: DatabaseConnection;
  features: DatabaseFeatures;
  children: ReactNode;
}

export const DatabaseLayoutProvider: React.FC<DatabaseLayoutProviderProps> = ({
  connection,
  features,
  children,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  const executeQuery = useCallback(async (query: string): Promise<QueryResult> => {
    try {
      const result = await invoke<any>('execute_query', {
        connectionId: connection.id,
        query,
      });
      
      return {
        columns: result.columns || [],
        rows: result.rows || [],
        rowCount: result.rowCount || 0,
        executionTime: result.executionTime,
      };
    } catch (error) {
      console.error('Failed to execute query:', error);
      throw error;
    }
  }, [connection.id]);

  const getCollections = useCallback(async (): Promise<CollectionItem[]> => {
    try {
      const result = await invoke<any[]>('get_collections', {
        connectionId: connection.id,
      });
      
      return result.map(item => ({
        name: item.name,
        type: item.type || 'table',
        schema: item.schema,
        count: item.count,
        size: item.size,
        metadata: item.metadata,
      }));
    } catch (error) {
      console.error('Failed to get collections:', error);
      throw error;
    }
  }, [connection.id]);

  const value: DatabaseLayoutContext = {
    connection,
    features,
    viewMode,
    selectedItem,
    setViewMode,
    setSelectedItem,
    executeQuery,
    getCollections,
  };

  return (
    <DatabaseLayoutContextInstance.Provider value={value}>
      {children}
    </DatabaseLayoutContextInstance.Provider>
  );
};

// Feature detection helper
export const getDatabaseFeatures = (type: DatabaseType): DatabaseFeatures => {
  const features: Record<DatabaseType, DatabaseFeatures> = {
    postgresql: {
      hasSchemas: true,
      hasTables: true,
      hasViews: true,
      hasIndexes: true,
      hasFunctions: true,
      hasProcedures: true,
      hasTriggers: true,
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsGeospatial: true,
      supportsTimeSeries: true,
      supportsJSON: true,
      supportsArrays: true,
      supportsSQL: true,
      supportsAggregation: true,
      supportsJoins: true,
      supportsSubqueries: true,
      hasPerformanceSchema: true,
      hasQueryProfiler: true,
      hasReplication: true,
      hasActivityMonitor: true,
    },
    mysql: {
      hasSchemas: true,
      hasTables: true,
      hasViews: true,
      hasIndexes: true,
      hasFunctions: true,
      hasProcedures: true,
      hasTriggers: true,
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsGeospatial: true,
      supportsTimeSeries: false,
      supportsJSON: true,
      supportsArrays: false,
      supportsSQL: true,
      supportsAggregation: true,
      supportsJoins: true,
      supportsSubqueries: true,
      hasPerformanceSchema: true,
      hasQueryProfiler: true,
      hasReplication: true,
      hasActivityMonitor: true,
    },
    sqlite: {
      hasSchemas: false,
      hasTables: true,
      hasViews: true,
      hasIndexes: true,
      hasFunctions: false,
      hasProcedures: false,
      hasTriggers: true,
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsGeospatial: false,
      supportsTimeSeries: false,
      supportsJSON: true,
      supportsArrays: false,
      supportsSQL: true,
      supportsAggregation: true,
      supportsJoins: true,
      supportsSubqueries: true,
      hasPerformanceSchema: false,
      hasQueryProfiler: false,
      hasReplication: false,
      hasActivityMonitor: false,
    },
    mongodb: {
      hasSchemas: false,
      hasTables: false,
      hasViews: true,
      hasIndexes: true,
      hasFunctions: false,
      hasProcedures: false,
      hasTriggers: false,
      supportsTransactions: true,
      supportsFullTextSearch: true,
      supportsGeospatial: true,
      supportsTimeSeries: true,
      supportsJSON: true,
      supportsArrays: true,
      supportsSQL: false,
      supportsAggregation: true,
      supportsJoins: false,
      supportsSubqueries: false,
      hasPerformanceSchema: true,
      hasQueryProfiler: true,
      hasReplication: true,
      hasActivityMonitor: true,
    },
    redis: {
      hasSchemas: false,
      hasTables: false,
      hasViews: false,
      hasIndexes: false,
      hasFunctions: false,
      hasProcedures: false,
      hasTriggers: false,
      supportsTransactions: false,
      supportsFullTextSearch: false,
      supportsGeospatial: true,
      supportsTimeSeries: true,
      supportsJSON: true,
      supportsArrays: false,
      supportsSQL: false,
      supportsAggregation: false,
      supportsJoins: false,
      supportsSubqueries: false,
      hasPerformanceSchema: false,
      hasQueryProfiler: false,
      hasReplication: true,
      hasActivityMonitor: true,
    },
  };

  return features[type] || features.postgresql;
};