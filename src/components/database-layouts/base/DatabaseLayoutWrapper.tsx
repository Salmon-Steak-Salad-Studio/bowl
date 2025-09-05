import React, { ReactNode } from 'react';
import styles from './DatabaseLayout.module.scss';
import { DatabaseConnection } from '../../../types/database';
import { UseDatabaseLayoutReturn } from '../../../hooks/useDatabaseLayout';

export interface DatabaseLayoutWrapperProps {
  connection: DatabaseConnection;
  layout: UseDatabaseLayoutReturn;
  toolbar: ReactNode;
  sidebar: ReactNode;
  mainView: ReactNode;
  statusBar?: ReactNode;
  contextMenu?: ReactNode;
  floatingActions?: ReactNode;
}

export const DatabaseLayoutWrapper: React.FC<DatabaseLayoutWrapperProps> = ({
  connection,
  layout,
  toolbar,
  sidebar,
  mainView,
  statusBar,
  contextMenu,
  floatingActions
}) => {
  const {
    sidebarWidth,
    containerRef,
    sidebarRef,
    mainViewRef,
    dividerRef,
    handleMouseDown
  } = layout;

  const getDatabaseType = () => {
    return connection.type || 'unknown';
  };

  return (
    <div className={styles.databaseLayout} data-database={getDatabaseType()}>
      {/* Toolbar */}
      <div className={styles.toolbar}>
        {toolbar}
      </div>

      {/* Main Content Area */}
      <div className={styles.layoutBody} ref={containerRef}>
        {/* Sidebar */}
        <div
          ref={sidebarRef}
          className={styles.sidebar}
          style={{ width: `${sidebarWidth}px` }}
        >
          {sidebar}
        </div>

        {/* Divider */}
        <div
          ref={dividerRef}
          className={styles.divider}
          onMouseDown={handleMouseDown}
        >
          <div className={styles.dividerLine}></div>
        </div>

        {/* Main View */}
        <div
          ref={mainViewRef}
          className={styles.mainView}
          style={{ width: `calc(100% - ${sidebarWidth}px - 5px)` }}
        >
          {mainView}
        </div>
      </div>

      {/* Status Bar */}
      {statusBar && (
        <div className={styles.statusBar}>
          {statusBar}
        </div>
      )}

      {/* Context Menu */}
      {contextMenu}

      {/* Floating Actions */}
      {floatingActions}
    </div>
  );
};