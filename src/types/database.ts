export type DatabaseType = 'postgresql' | 'mysql' | 'sqlite' | 'mongodb' | 'redis';

export interface DatabaseConnection {
  id: string;
  name: string;
  type: DatabaseType;
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  url?: string;
  ssl?: boolean;
  createdAt: Date;
  lastConnected?: Date;
}

export interface ConnectionFormData {
  name: string;
  type: DatabaseType;
  host: string;
  port: string;
  database: string;
  username: string;
  password: string;
  url: string;
  ssl: boolean;
}

export const DATABASE_ICONS: Record<DatabaseType, string> = {
  postgresql: '🐘',
  mysql: '🐬',
  sqlite: '💾',
  mongodb: '🍃',
  redis: '🔴'
};

export const DEFAULT_PORTS: Record<DatabaseType, number> = {
  postgresql: 5432,
  mysql: 3306,
  sqlite: 0,
  mongodb: 27017,
  redis: 6379
};

export interface ColumnSchema {
  name: string;
  data_type: string;
  is_nullable: boolean;
  is_primary: boolean;
  default_value?: string | null;
  max_length?: number | null;
}