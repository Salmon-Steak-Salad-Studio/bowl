import { useState, useEffect } from "react";
import { platform } from "@tauri-apps/plugin-os";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Sidebar from "./components/sidebar/Sidebar";
import { DatabaseConnection, ConnectionFormData } from "./types/database";
import styles from "./App.module.scss";
import WindowTitleBar from "./windows/connection/components/titlebar/TitleBar";

function App() {
  const [connections, setConnections] = useState<DatabaseConnection[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(null);


  useEffect(() => {
    // Set platform data attribute for platform-specific styling
    const setPlatform = async () => {
      const currentPlatform = await platform();
      document.body.setAttribute('data-platform', currentPlatform);
    };
    setPlatform();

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
    }
  };

  const activeConnection = connections.find(c => c.id === activeConnectionId);

  return (
    <>
      <WindowTitleBar title="Bowl" />
      <Sidebar
        connections={connections}
        activeConnectionId={activeConnectionId}
        onConnectionSelect={handleConnectionSelect}
        onAddConnection={handleAddConnection}
      />


      {/* <TitleBar /> */}
      <main className={styles.container}>
        {activeConnection ? (
          <div className={styles.connectionDetails}>
            <h1>🗄️ {activeConnection.name}</h1>
            <div className={styles.connectionInfo}>
              <p><strong>Type:</strong> {activeConnection.type.toUpperCase()}</p>
              <p><strong>Host:</strong> {activeConnection.host || 'N/A'}</p>
              <p><strong>Database:</strong> {activeConnection.database || 'N/A'}</p>
              <p><strong>Status:</strong> <span className={styles.statusConnected}>● Connected</span></p>
            </div>
            <div className={styles.queryArea}>
              <h2>Query Editor</h2>
              <textarea
                className={styles.queryEditor}
                placeholder="Enter your SQL query here..."
                rows={10}
              />
              <button className={styles.btnExecute}>Execute Query</button>
            </div>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h1>Welcome to SQL Explorer</h1>
            <p>Click the + button in the sidebar to add your first database connection</p>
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
    </>
  );
}

export default App;