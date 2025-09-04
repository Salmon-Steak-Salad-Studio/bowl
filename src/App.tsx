import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Sidebar from "./components/sidebar/Sidebar";
import DatabaseExplorer from "./components/DatabaseExplorer/DatabaseExplorer";
import StatusBar from "./components/StatusBar/StatusBar";
import CommandMenu from "./components/CommandMenu/CommandMenu";
import { DatabaseConnection, ConnectionFormData } from "./types/database";
import { useStatus } from "./stores/statusStore";
import { useThemeStore, applyTheme } from "./stores/themeStore";
import styles from "./App.module.scss";
import WindowTitleBar from "./components/titlebar/TitleBar";
import "./styles/theme.css";
import ThemeSwitcher from "./components/ThemeSwitcher/ThemeSwitcher";

function App() {
  const [connections, setConnections] = useState<DatabaseConnection[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(null);
  const status = useStatus();
  const { colors } = useThemeStore();

  useEffect(() => {
    // Apply theme on mount and when it changes
    applyTheme(colors);
  }, [colors]);

  useEffect(() => {
    // Load saved connections from localStorage
    const savedConnections = localStorage.getItem('dbConnections');
    if (savedConnections) {
      setConnections(JSON.parse(savedConnections));
    }

    // Listen for new connection events from the connection window
    const unlisten = listen<ConnectionFormData>('new-connection', (event) => {
      handleSaveConnection(event.payload);
    });

    return () => {
      unlisten.then(fn => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddConnection = async () => {
    try {
      // Call Rust command to open connection window
      await invoke('open_connection_window');
    } catch (error) {
      console.error('Failed to open connection window:', error);
    }
  };

  const handleSaveConnection = (formData: ConnectionFormData) => {
    const newConnection: DatabaseConnection = {
      id: Date.now().toString(),
      name: formData.name,
      type: formData.type,
      host: formData.host,
      port: parseInt(formData.port) || undefined,
      database: formData.database,
      username: formData.username,
      password: formData.password,
      url: formData.url,
      ssl: formData.ssl,
      createdAt: new Date()
    };

    const updatedConnections = [...connections, newConnection];
    setConnections(updatedConnections);
    localStorage.setItem('dbConnections', JSON.stringify(updatedConnections));
    setActiveConnectionId(newConnection.id);
  };

  const handleConnectionSelect = (id: string) => {
    setActiveConnectionId(id);
    const connection = connections.find(c => c.id === id);
    if (connection) {
      connection.lastConnected = new Date();
      const updatedConnections = [...connections];
      setConnections(updatedConnections);
      localStorage.setItem('dbConnections', JSON.stringify(updatedConnections));
      status.setInfo(`Connected to ${connection.name}`);
    }
  };

  const activeConnection = connections.find(c => c.id === activeConnectionId);

  return (
    <>
      <WindowTitleBar title="">
        <CommandMenu />
        <ThemeSwitcher />
      </WindowTitleBar>
      <Sidebar
        connections={connections}
        activeConnectionId={activeConnectionId}
        onConnectionSelect={handleConnectionSelect}
        onAddConnection={handleAddConnection}
      />


      {/* <TitleBar /> */}
      <main className={styles.container}>
        {activeConnection ? (
          <DatabaseExplorer
            connection={activeConnection}
          />
        ) : (
          <div className={styles.emptyState}>
            <h1>Welcome to Bowl</h1>
            <p>Click the + button in the sidebar to add your first database connection</p>
            <p style={{ marginTop: '8px', fontSize: '14px', color: 'var(--text-tertiary)' }}>Press ⌘K to open the command palette</p>
            <div className={styles.features}>
              <div className={styles.feature}>
                <span className={styles.featureIcon}>🔗</span>
                <h3>Multiple Connections</h3>
                <p>Connect to PostgreSQL, MySQL, SQLite, MongoDB, and Redis</p>
              </div>
              <div className={styles.feature}>
                <span className={styles.featureIcon}>📝</span>
                <h3>Query Editor</h3>
                <p>Write and execute queries with syntax highlighting</p>
              </div>
              <div className={styles.feature}>
                <span className={styles.featureIcon}>📊</span>
                <h3>Data Visualization</h3>
                <p>View results in tables and charts</p>
              </div>
            </div>
          </div>
        )}
      </main>
      <StatusBar />
    </>
  );
}

export default App;