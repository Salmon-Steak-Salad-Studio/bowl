import React from 'react';
import { useThemeStore, ThemeMode } from '../../stores/themeStore';
import styles from './ThemeSwitcher.module.scss';

const ThemeSwitcher: React.FC = () => {
  const { theme, setTheme } = useThemeStore();

  const themes: ThemeMode[] = ['slack-dark', 'slack-light', 'dark', 'light'];
  
  const toggleTheme = () => {
    const currentIndex = themes.indexOf(theme);
    const nextIndex = (currentIndex + 1) % themes.length;
    setTheme(themes[nextIndex]);
  };

  const getThemeIcon = () => {
    switch (theme) {
      case 'slack-dark':
        return '🌙';
      case 'slack-light':
        return '☀️';
      case 'dark':
        return '🌚';
      case 'light':
        return '🌞';
      default:
        return '🌙';
    }
  };

  const getThemeLabel = () => {
    switch (theme) {
      case 'slack-dark':
        return 'Slack Dark';
      case 'slack-light':
        return 'Slack Light';
      case 'dark':
        return 'Dark';
      case 'light':
        return 'Light';
      default:
        return 'Theme';
    }
  };

  return (
    <button
      className={styles.themeToggle}
      onClick={toggleTheme}
      aria-label={`Current theme: ${getThemeLabel()}. Click to toggle theme`}
      title={`Current: ${getThemeLabel()} (Click to toggle)`}
    >
      <span className={styles.icon}>{getThemeIcon()}</span>
      <span className={styles.label}>{getThemeLabel()}</span>
    </button>
  );
};

export default ThemeSwitcher;