import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, BookOpen, Layers, Search, X } from 'lucide-react';
import resultsRaw from '../content-in/results.json';
import { withBase } from '../lib/base';
import { getMode, withModeParam } from '../lib/mode';

export const OPEN_SEARCH_EVENT = 'hm-open-search';

type ResultItem =
  | { kind: 'study'; id: number; title: string; subtitle: string; searchText: string }
  | { kind: 'part'; id: string; title: string; subtitle: string; searchText: string }
  | { kind: 'figure'; id: string; title: string; subtitle: string; searchText: string };

const figures = resultsRaw.figures;

const FIGURE_ITEMS: ResultItem[] = figures.map((f) => ({
  kind: 'figure' as const,
  id: f.id,
  title: `${f.number} · ${f.title}`,
  subtitle: f.caption,
  searchText: `${f.id} ${f.number} ${f.title} ${f.caption}`.toLowerCase(),
}));

type StudiesModule = typeof import('../lib/studies');
let studiesModPromise: Promise<StudiesModule> | null = null;
const loadStudiesMod = () => (studiesModPromise ??= import('../lib/studies'));

function buildItems(mod: StudiesModule): ResultItem[] {
  return [
    ...mod.studies.map((s) => ({
      kind: 'study' as const,
      id: s.id,
      title: `${s.cite}: ${s.title}`,
      subtitle: `Study ${s.id} · ${s.task} · ${s.design}`,
      searchText: `${s.id} ${s.cite} ${s.title} ${s.authors} ${s.task} ${s.domain} ${s.venue}`.toLowerCase(),
    })),
    ...mod.blueprintParts.map((p) => ({
      kind: 'part' as const,
      id: p.id,
      title: `${p.step} · ${p.title}`,
      subtitle: p.simple,
      searchText: `${p.id} ${p.step} ${p.title} ${p.simple} ${p.does}`.toLowerCase(),
    })),
    ...FIGURE_ITEMS,
  ];
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [items, setItems] = useState<ResultItem[]>(FIGURE_ITEMS);
  const [counts, setCounts] = useState<{ studies: number; parts: number }>({ studies: 147, parts: 35 });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const studiesModRef = useRef<StudiesModule | null>(null);

  useEffect(() => {
    const win = window as Window & { __hmOpenSearch?: boolean };
    if (win.__hmOpenSearch) {
      win.__hmOpenSearch = false;
      setOpen(true);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    const onOpen = () => {
      win.__hmOpenSearch = false;
      setOpen(true);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
      if (!studiesModRef.current) {
        let alive = true;
        setLoading(true);
        loadStudiesMod().then((mod) => {
          studiesModRef.current = mod;
          if (!alive) return;
          setItems(buildItems(mod));
          setCounts({ studies: mod.studies.length, parts: mod.blueprintParts.length });
          setLoading(false);
        });
        return () => {
          alive = false;
        };
      }
    } else {
      setQuery('');
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        ...items.filter((i) => i.kind === 'part').slice(0, 4),
        ...items.filter((i) => i.kind === 'figure').slice(0, 4),
        ...items.filter((i) => i.kind === 'study' && [80, 207, 40, 176, 49].includes(i.id)),
      ];
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return items.filter((item) => terms.every((t) => item.searchText.includes(t))).slice(0, 30);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const selectItem = async (item: ResultItem) => {
    setOpen(false);
    if (item.kind === 'study') {
      const mod = studiesModRef.current ?? (await loadStudiesMod());
      studiesModRef.current = mod;
      mod.openStudyCard(item.id);
      return;
    }
    const mode = getMode();
    if (item.kind === 'part') {
      window.location.href = withModeParam(withBase(`blueprint/?part=${encodeURIComponent(item.id)}`), mode);
      return;
    }
    window.location.href = withModeParam(withBase(`results/#fig-${encodeURIComponent(item.id)}`), mode);
  };

  if (!open) return null;

  return (
    <div
      className="hm-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        className="hm-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search studies, blueprint parts, and figures"
        data-testid="command-palette"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Search size={18} strokeWidth={2} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 147 studies, 35 parts, or 28 figures"
            aria-label="Search studies, blueprint parts, and figures"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, Math.max(0, matches.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && matches[activeIndex]) {
                e.preventDefault();
                selectItem(matches[activeIndex]);
              }
            }}
            style={{
              flex: 1,
              border: 0,
              background: 'transparent',
              outline: 'none',
              fontSize: '0.95rem',
            }}
          />
          <button
            type="button"
            className="hm-icon-btn"
            aria-label="Close search"
            onClick={() => setOpen(false)}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div
          role="listbox"
          aria-label="Search results"
          style={{ overflowY: 'auto', padding: 8, maxHeight: '60vh' }}
        >
          {matches.length === 0 ? (
            <p style={{ padding: '24px 12px', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              No match found for "{query}". Try a study number, a task, or a part name.
            </p>
          ) : (
            matches.map((item, idx) => {
              const active = idx === activeIndex;
              const Icon =
                item.kind === 'study' ? BookOpen : item.kind === 'part' ? Layers : BarChart3;
              const kindLabel =
                item.kind === 'study' ? 'Study' : item.kind === 'part' ? 'Part' : 'Figure';
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectItem(item)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid',
                    borderColor: active ? 'var(--border-strong)' : 'transparent',
                    background: active ? 'var(--well)' : 'transparent',
                    color: 'var(--ink)',
                    cursor: 'pointer',
                  }}
                >
                  <Icon
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    style={{ marginTop: 3, color: 'var(--ink-muted)', flexShrink: 0 }}
                  />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.title}
                    </span>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '0.8rem',
                        color: 'var(--ink-muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.subtitle}
                    </span>
                  </span>
                  <span
                    className="hm-kbd"
                    style={{ flexShrink: 0, marginTop: 2 }}
                  >
                    {kindLabel}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '10px 16px',
            borderTop: '1px solid var(--border)',
            background: 'var(--well)',
            fontSize: '0.78rem',
            color: 'var(--ink-muted)',
          }}
        >
          <span>
            {loading ? 'Loading local index...' : `${counts.studies} studies · ${counts.parts} parts · ${figures.length} figures`}
          </span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
