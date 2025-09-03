// import { useState, useEffect } from 'react';
// import { getCurrentWindow } from '@tauri-apps/api/window';
import styles from './TitleBar.module.scss';

const WindowTitleBar = (props: { title: string }) => {
  return (
    <div className={styles.titlebar} data-tauri-drag-region>
      <span className={styles.appTitle}>{props.title}</span>
    </div>
  );
};

export default WindowTitleBar;