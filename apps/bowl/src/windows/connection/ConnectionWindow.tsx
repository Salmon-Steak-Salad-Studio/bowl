import React, { useState, useEffect } from 'react';
import { DatabaseType, ConnectionFormData, DEFAULT_PORTS } from '../../types/database';
import { parseDatabaseUrl, buildDatabaseUrl } from '../../utils/databaseUrlParser';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { emit, once } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import styles from './ConnectionWindow.module.scss';
import WindowTitleBar from '../../components/titlebar/TitleBar';

const ConnectionWindow: React.FC = () => {
  const [formData, setFormData] = useState<ConnectionFormData>({
    name: '',
    type: 'postgresql',
    host: 'localhost',
    port: '5432',
    database: '',
    username: '',
    password: '',
    url: '',
    ssl: false
  });

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Drag region initialization
  useEffect(() => {
    // Listen for drag region init event from Rust
    once('drag-region-init', () => {
      console.log('Initializing drag region...');

      // Simulate click to activate drag region
      const titlebar = document.querySelector('[data-tauri-drag-region]') as HTMLElement;
      if (titlebar) {
        // Create and dispatch mouse events to activate drag region
        const mouseDown = new MouseEvent('mousedown', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: 100,
          clientY: 10
        });

        const mouseUp = new MouseEvent('mouseup', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: 100,
          clientY: 10
        });

        titlebar.dispatchEvent(mouseDown);
        setTimeout(() => {
          titlebar.dispatchEvent(mouseUp);
          console.log('Drag region activated');
        }, 10);
      }
    });
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const newValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

    setFormData((prev: ConnectionFormData) => {
      const updated = { ...prev, [name]: newValue };

      // Update URL when other fields change
      if (name !== 'url' && name !== 'name') {
        updated.url = buildDatabaseUrl(updated);
      }

      // Update port when database type changes
      if (name === 'type') {
        updated.port = DEFAULT_PORTS[value as DatabaseType].toString();
      }

      return updated;
    });
  };

  const handleUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text');
    const parsed = parseDatabaseUrl(pastedText);

    if (parsed) {
      e.preventDefault();
      setFormData((prev: ConnectionFormData) => ({
        ...prev,
        ...parsed,
        name: prev.name || `${parsed.type} - ${parsed.database || 'default'}`
      }));
      setTestResult({ success: true, message: 'URL parsed successfully!' });
      setTimeout(() => setTestResult(null), 3000);
    }
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    setFormData((prev: ConnectionFormData) => ({ ...prev, url }));

    // Try to parse the URL
    const parsed = parseDatabaseUrl(url);
    if (parsed) {
      setFormData((prev: ConnectionFormData) => ({
        ...prev,
        ...parsed,
        name: prev.name || `${parsed.type} - ${parsed.database || 'default'}`
      }));
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      // Build database URL for testing
      const testUrl = formData.url || buildDatabaseUrl(formData);
      
      const result = await invoke<string>('test_database_connection', {
        databaseUrl: testUrl
      });

      setTestResult({
        success: true,
        message: result
      });
    } catch (error) {
      setTestResult({
        success: false,
        message: typeof error === 'string' ? error : 'Failed to connect. Please check your credentials.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleClose = async () => {
    try {
      const currentWindow = getCurrentWebviewWindow();
      await currentWindow.close();
    } catch (error) {
      console.error('Failed to close window:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.type) {
      // Emit event to main window with the connection data
      await emit('new-connection', formData);
      await handleClose();
    }
  };

  return (
    <div className={styles.windowContainer}>
      <WindowTitleBar title="Add Database Connection" />

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.formGroup}>
          <label htmlFor="name">Connection Name *</label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleInputChange}
            placeholder="My Database"
            required
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="url">Database URL</label>
          <input
            type="text"
            id="url"
            name="url"
            value={formData.url}
            onChange={handleUrlChange}
            onPaste={handleUrlPaste}
            placeholder="postgresql://user:pass@localhost:5432/dbname"
            className={styles.urlInput}
          />
          <small>Paste a connection string to auto-fill fields</small>
        </div>

        <div className={styles.separator}>
          <span>OR</span>
        </div>

        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label htmlFor="type">Database Type *</label>
            <select
              id="type"
              name="type"
              value={formData.type}
              onChange={handleInputChange}
              required
            >
              <option value="postgresql">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="sqlite">SQLite</option>
              <option value="mongodb">MongoDB</option>
              <option value="redis">Redis</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="host">Host</label>
            <input
              type="text"
              id="host"
              name="host"
              value={formData.host}
              onChange={handleInputChange}
              placeholder="localhost"
              disabled={formData.type === 'sqlite'}
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="port">Port</label>
            <input
              type="text"
              id="port"
              name="port"
              value={formData.port}
              onChange={handleInputChange}
              placeholder={DEFAULT_PORTS[formData.type].toString()}
              disabled={formData.type === 'sqlite'}
            />
          </div>
        </div>

        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label htmlFor="database">Database {formData.type === 'sqlite' ? 'Path' : 'Name'}</label>
            <input
              type="text"
              id="database"
              name="database"
              value={formData.database}
              onChange={handleInputChange}
              placeholder={formData.type === 'sqlite' ? '/path/to/database.db' : 'mydb'}
            />
          </div>
        </div>

        {formData.type !== 'sqlite' && (
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="username">Username</label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                placeholder="user"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="••••••••"
              />
            </div>
          </div>
        )}

        <div className={`${styles.formGroup} ${styles.checkboxGroup}`}>
          <label>
            <input
              type="checkbox"
              name="ssl"
              checked={formData.ssl}
              onChange={handleInputChange}
              disabled={formData.type === 'sqlite'}
            />
            Use SSL
          </label>
        </div>

        {testResult && (
          <div className={`${styles.testResult} ${testResult.success ? styles.success : styles.error}`}>
            {testResult.message}
          </div>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnTest}
            onClick={handleTestConnection}
            disabled={isTesting || !formData.type}
          >
            {isTesting ? 'Testing...' : 'Test Connection'}
          </button>
          <div className={styles.actionButtons}>
            <button type="button" className={styles.btnCancel} onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className={styles.btnSave} disabled={!formData.name}>
              Save Connection
            </button>
          </div>
        </div>
      </form>
    </div >
  );
};

export default ConnectionWindow;