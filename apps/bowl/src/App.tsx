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
    // Load saved connections from Tauri storage
    const loadConnections = async () => {
      try {
        const savedConnections = await invoke('load_connections_from_storage');
        setConnections(savedConnections as DatabaseConnection[]);
      } catch (error) {
        console.error('Failed to load connections:', error);
      }
    };

    loadConnections();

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

  const handleSaveConnection = async (formData: ConnectionFormData) => {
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
      createdAt: new Date(),
      isConnected: false
    };

    try {
      const updatedConnections = await invoke('save_connection_to_storage', {
        connection: newConnection
      }) as DatabaseConnection[];
      setConnections(updatedConnections);
      setActiveConnectionId(newConnection.id);
    } catch (error) {
      console.error('Failed to save connection:', error);
      status.setError(`Failed to save connection: ${error}`);
    }
  };

  const handleConnectionSelect = async (id: string) => {
    const connection = connections.find(c => c.id === id);
    if (!connection) return;

    // If selecting the same connection, just update UI state without reconnecting
    if (activeConnectionId === id) {
      return;
    }

    try {
      // Disconnect previous connection if exists
      if (activeConnectionId && activeConnectionId !== id) {
        try {
          await invoke('disconnect_database', {
            connectionId: activeConnectionId
          });
          await invoke('update_connection_status', {
            connectionId: activeConnectionId,
            isConnected: false
          });
        } catch (error) {
          console.warn('Failed to disconnect previous connection:', error);
        }
      }

      // Set new active connection
      setActiveConnectionId(id);

      // Update connection status to connected
      const updatedConnections = await invoke('update_connection_status', {
        connectionId: id,
        isConnected: true
      }) as DatabaseConnection[];
      setConnections(updatedConnections);
      status.setInfo(`Connected to ${connection.name}`);
    } catch (error) {
      console.error('Failed to update connection status:', error);
      status.setError(`Failed to connect to ${connection.name}`);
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
            onDisconnect: async () => {
              try {
                // Update connection status to disconnected
                const updatedConnections = await invoke('update_connection_status', {
                  connectionId: activeConnectionId,
                  isConnected: false
                }) as DatabaseConnection[];
                setConnections(updatedConnections);
                setActiveConnectionId(null);
              } catch (error) {
                console.error('Failed to update connection status:', error);
                setActiveConnectionId(null);
              }
            }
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