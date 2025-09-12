import React from 'react';
import styles from './ContentView.module.scss';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';

import { ContentViewProps } from './types/table';
import { useTableData } from './hooks/useTableData';
import { useTableEditing } from './hooks/useTableEditing';
import { useAgGridConfig } from './hooks/useAgGridConfig';

import 'ag-grid-community/styles/ag-grid.css';
import './AgGridCustom.scss';

// Register AG-Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

const ContentView: React.FC<ContentViewProps> = ({
  tableName,
  tableSchema,
  data,
  loading,
  connectionId,
  onRefresh
}) => {
  console.log('ContentView props:', { tableName, tableSchema, data, loading, connectionId });
  
  // Data management
  const { tableData, isLoading, columnSchemas } = useTableData({
    tableName,
    tableSchema,
    data,
    loading,
    connectionId,
    onRefresh
  });

  console.log('ContentView useTableData result:', { tableData, isLoading, columnSchemas });

  // Editing functionality
  const {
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
  } = useTableEditing({
    tableName,
    connectionId,
    tableData,
    onRefresh
  });

  // AG-Grid configuration
  const { gridConfig } = useAgGridConfig({
    tableData,
    columnSchemas,
    editedCells,
    newRows,
    updateEditedCell,
    updateNewRowValue
  });

  if (isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.loadingSpinner}></div>
        <p>Loading table data...</p>
      </div>
    );
  }

  console.log('ContentView render condition check:', {
    tableData,
    hasTableData: !!tableData,
    hasRows: tableData?.rows,
    rowsLength: tableData?.rows?.length,
    shouldShowEmpty: !tableData || !tableData.rows || tableData.rows.length === 0
  });

  if (!tableData || !tableData.rows || tableData.rows.length === 0) {
    console.log('ContentView: Showing empty state');
    return (
      <div className={styles.emptyState}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="9" x2="9" y2="21" stroke="currentColor" strokeWidth="1.5" />
          <line x1="15" y1="9" x2="15" y2="21" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <h3>No data found</h3>
        <p>This table appears to be empty or the data could not be loaded.</p>
      </div>
    );
  }

  console.log('ContentView: Showing table content with data:', tableData);

  return (
    <div className={styles.contentView}>
      {/* Action Toolbar */}
      {hasChanges && (
        <div className={styles.actionToolbar}>
          <div className={styles.actionButtons}>
            <button
              onClick={handlePreviewChanges}
              className={`${styles.button} ${styles.previewButton}`}
              disabled={!hasChanges}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              Preview Changes
            </button>

            <button
              onClick={executeTableChanges}
              className={`${styles.button} ${styles.applyButton}`}
              disabled={!hasChanges}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Apply Changes
            </button>

            <button
              onClick={discardChanges}
              className={`${styles.button} ${styles.discardButton}`}
              disabled={!hasChanges}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Discard
            </button>
          </div>

          <button
            onClick={addNewRow}
            className={`${styles.button} ${styles.addRowButton}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Add Row
          </button>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && (
        <div className={styles.previewModal}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h3>Preview Changes</h3>
              <button
                onClick={() => setShowPreview(false)}
                className={styles.closeButton}
              >
                ×
              </button>
            </div>

            <div className={styles.modalBody}>
              <p>The following SQL queries will be executed:</p>
              <div className={styles.queryList}>
                {previewQueries.map((query, index) => (
                  <div key={index} className={styles.queryItem}>
                    <code>{query}</code>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                onClick={() => setShowPreview(false)}
                className={`${styles.button} ${styles.cancelButton}`}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowPreview(false);
                  executeTableChanges();
                }}
                className={`${styles.button} ${styles.confirmButton}`}
              >
                Execute
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AG-Grid Table */}
      <div className={styles.tableContainer}>
        <div className="ag-theme-custom" style={{ height: '100%', width: '100%', minHeight: '400px', display: 'flex', flexDirection: 'column' }}>
          <AgGridReact
            ref={undefined}
            theme="legacy"
            {...gridConfig}
          />
        </div>
      </div>
    </div>
  );
};

export default ContentView;