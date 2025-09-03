// import { useState, useEffect } from 'react';
// import { getCurrentWindow } from '@tauri-apps/api/window';
import styles from './TitleBar.module.scss';

const TitleBar = () => {
  return (
    <div className={styles.titlebar}>
      <div className={styles.dragRegion} data-tauri-drag-region>
        <span className={styles.appTitle}>Bowl</span>
      </div>
    </div>
  );
};

export default TitleBar;