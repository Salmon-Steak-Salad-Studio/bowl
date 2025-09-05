import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Sidebar from "./components/sidebar/Sidebar";
import { LayoutFactory } from "./components/database-layouts/LayoutFactory";
import StatusBar from "./components/status-bar/StatusBar";
import CommandMenu from "./components/command-menu/CommandMenu";
import { DatabaseConnection, ConnectionFormData } from "./types/database";
import { useStatus } from "./stores/statusStore";
import { useThemeStore, applyTheme } from "./stores/themeStore";
import styles from "./App.module.scss";
import WindowTitleBar from "./components/titlebar/TitleBar";
import "./styles/theme.css";
import ThemeSwitcher from "./components/theme-switcher/ThemeSwitcher";
import { TiMediaEject } from "react-icons/ti";
import Button from "./components/button/Button";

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
        <Button icon={<img src={"/src/assets/icon_bowl.png"} alt="Bowl" />} onClick={() => { }} />
        {/* <Button icon={<TiMediaEject size={20} />} onClick={() => { }} /> */}
        <CommandMenu />
        <ThemeSwitcher />
      </WindowTitleBar>
      <Sidebar
        connections={connections}
        activeConnectionId={activeConnectionId}
        onConnectionSelect={handleConnectionSelect}
        onAddConnection={handleAddConnection}
      />

      <main className={styles.container}>
        {activeConnection ? (
          LayoutFactory.createLayout({
            connection: activeConnection,
            onDisconnect: () => setActiveConnectionId(null)
          })
        ) : (
          <div className={styles.emptyState}>

          </div>
        )}
        <StatusBar />
      </main>
    </>
  );
}

export default App;