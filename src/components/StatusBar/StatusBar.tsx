import React from 'react';
import styles from './StatusBar.module.scss';

interface StatusBarProps {
  message?: string;
}

const StatusBar: React.FC<StatusBarProps> = ({ message }) => {
  return (
    <div className={styles.statusBar}>
      <span className={styles.message}>{message || 'Ready'}</span>
    </div>
  );
};

export default StatusBar;