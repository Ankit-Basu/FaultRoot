import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const root = document.documentElement;

// The class on <html> is the only place the theme is kept. The script in index.html sets it before
// the first paint, from the saved choice or the system setting.
const read = (): Theme => (root.classList.contains('dark') ? 'dark' : 'light');

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read);
  const toggleTheme = () => {
    const next: Theme = read() === 'dark' ? 'light' : 'dark';
    root.classList.toggle('dark', next === 'dark');
    localStorage.setItem('theme', next);
  };
  return { theme, toggleTheme };
}
