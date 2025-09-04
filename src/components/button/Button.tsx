import React from 'react';
import styles from './Button.module.scss';

interface ButtonProps {
  onClick: () => void;
  icon: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({ onClick, icon }) => {
  return (
    <button
      className={styles.button}
      onClick={onClick}
    >
      <span className={styles.icon}>{icon}</span>
    </button>
  );
};

export default Button;