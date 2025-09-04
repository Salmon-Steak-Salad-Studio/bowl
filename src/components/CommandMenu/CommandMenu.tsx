import React, { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useThemeStore } from '../../stores/themeStore';
import { useStatus } from '../../stores/statusStore';
import styles from './CommandMenu.module.scss';
import { invoke } from '@tauri-apps/api/core';

const CommandMenu: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useThemeStore();
  const status = useStatus();

  // Toggle the menu when ⌘K is pressed
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  const runCommand = React.useCallback((command: () => void) => {
    setOpen(false);
    command();
  }, []);

  return (
    <>
      {/* Header search bar - always visible */}
      <div
        className={styles.headerSearchBar}
        onClick={() => setOpen(true)}
      >
        <span className={styles.searchIcon}>🔍</span>
        <span className={styles.searchText}>Search commands...</span>
        <span className={styles.searchShortcut}>⌘K</span>
      </div>

      {/* Command palette dialog */}
      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        className={styles.commandDialog}
        label="Global Command Menu"
      >
        <Command.Input
          className={styles.commandInput}
          placeholder="Type a command or search..."
        />

        <Command.List className={styles.commandList}>
          <Command.Empty className={styles.commandEmpty}>
            No results found.
          </Command.Empty>

          <Command.Group heading="Connections" className={styles.commandGroup}>
            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(async () => {
                // status.setInfo('Opening new connection...');
                // TODO: Trigger add connection
                await invoke('open_connection_window');
              })}
            >
              <span className={styles.commandIcon}>+</span>
              <span>New Connection</span>
              <span className={styles.commandShortcut}>⌘N</span>
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                status.setInfo('Disconnecting...');
                // TODO: Trigger disconnect
              })}
            >
              <span className={styles.commandIcon}>×</span>
              <span>Disconnect Current</span>
              <span className={styles.commandShortcut}>⌘D</span>
            </Command.Item>
          </Command.Group>

          <Command.Group heading="Theme" className={styles.commandGroup}>
            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                setTheme('modern-dark');
                status.setSuccess('Theme changed to Modern Dark');
              })}
            >
              <span className={styles.commandIcon}>🌙</span>
              <span>Modern Dark Theme</span>
              {theme === 'modern-dark' && <span className={styles.commandActive}>✓</span>}
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                setTheme('modern-light');
                status.setSuccess('Theme changed to Modern Light');
              })}
            >
              <span className={styles.commandIcon}>☀️</span>
              <span>Modern Light Theme</span>
              {theme === 'modern-light' && <span className={styles.commandActive}>✓</span>}
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                setTheme('dark');
                status.setSuccess('Theme changed to Classic Dark');
              })}
            >
              <span className={styles.commandIcon}>🌚</span>
              <span>Classic Dark Theme</span>
              {theme === 'dark' && <span className={styles.commandActive}>✓</span>}
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                setTheme('light');
                status.setSuccess('Theme changed to Classic Light');
              })}
            >
              <span className={styles.commandIcon}>🌞</span>
              <span>Classic Light Theme</span>
              {theme === 'light' && <span className={styles.commandActive}>✓</span>}
            </Command.Item>
          </Command.Group>

          <Command.Group heading="View" className={styles.commandGroup}>
            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                status.setInfo('Refreshing tables...');
                // TODO: Refresh tables
              })}
            >
              <span className={styles.commandIcon}>↻</span>
              <span>Refresh Tables</span>
              <span className={styles.commandShortcut}>⌘R</span>
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                // TODO: Toggle sidebar
                status.setInfo('Toggle sidebar');
              })}
            >
              <span className={styles.commandIcon}>◧</span>
              <span>Toggle Sidebar</span>
              <span className={styles.commandShortcut}>⌘B</span>
            </Command.Item>
          </Command.Group>

          <Command.Group heading="Help" className={styles.commandGroup}>
            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                window.open('https://github.com/yourusername/bowl', '_blank');
              })}
            >
              <span className={styles.commandIcon}>📚</span>
              <span>Documentation</span>
            </Command.Item>

            <Command.Item
              className={styles.commandItem}
              onSelect={() => runCommand(() => {
                status.setInfo('Bowl v1.0.0');
              })}
            >
              <span className={styles.commandIcon}>ℹ️</span>
              <span>About Bowl</span>
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command.Dialog>
    </>
  );
};

export default CommandMenu;