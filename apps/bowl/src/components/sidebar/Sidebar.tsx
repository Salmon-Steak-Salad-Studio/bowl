import { SiMongodb, SiMysql, SiPostgresql, SiRedis, SiSqlite } from 'react-icons/si';
import { DatabaseConnection, DatabaseType } from '@/types/database';
import styles from './Sidebar.module.scss';


export const DATABASE_ICONS: Record<DatabaseType, React.ReactNode> = {
  postgresql: <SiPostgresql size={28} />,
  mysql: <SiMysql size={28} />,
  sqlite: <SiSqlite size={28} />,
  mongodb: <SiMongodb size={28} />,
  redis: <SiRedis size={28} />
};

interface SidebarProps {
  connections: DatabaseConnection[];
  activeConnectionId: string | null;
  onConnectionSelect: (id: string) => void;
  onAddConnection: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  connections,
  activeConnectionId,
  onConnectionSelect,
  onAddConnection
}) => {
  return (
    <div className={styles.sidebar}>
      <div className={styles.header}>
        <button
          className={styles.connectionTab}
          onClick={onAddConnection}
          title="Add new connection"
        >
          <span className={styles.btnIcon}>+</span>
        </button>
      </div>

      <div className={styles.connections}>
        {connections.map((connection) => (
          <button
            key={connection.id}
            className={`${styles.connectionTab} ${activeConnectionId === connection.id ? styles.active : ''} ${connection.isConnected === false ? styles.disconnected : ''}`}
            onClick={() => onConnectionSelect(connection.id)}
            title={connection.name}
          >
            <span className={styles.connectionIcon}>
              {DATABASE_ICONS[connection.type]}
            </span>
            <span className={styles.indicator}></span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Sidebar;