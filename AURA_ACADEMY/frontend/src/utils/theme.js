// Light / dark theme. Importing this file applies the saved theme straight away.
const KEY = 'aura-theme';

export const getTheme = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage not available */
  }
  return 'dark';
};

export const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
};

export const setTheme = (theme) => {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignore */
  }
  applyTheme(theme);
};

applyTheme(getTheme());
