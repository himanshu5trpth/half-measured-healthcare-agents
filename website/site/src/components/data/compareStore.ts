import { useCallback, useEffect, useState } from 'react';

export const COMPARE_MAX = 4;
export const COMPARE_EVENT = 'hm-compare-change';
const STORAGE_KEY = 'hm_compare_ids';

function sanitizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    const id = Number(item);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      out.push(id);
      if (out.length >= COMPARE_MAX) break;
    }
  }
  return out;
}

export function getCompareIds(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeCompareIds(next: number[]): number[] {
  const clean = sanitizeIds(next);
  if (typeof window === 'undefined') return clean;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage restrictions
  }
  window.dispatchEvent(new CustomEvent<number[]>(COMPARE_EVENT, { detail: clean }));
  return clean;
}

export function toggleCompareId(id: number): { ids: number[]; limitReached: boolean } {
  const current = getCompareIds();
  if (current.includes(id)) {
    return { ids: writeCompareIds(current.filter((x) => x !== id)), limitReached: false };
  }
  if (current.length >= COMPARE_MAX) {
    return { ids: current, limitReached: true };
  }
  return { ids: writeCompareIds([...current, id]), limitReached: false };
}

export function removeCompareId(id: number): number[] {
  const current = getCompareIds();
  return writeCompareIds(current.filter((x) => x !== id));
}

export function clearCompareIds(): number[] {
  return writeCompareIds([]);
}

export function useCompareIds(): {
  ids: number[];
  toggle: (id: number) => boolean;
  remove: (id: number) => void;
  clear: () => void;
  isFull: boolean;
} {
  const [ids, setIds] = useState<number[]>([]);

  useEffect(() => {
    setIds(getCompareIds());

    const onChange = (ev: Event) => {
      const detail = (ev as CustomEvent<number[]>).detail;
      setIds(Array.isArray(detail) ? sanitizeIds(detail) : getCompareIds());
    };

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) {
        setIds(getCompareIds());
      }
    };

    window.addEventListener(COMPARE_EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(COMPARE_EVENT, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggle = useCallback((id: number) => {
    const res = toggleCompareId(id);
    setIds(res.ids);
    return !res.limitReached;
  }, []);

  const remove = useCallback((id: number) => {
    setIds(removeCompareId(id));
  }, []);

  const clear = useCallback(() => {
    setIds(clearCompareIds());
  }, []);

  return { ids, toggle, remove, clear, isFull: ids.length >= COMPARE_MAX };
}
