import React from 'react';
import { useStatusStore } from '../../stores/statusStore';
import ThemeSwitcher from '../ThemeSwitcher/ThemeSwitcher';
import styles from './StatusBar.module.scss';

const StatusBar: React.FC = () => {
  const { message, type } = useStatusStore();

  return (
    <div className={`${styles.statusBar} ${styles[type]}`}>
      <span className={styles.message}>{message}</span>
      <div className={styles.actions}>
        {/* <ThemeSwitcher /> */}
      </div>
    </div>
  );
};

export default StatusBar;