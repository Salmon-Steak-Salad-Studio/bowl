import { DatabaseConnection, DATABASE_ICONS } from '../../types/database';
import styles from './Sidebar.module.scss';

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
          className={styles.addConnectionBtn}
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
            className={`${styles.connectionTab} ${activeConnectionId === connection.id ? styles.active : ''}`}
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