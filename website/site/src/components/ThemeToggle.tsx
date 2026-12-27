import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';
const STORAGE_KEY = 'hm_theme';

/** The choice of the visitor, or null while the site follows the browser. */
function savedTheme(): Theme | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // localStorage may be blocked
  }
  return null;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  const apply = (next: Theme) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.dispatchEvent(new CustomEvent<Theme>('hm-theme-change', { detail: next }));
  };

  useEffect(() => {
    // The script in the page head sets the theme before anything is drawn. This keeps the button and later changes in step.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      const next = savedTheme() ?? (mq.matches ? 'dark' : 'light');
      if (next === document.documentElement.dataset.theme) setTheme(next);
      else apply(next);
    };
    follow();
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, []);

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    apply(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // localStorage may be blocked
    }
  };

  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className="hm-icon-btn"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
    >
      {theme === 'dark' ? <Sun size={16} strokeWidth={2} aria-hidden="true" /> : <Moon size={16} strokeWidth={2} aria-hidden="true" />}
    </button>
  );
}
