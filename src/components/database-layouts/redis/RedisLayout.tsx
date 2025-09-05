import React from 'react';
import { DatabaseLayoutProps } from '../base/types';
import { FiDatabase } from 'react-icons/fi';
import styles from './RedisLayout.module.scss';

const RedisLayout: React.FC<DatabaseLayoutProps> = ({ connection }) => {
  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem'
    }}>
      <div style={{ fontSize: '64px', color: '#dc382d', marginBottom: '1rem' }}>
        <FiDatabase />
      </div>
      <h2 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
        Redis Layout
      </h2>
      <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>
        Redis layout is coming soon. Currently connected to: {connection.name}
      </p>
    </div>
  );
};

export default RedisLayout;