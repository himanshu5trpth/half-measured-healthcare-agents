import { useCallback, useEffect, useState } from 'react';

export type Mode = 'concise' | 'verbose';

const STORAGE_KEY = 'hm_mode';
export const MODE_EVENT = 'hm-mode-change';

function parseMode(raw: string | null | undefined): Mode | null {
  if (raw === 'verbose') return 'verbose';
  if (raw === 'concise') return 'concise';
  return null;
}

/** Read current mode: URL query ?mode= takes priority, then localStorage, then 'concise'. */
export function getMode(): Mode {
  if (typeof window === 'undefined') return 'concise';

  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = parseMode(params.get('mode'));
    if (fromUrl) return fromUrl;
  } catch {
    // Ignore malformed URLs
  }

  try {
    const fromStorage = parseMode(window.localStorage.getItem(STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {
    // localStorage may be blocked (SecurityError)
  }

  return 'concise';
}

/** Update mode in localStorage (safe), URL query param, document attribute, and dispatch event. */
export function setMode(nextMode: Mode): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(STORAGE_KEY, nextMode);
  } catch {
    // localStorage may be blocked
  }

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', nextMode);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history errors in restricted contexts
  }

  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.mode = nextMode;
  }

  window.dispatchEvent(new CustomEvent<Mode>(MODE_EVENT, { detail: nextMode }));
}

/** Append ?mode=<mode> to internal hrefs so mode stays when switching tabs. */
export function withModeParam(href: string, mode: Mode): string {
  if (!href || /^(https?:|mailto:|tel:|#)/i.test(href)) return href;
  const hashIndex = href.indexOf('#');
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : '';
  const beforeHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
  const queryIndex = beforeHash.indexOf('?');
  const path = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const params = new URLSearchParams(queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '');
  if (mode === 'verbose') {
    params.set('mode', 'verbose');
  } else {
    params.delete('mode');
  }
  const qs = params.toString();
  return `${path}${qs ? `?${qs}` : ''}${hash}`;
}

/** React hook synced across tabs/components via CustomEvent('hm-mode-change'). */
export function useMode(): [Mode, (m: Mode) => void] {
  const [mode, setModeState] = useState<Mode>('concise');

  useEffect(() => {
    const current = getMode();
    setModeState(current);
    document.documentElement.dataset.mode = current;

    const onModeChange = (ev: Event) => {
      const detail = (ev as CustomEvent<Mode>).detail;
      const next = parseMode(detail) ?? getMode();
      setModeState(next);
    };

    const onPopState = () => {
      const next = getMode();
      setModeState(next);
      document.documentElement.dataset.mode = next;
    };

    window.addEventListener(MODE_EVENT, onModeChange);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener(MODE_EVENT, onModeChange);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const update = useCallback((m: Mode) => {
    setModeState(m);
    setMode(m);
  }, []);

  return [mode, update];
}
