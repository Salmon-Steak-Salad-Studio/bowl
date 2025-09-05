import React from 'react';
import { DatabaseType } from './base/types';
import { DatabaseConnection } from '../../types/database';
import PostgreSQLLayout from './postgresql/PostgreSQLLayout';
// import MongoDBLayout from './mongodb/MongoDBLayout';
import RedisLayout from './redis/RedisLayout';

export interface LayoutFactoryProps {
  connection: DatabaseConnection;
  onDisconnect?: () => void;
}

export class LayoutFactory {
  static createLayout(props: LayoutFactoryProps): React.ReactElement {
    const { connection, onDisconnect } = props;

    switch (connection.type) {
      case 'postgresql':
        return <PostgreSQLLayout connection={connection} onDisconnect={onDisconnect} />;
      case 'redis':
        return <RedisLayout connection={connection} onDisconnect={onDisconnect} />;

      default:
        throw new Error(`Unsupported database type: ${connection.type}`);
    }
  }

  static getLayoutComponent(databaseType: DatabaseType) {
    switch (databaseType) {
      case 'postgresql':
        return PostgreSQLLayout;
      case 'redis':
        return RedisLayout;

      default:
        throw new Error(`Unsupported database type: ${databaseType}`);
    }
  }
}