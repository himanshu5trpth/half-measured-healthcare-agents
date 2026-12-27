import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMode, MODE_EVENT, setMode, withModeParam } from './mode';

function createMockWindow(search = '', throwOnStorage = false) {
  const store = new Map<string, string>();
  const listeners = new Map<string, EventListener[]>();

  const localStorage = {
    getItem(key: string) {
      if (throwOnStorage) throw new DOMException('Blocked', 'SecurityError');
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (throwOnStorage) throw new DOMException('Blocked', 'SecurityError');
      store.set(key, value);
    },
    removeItem(key: string) {
      if (throwOnStorage) throw new DOMException('Blocked', 'SecurityError');
      store.delete(key);
    },
  };

  let currentUrl = `http://localhost:4321/half-measured-healthcare-agents/${search}`;
  const location = {
    get href() {
      return currentUrl;
    },
    get search() {
      return new URL(currentUrl).search;
    },
    get pathname() {
      return new URL(currentUrl).pathname;
    },
    get hash() {
      return new URL(currentUrl).hash;
    },
  };

  const history = {
    state: null as unknown,
    replaceState(_state: unknown, _title: string, url: string) {
      currentUrl = new URL(url, currentUrl).href;
    },
  };

  const mockWindow = {
    location,
    localStorage,
    history,
    addEventListener(name: string, fn: EventListener) {
      const list = listeners.get(name) ?? [];
      list.push(fn);
      listeners.set(name, list);
    },
    removeEventListener(name: string, fn: EventListener) {
      const list = listeners.get(name) ?? [];
      listeners.set(
        name,
        list.filter((l) => l !== fn)
      );
    },
    dispatchEvent(ev: Event) {
      for (const fn of listeners.get(ev.type) ?? []) fn(ev);
      return true;
    },
  };

  const mockDocument = {
    documentElement: {
      dataset: {} as Record<string, string>,
    },
  };

  vi.stubGlobal('window', mockWindow);
  vi.stubGlobal('document', mockDocument);

  return { mockWindow, mockDocument, store };
}

describe('mode helper', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to simple when URL and storage are empty', () => {
    createMockWindow('');
    expect(getMode()).toBe('concise');
  });

  it('reads ?mode=verbose before localStorage', () => {
    const { store } = createMockWindow('?mode=verbose');
    store.set('hm_mode', 'concise');
    expect(getMode()).toBe('verbose');
  });

  it('syncs setMode to URL, localStorage, dataset, and dispatches hm-mode-change', () => {
    const { mockWindow, mockDocument, store } = createMockWindow('?study=207#top');
    const seen: string[] = [];
    mockWindow.addEventListener(MODE_EVENT, (ev: Event) => {
      seen.push((ev as CustomEvent<string>).detail);
    });

    setMode('verbose');

    expect(store.get('hm_mode')).toBe('verbose');
    expect(mockWindow.location.search).toBe('?study=207&mode=verbose');
    expect(mockWindow.location.hash).toBe('#top');
    expect(mockDocument.documentElement.dataset.mode).toBe('verbose');
    expect(seen).toEqual(['verbose']);
    expect(getMode()).toBe('verbose');
  });

  it('works cleanly when localStorage throws SecurityError', () => {
    const { mockWindow } = createMockWindow('', true);
    expect(getMode()).toBe('concise');
    expect(() => setMode('verbose')).not.toThrow();
    expect(mockWindow.location.search).toBe('?mode=verbose');
    expect(getMode()).toBe('verbose');
  });

  it('preserves mode query on tab hrefs', () => {
    expect(withModeParam('/half-measured-healthcare-agents/blueprint/', 'verbose')).toBe(
      '/half-measured-healthcare-agents/blueprint/?mode=verbose'
    );
    expect(withModeParam('/half-measured-healthcare-agents/results/#builder', 'verbose')).toBe(
      '/half-measured-healthcare-agents/results/?mode=verbose#builder'
    );
    expect(withModeParam('/half-measured-healthcare-agents/blueprint/?mode=verbose', 'concise')).toBe(
      '/half-measured-healthcare-agents/blueprint/'
    );
  });
});
