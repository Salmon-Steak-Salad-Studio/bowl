import React, { useState, useRef, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { FiTerminal } from 'react-icons/fi';
import styles from './CommandTerminal.module.scss';

interface CommandTerminalProps {
  connectionId: string;
}

interface CommandHistory {
  command: string;
  result: string;
  error?: boolean;
  timestamp: Date;
}

const CommandTerminal: React.FC<CommandTerminalProps> = ({ connectionId }) => {
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<CommandHistory[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [executing, setExecuting] = useState(false);
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [history]);

  const executeCommand = async () => {
    if (!command.trim() || executing) return;
    
    setExecuting(true);
    const startTime = Date.now();
    
    try {
      const result = await invoke('redis_execute_command', {
        connectionId,
        command: command.trim(),
      });
      
      setHistory(prev => [...prev, {
        command: command.trim(),
        result: result as string,
        timestamp: new Date(),
      }]);
    } catch (err) {
      setHistory(prev => [...prev, {
        command: command.trim(),
        result: err instanceof Error ? err.message : String(err),
        error: true,
        timestamp: new Date(),
      }]);
    } finally {
      setCommand('');
      setHistoryIndex(-1);
      setExecuting(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      executeCommand();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const commands = history.filter(h => !h.error).map(h => h.command);
      if (commands.length > 0) {
        const newIndex = historyIndex === -1 ? commands.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(newIndex);
        setCommand(commands[newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const commands = history.filter(h => !h.error).map(h => h.command);
      if (historyIndex !== -1) {
        const newIndex = Math.min(commands.length - 1, historyIndex + 1);
        if (newIndex === commands.length - 1) {
          setHistoryIndex(-1);
          setCommand('');
        } else {
          setHistoryIndex(newIndex);
          setCommand(commands[newIndex]);
        }
      }
    }
  };

  return (
    <div className={styles.commandTerminal}>
      <div className={styles.header}>
        <FiTerminal />
        <h3>Redis Command Terminal</h3>
      </div>
      
      <div className={styles.terminal} ref={terminalRef}>
        {history.map((entry, idx) => (
          <div key={idx} className={styles.entry}>
            <div className={styles.command}>
              <span className={styles.prompt}>redis&gt;</span>
              <span>{entry.command}</span>
            </div>
            <div className={`${styles.result} ${entry.error ? styles.error : ''}`}>
              {entry.result}
            </div>
          </div>
        ))}
        
        {executing && (
          <div className={styles.executing}>Executing...</div>
        )}
      </div>
      
      <div className={styles.inputContainer}>
        <span className={styles.prompt}>redis&gt;</span>
        <input
          ref={inputRef}
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter Redis command..."
          disabled={executing}
          className={styles.input}
          autoFocus
        />
      </div>
    </div>
  );
};

export default CommandTerminal;