export interface TableData {
  columns: string[];
  rows: any[][];
}

export interface ColumnSchema {
  name: string;
  data_type: string;
  is_nullable: boolean;
  is_primary: boolean;
  is_unique: boolean;
  default_value?: string;
  max_length?: number;
}

export interface ContentViewProps {
  tableName: string;
  tableSchema?: string;
  data?: TableData | null;
  loading?: boolean;
  connectionId?: string;
  onRefresh?: () => void;
}

export interface EditedCell {
  rowIndex: number;
  columnIndex: number;
  value: any;
  originalValue: any;
}

export interface NewRow {
  tempId: string;
  values: any[];
  isNew: boolean;
}

export interface TableUpdate {
  column: string;
  value: any;
  primary_key: any;
}

export interface TableInsert {
  column: string;
  value: any;
}

export interface TableDelete {
  primary_key: any;
}

export interface TableBatchOperations {
  updates: TableUpdate[];
  inserts: TableInsert[][];
  deletes: TableDelete[];
}