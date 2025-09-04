import { ReactNode } from 'react';
import styles from './TitleBar.module.scss';

interface WindowTitleBarProps {
  title?: string;
  children?: ReactNode;
}

const WindowTitleBar = ({ title = '', children }: WindowTitleBarProps) => {
  return (
    <div className={styles.titlebar} data-tauri-drag-region>
      {title && <span className={styles.appTitle}>{title}</span>}
      {children && <div className={styles.titlebarContent} data-tauri-drag-region>{children}</div>}
    </div>
  );
};

export default WindowTitleBar;