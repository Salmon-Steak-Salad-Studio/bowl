import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { FiEdit, FiSave, FiX, FiRefreshCw } from 'react-icons/fi';
import styles from './KeyValueViewer.module.scss';

interface KeyValueViewerProps {
  connectionId: string;
  keyName: string;
}

const KeyValueViewer: React.FC<KeyValueViewerProps> = ({ connectionId, keyName }) => {
  const [value, setValue] = useState<string>('');
  const [keyType, setKeyType] = useState<string>('');
  const [ttl, setTtl] = useState<number>(-1);
  const [editing, setEditing] = useState(false);
  const [editedValue, setEditedValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadKeyData();
  }, [connectionId, keyName]);

  const loadKeyData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await invoke<{value: string; type: string; ttl: number}>('redis_get_key', {
        connectionId,
        key: keyName,
      });
      
      setValue(data.value || '');
      setKeyType(data.type || 'string');
      setTtl(data.ttl || -1);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      await invoke('redis_set_key', {
        connectionId,
        key: keyName,
        value: editedValue,
      });
      setValue(editedValue);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleEdit = () => {
    setEditedValue(value);
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setEditedValue('');
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
        <div>Loading key data...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.error}>
        <strong>Error:</strong> {error}
      </div>
    );
  }

  return (
    <div className={styles.keyValueViewer}>
      <div className={styles.header}>
        <div className={styles.keyInfo}>
          <h3>{keyName}</h3>
          <span className={styles.keyType}>{keyType}</span>
          {ttl > 0 && <span className={styles.ttl}>TTL: {ttl}s</span>}
        </div>
        <div className={styles.actions}>
          {editing ? (
            <>
              <button
                className={styles.actionButton}
                onClick={handleSave}
                title="Save"
              >
                <FiSave />
                Save
              </button>
              <button
                className={styles.actionButton}
                onClick={handleCancel}
                title="Cancel"
              >
                <FiX />
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                className={styles.actionButton}
                onClick={handleEdit}
                title="Edit"
              >
                <FiEdit />
                Edit
              </button>
              <button
                className={styles.actionButton}
                onClick={loadKeyData}
                title="Refresh"
              >
                <FiRefreshCw />
                Refresh
              </button>
            </>
          )}
        </div>
      </div>
      
      <div className={styles.valueContainer}>
        {editing ? (
          <textarea
            className={styles.valueEditor}
            value={editedValue}
            onChange={(e) => setEditedValue(e.target.value)}
            spellCheck={false}
          />
        ) : (
          <pre className={styles.valueDisplay}>{value}</pre>
        )}
      </div>
    </div>
  );
};

export default KeyValueViewer;