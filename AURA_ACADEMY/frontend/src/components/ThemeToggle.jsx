import { useState } from 'react';
import { getTheme, setTheme } from '../utils/theme';
import { Icon } from './NavIcons';

export default function ThemeToggle() {
  const [theme, setThemeState] = useState(getTheme());
  const next = theme === 'dark' ? 'light' : 'dark';

  const toggle = () => {
    setTheme(next);
    setThemeState(next);
  };

  return (
    <button
      type='button'
      className='btn-secondary'
      style={{ padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      <span className='hidden sm:inline'>{theme === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );
}
