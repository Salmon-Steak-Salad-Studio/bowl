import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import ConnectionWindow from './ConnectionWindow';
import { useThemeStore, applyTheme } from '../../stores/themeStore';
import { usePlatform } from '../../hooks/usePlatform';
import '../../styles/theme.css';

const AppWrapper = () => {
  const { colors, theme } = useThemeStore();
  
  // Use custom hook for platform detection
  usePlatform();

  useEffect(() => {
    // Apply theme on mount and when it changes
    applyTheme(colors);
    // Set theme data attribute for CSS
    document.body.setAttribute('data-theme', theme);
  }, [colors, theme]);

  return <ConnectionWindow />;
};

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppWrapper />
  </React.StrictMode>
);