import { useState } from 'react';
import { Button, ThemeSwitcher } from '@bowl-mono/ui';
import './App.css';

function App() {
  const [repo, setRepo] = useState<string>('');

  return (
    <div className="app">
      <div className="titlebar">
        <h1>Chopstick</h1>
        <ThemeSwitcher />
      </div>
      
      <div className="sidebar">
        <h2>Repositories</h2>
        <Button onClick={() => console.log('Add repository')}>
          Add Repository
        </Button>
      </div>

      <main className="main-content">
        <div className="welcome">
          <h2>Welcome to Chopstick</h2>
          <p>A Git management tool with the same design system as Bowl.</p>
          {repo ? (
            <div>
              <h3>Repository: {repo}</h3>
              {/* Git operations will go here */}
            </div>
          ) : (
            <p>Select or add a repository to get started.</p>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;