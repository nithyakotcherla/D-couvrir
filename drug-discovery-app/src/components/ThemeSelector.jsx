import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const ThemeSelector = () => {
  const { theme, setTheme } = useTheme();

  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      background: 'var(--bg-card)',
      border: '1px solid var(--border-color)',
      borderRadius: '8px',
      padding: '2px',
      gap: '2px',
      opacity: 0,
    }}>
      <button
        type="button"
        onClick={() => setTheme('light')}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '6px',
          border: 'none',
          background: theme === 'light' ? 'var(--primary)' : 'transparent',
          color: theme === 'light' ? 'var(--bg-darker)' : 'var(--text-secondary)',
          cursor: 'pointer',
          fontSize: '0.8rem',
          fontWeight: '600',
          transition: 'all 0.2s'
        }}
      >
        <Sun size={14} />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '6px',
          border: 'none',
          background: theme === 'dark' ? 'var(--primary)' : 'transparent',
          color: theme === 'dark' ? 'var(--bg-darker)' : 'var(--text-secondary)',
          cursor: 'pointer',
          fontSize: '0.8rem',
          fontWeight: '600',
          transition: 'all 0.2s'
        }}
      >
        <Moon size={14} />
        <span>Dark</span>
      </button>
    </div>
  );
};

export default ThemeSelector;
