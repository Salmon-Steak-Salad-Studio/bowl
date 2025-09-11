import { ReactNode } from 'react';
import { DatabaseConnection } from '../../../types/database';

// Database types
export type DatabaseType = 'postgresql' | 'mysql' | 'sqlite' | 'mongodb' | 'redis';

// Layout view modes
export type ViewMode = 'table' | 'json' | 'graph' | 'terminal' | 'document' | 'custom';

// Database-specific view modes
export type DatabaseViewMode = 'browser' | 'query' | 'monitor' | 'schema' | 'data';

// Database feature flags
export interface DatabaseFeatures {
  // Basic features
  hasSchemas: boolean;
  hasTables: boolean;
  hasViews: boolean;
  hasIndexes: boolean;
  hasFunctions: boolean;
  hasProcedures: boolean;
  hasTriggers: boolean;
  
  // Advanced features
  supportsTransactions: boolean;
  supportsFullTextSearch: boolean;
  supportsGeospatial: boolean;
  supportsTimeSeries: boolean;
  supportsJSON: boolean;
  supportsArrays: boolean;
  
  // Query capabilities
  supportsSQL: boolean;
  supportsAggregation: boolean;
  supportsJoins: boolean;
  supportsSubqueries: boolean;
  
  // Monitoring features
  hasPerformanceSchema: boolean;
  hasQueryProfiler: boolean;
  hasReplication: boolean;
  hasActivityMonitor: boolean;
}

// Sidebar configuration
export interface SidebarSection {
  id: string;
  title: string;
  icon: ReactNode;
  expandable?: boolean;
  badge?: number | string;
  children?: SidebarSection[];
  onClick?: () => void;
}

export interface SidebarStructure {
  type: 'tree' | 'flat' | 'grouped';
  sections: SidebarSection[];
}

// View strategy configuration
export interface ViewStrategy {
  defaultMode: ViewMode;
  availableModes: ViewMode[];
  renderView: (mode: ViewMode, data: any) => ReactNode;
}

// Layout configuration
export interface LayoutConfig {
  sidebar: 'visible' | 'collapsible' | 'hidden';
  splitView?: boolean;
  documentView?: 'expanded' | 'compact' | 'minimal';
  toolbarPosition?: 'top' | 'bottom' | 'both';
}

export interface ResponsiveLayout {
  desktop: LayoutConfig;
  tablet: LayoutConfig;
  mobile: LayoutConfig;
}

// Menu items for database-specific actions
export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  action: () => void;
  disabled?: boolean;
  divider?: boolean;
  submenu?: MenuItem[];
}

// Database layout props
export interface DatabaseLayoutProps {
  connection: DatabaseConnection;
  onDisconnect?: () => void;
  onRefresh?: () => void;
}

// Layout component state
export interface DatabaseLayoutState {
  viewMode: ViewMode;
  sidebarCollapsed: boolean;
  selectedItem: string | null;
  searchQuery: string;
  loading: boolean;
  error: string | null;
  sidebarWidth?: number;
  isDragging?: boolean;
}

// Data result types
export interface QueryResult {
  columns: string[];
  rows: any[][];
  rowCount: number;
  executionTime?: number;
}

export interface CollectionItem {
  name: string;
  type: 'table' | 'view' | 'collection' | 'key' | 'function' | 'procedure';
  schema?: string;
  count?: number;
  size?: string;
  metadata?: Record<string, any>;
}

// Context types for sharing state
export interface DatabaseLayoutContext {
  connection: DatabaseConnection;
  features: DatabaseFeatures;
  viewMode: ViewMode;
  selectedItem: string | null;
  setViewMode: (mode: ViewMode) => void;
  setSelectedItem: (item: string | null) => void;
  executeQuery: (query: string) => Promise<QueryResult>;
  getCollections: () => Promise<CollectionItem[]>;
}

// Theme customization for different databases
export interface DatabaseTheme {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  borderColor: string;
  textColor: string;
  iconColor: string;
}

export const DATABASE_THEMES: Record<DatabaseType, DatabaseTheme> = {
  postgresql: {
    primaryColor: '#336791',
    secondaryColor: '#2e5c8a',
    accentColor: '#4d8dc9',
    backgroundColor: 'var(--bg-primary)',
    surfaceColor: 'var(--bg-secondary)',
    borderColor: 'var(--border-primary)',
    textColor: 'var(--text-primary)',
    iconColor: '#336791',
  },
  mysql: {
    primaryColor: '#00758f',
    secondaryColor: '#f29111',
    accentColor: '#00a0c6',
    backgroundColor: 'var(--bg-primary)',
    surfaceColor: 'var(--bg-secondary)',
    borderColor: 'var(--border-primary)',
    textColor: 'var(--text-primary)',
    iconColor: '#00758f',
  },
  mongodb: {
    primaryColor: '#13aa52',
    secondaryColor: '#00684a',
    accentColor: '#21e37f',
    backgroundColor: 'var(--bg-primary)',
    surfaceColor: 'var(--bg-secondary)',
    borderColor: 'var(--border-primary)',
    textColor: 'var(--text-primary)',
    iconColor: '#13aa52',
  },
  redis: {
    primaryColor: '#dc382d',
    secondaryColor: '#a41e11',
    accentColor: '#ff6b6b',
    backgroundColor: 'var(--bg-primary)',
    surfaceColor: 'var(--bg-secondary)',
    borderColor: 'var(--border-primary)',
    textColor: 'var(--text-primary)',
    iconColor: '#dc382d',
  },
  sqlite: {
    primaryColor: '#003b57',
    secondaryColor: '#044a64',
    accentColor: '#0d72a1',
    backgroundColor: 'var(--bg-primary)',
    surfaceColor: 'var(--bg-secondary)',
    borderColor: 'var(--border-primary)',
    textColor: 'var(--text-primary)',
    iconColor: '#003b57',
  },
};