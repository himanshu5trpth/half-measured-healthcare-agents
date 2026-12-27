import { useEffect, useMemo, useRef, useState } from 'react';
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
  type Row,
  type SortingState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Columns3,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import { useMode } from '../../lib/mode';
import {
  fields,
  formatCellValue,
  openStudyCard,
  parseStudyIds,
  studies,
  type Field,
  type Study,
} from '../../lib/studies';
import { BlueprintBarcode, HeaderMicroChart, SemanticCell, colIndexToLetter } from './cells';
import { COMPARE_MAX, useCompareIds } from './compareStore';
import ModeSwitch from '../ModeSwitch';

type LensId = 'all' | 'acting' | 'prospective' | 'pilot' | 'maintenance' | 'closest';
type PresetId = 'essential' | 'agent' | 'testing' | 'safety' | 'blueprint' | 'all';

const FIVE_CLOSEST_IDS = new Set([30, 82, 149, 151, 207]);

const LENSES: Array<{
  id: LensId;
  label: string;
  match: (s: Study) => boolean;
}> = [
  { id: 'all', label: 'All 147', match: () => true },
  { id: 'acting', label: 'Acting agents', match: (s) => s.acts === true },
  { id: 'prospective', label: 'Prospective', match: (s) => s.prospective === true },
  { id: 'pilot', label: 'Pilots', match: (s) => s.pilot === true },
  {
    id: 'maintenance',
    label: 'Maintenance',
    match: (s) => s.maintenance !== 'No mention found',
  },
  { id: 'closest', label: 'Five closest studies', match: (s) => FIVE_CLOSEST_IDS.has(s.id) },
];

const ALWAYS_VISIBLE_KEYS = new Set(['id', 'cite']);

const PRESETS: Record<PresetId, { label: string; keys: Set<string> }> = {
  essential: {
    label: 'Essential',
    keys: new Set([
      'id',
      'cite',
      'year',
      'task',
      'domain',
      'design',
      'acts',
      'evidence',
      'pathToHuman',
      'maintenance',
      'canDoShare',
      'testedShare',
      'safeShare',
      'blueprintParts',
    ]),
  },
  agent: {
    label: 'Agent Core',
    keys: new Set([
      'id',
      'cite',
      'task',
      'design',
      'teamwork',
      'agents',
      'planning',
      'memory',
      'reflection',
      'tools',
      'externalCalls',
      'models',
      'modelAccess',
      'autonomy',
      'acts',
      'clinicalAction',
      'permissions',
      'irreversible',
      'canDoShare',
    ]),
  },
  testing: {
    label: 'Testing',
    keys: new Set([
      'id',
      'cite',
      'settings',
      'dataTiming',
      'dataKind',
      'publicData',
      'realData',
      'expertReview',
      'experts',
      'prospective',
      'pilot',
      'stage',
      'evidence',
      'evalUnit',
      'evalSize',
      'comparedNonAgent',
      'comparedAgent',
      'result',
      'uncertainty',
      'ablation',
      'costMeasured',
      'code',
      'prompts',
      'testedShare',
    ]),
  },
  safety: {
    label: 'Safety',
    keys: new Set([
      'id',
      'cite',
      'riskTier',
      'acts',
      'permissions',
      'irreversible',
      'pathToHuman',
      'namedRule',
      'rules',
      'rulesCount',
      'maintenance',
      'maintenanceParts',
      'gaps',
      'reportsFailure',
      'failureTypes',
      'failureCount',
      'safeShare',
    ]),
  },
  blueprint: {
    label: 'Blueprint',
    keys: new Set([
      'id',
      'cite',
      'blueprintParts',
      'nineParts',
      'canDoShare',
      'testedShare',
      'safeShare',
      'memory',
      'permissions',
      'pathToHuman',
      'expertReview',
      'prospective',
      'pilot',
      'maintenance',
      'capabilityScore',
      'assuranceScore',
    ]),
  },
  all: {
    label: 'All 81',
    keys: new Set(fields.map((f) => f.key)),
  },
};

function buildVisibilityForPreset(preset: PresetId): ColumnVisibilityState {
  const allowed = PRESETS[preset].keys;
  const vis: ColumnVisibilityState = {};
  for (const f of fields) {
    vis[f.key] = ALWAYS_VISIBLE_KEYS.has(f.key) || allowed.has(f.key);
  }
  return vis;
}

function getColumnWidth(field: Field): number {
  if (field.key === 'id') return 58;
  if (field.key === 'cite') return 172;
  if (field.key === 'blueprintParts') return 168;
  if (field.key === 'title') return 260;
  if (field.key === 'authors' || field.key === 'venue') return 200;
  if (field.group === 'Texts') return 250;
  if (
    field.key === 'canDoShare' ||
    field.key === 'testedShare' ||
    field.key === 'safeShare' ||
    field.key === 'capabilityScore' ||
    field.key === 'assuranceScore' ||
    field.key === 'nineParts'
  ) {
    return 132;
  }
  if (field.type === 'bool') return 124;
  if (field.type === 'multi') return 176;
  if (field.type === 'link') return 96;
  if (field.type === 'num') return 108;
  return 152;
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  columnVisibilityFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
  columnMeta: {} as { field: Field; width: number },
});

function studyMatchesSearch(study: Study, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(/\s+/).filter(Boolean);
  const haystack = [
    String(study.id),
    study.cite,
    study.title,
    study.authors,
    study.venue,
    study.task,
    study.domain,
    study.contribution ?? '',
    study.finding ?? '',
    study.limitations ?? '',
    study.maintenanceNote ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return terms.every((t) => haystack.includes(t));
}

export default function Table() {
  const [mode] = useMode();
  const { ids: compareIds, toggle: toggleCompare, isFull: compareFull } = useCompareIds();

  const [lens, setLens] = useState<LensId>('all');
  const [picked, setPicked] = useState<{ ids: number[]; unknown: string[] }>({ ids: [], unknown: [] });
  const [linkCopied, setLinkCopied] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [preset, setPreset] = useState<PresetId>('essential');
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(() =>
    buildVisibilityForPreset('essential')
  );
  const [sorting, setSorting] = useState<SortingState>([{ id: 'id', desc: false }]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [chooserQuery, setChooserQuery] = useState('');
  const [compareMsg, setCompareMsg] = useState('');
  const [activeCell, setActiveCell] = useState<{ row: number; col: number }>({ row: 0, col: 2 });

  const scrollRef = useRef<HTMLDivElement>(null);
  const chooserRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<string, HTMLTableCellElement>>(new Map());

  // A link such as data/?ids=30,82,149 opens exactly these studies
  useEffect(() => {
    setPicked(parseStudyIds(window.location.search));
  }, []);

  const clearPicked = () => {
    setPicked({ ids: [], unknown: [] });
    const url = new URL(window.location.href);
    url.searchParams.delete('ids');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  };

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Close column chooser on outside click or Escape
  useEffect(() => {
    if (!chooserOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (chooserRef.current && !chooserRef.current.contains(e.target as Node)) {
        setChooserOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChooserOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [chooserOpen]);

  // Pre-filter by lens
  const lensCounts = useMemo(() => {
    const map: Record<LensId, number> = {
      all: 0,
      acting: 0,
      prospective: 0,
      pilot: 0,
      maintenance: 0,
      closest: 0,
    };
    for (const l of LENSES) {
      map[l.id] = studies.filter(l.match).length;
    }
    return map;
  }, []);

  const lensData = useMemo(() => {
    const activeLens = LENSES.find((l) => l.id === lens) ?? LENSES[0];
    const only = new Set(picked.ids);
    return studies.filter((s) => activeLens.match(s) && (only.size === 0 || only.has(s.id)));
  }, [lens, picked]);

  // Build TanStack Table v9 column defs for all 81 fields
  const columns = useMemo<ColumnDef<typeof features, Study, unknown>[]>(() => {
    return fields.map((field) => ({
      id: field.key,
      accessorKey: field.key as keyof Study & string,
      header: () => (mode === 'concise' ? field.simple : field.label),
      enableHiding: !ALWAYS_VISIBLE_KEYS.has(field.key),
      sortFn:
        field.type === 'num' || field.type === 'id' || field.type === 'bool'
          ? 'basic'
          : 'alphanumeric',
      sortUndefined: 'last',
      meta: {
        field,
        width: getColumnWidth(field),
      },
      cell: (ctx) => (
        <SemanticCell
          field={field}
          study={ctx.row.original}
          value={ctx.getValue()}
        />
      ),
    }));
  }, [mode]);

  const table = useTable({
    features,
    data: lensData,
    columns,
    state: {
      globalFilter: debouncedSearch,
      sorting,
      columnVisibility,
    },
    onGlobalFilterChange: (updater) => {
      const next = typeof updater === 'function' ? updater(debouncedSearch) : updater;
      const val = String(next ?? '');
      setSearchInput(val);
      setDebouncedSearch(val);
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    globalFilterFn: (row, _columnId, filterValue) =>
      studyMatchesSearch(row.original, String(filterValue ?? '')),
    getColumnCanGlobalFilter: (col) => col.id === 'cite',
    enableMultiSort: true,
    isMultiSortEvent: (e) => Boolean((e as MouseEvent)?.shiftKey),
  });

  const rows = table.getRowModel().rows;
  const visibleLeafCols = table.getVisibleLeafColumns();

  // Studies currently shown (for dynamic header micro-charts and Live Totals ribbon)
  const filteredStudies = useMemo(() => rows.map((r) => r.original), [rows]);

  const totals = useMemo(() => {
    const n = filteredStudies.length;
    if (n === 0) return { n: 0, canDo: 0, tested: 0, safe: 0, bpMean: '0.0' };
    const meanPct = (k: 'canDoShare' | 'testedShare' | 'safeShare') =>
      Math.round((100 * filteredStudies.reduce((a, s) => a + (s[k] || 0), 0)) / n);
    const bpMean = (
      filteredStudies.reduce((a, s) => a + (s.blueprintParts || 0), 0) / n
    ).toFixed(1);
    return {
      n,
      canDo: meanPct('canDoShare'),
      tested: meanPct('testedShare'),
      safe: meanPct('safeShare'),
      bpMean,
    };
  }, [filteredStudies]);

  const copyLink = async () => {
    const url = new URL(window.location.href);
    url.search = `?ids=${filteredStudies.map((s) => s.id).sort((a, b) => a - b).join(',')}`;
    url.hash = '#table';
    try {
      await navigator.clipboard.writeText(url.toString().replaceAll('%2C', ','));
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url.toString());
    }
  };

  // Keep active cell clamped when filtering changes row/col counts
  const totalCols = visibleLeafCols.length + 1; // +1 for Compare checkbox column
  useEffect(() => {
    setActiveCell((prev) => ({
      row: rows.length === 0 ? 0 : Math.min(prev.row, rows.length - 1),
      col: Math.min(prev.col, Math.max(0, totalCols - 1)),
    }));
  }, [rows.length, totalCols]);

  // Virtualizer for smooth scrolling across all 147 rows
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => {
      const r = rows[index];
      return r && r.original.id === expandedId ? 236 : 44;
    },
    overscan: 8,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();
  const paddingTop = virtualRows.length > 0 ? virtualRows[0].start : 0;
  const paddingBottom =
    virtualRows.length > 0 ? totalSize - virtualRows[virtualRows.length - 1].end : 0;

  // Apply column preset
  const applyPreset = (p: PresetId) => {
    setPreset(p);
    setColumnVisibility(buildVisibilityForPreset(p));
  };

  // Searchable list of all 81 fields grouped for the column chooser
  const groupedChooserFields = useMemo(() => {
    const q = chooserQuery.trim().toLowerCase();
    const out: Array<{ group: string; items: Field[] }> = [];
    for (const f of fields) {
      const title = mode === 'concise' ? f.simple : f.label;
      if (
        q &&
        !`${title} ${f.label} ${f.simple} ${f.group} ${f.key}`.toLowerCase().includes(q)
      ) {
        continue;
      }
      const existing = out.find((g) => g.group === f.group);
      if (existing) existing.items.push(f);
      else out.push({ group: f.group, items: [f] });
    }
    return out;
  }, [chooserQuery, mode]);

  const toggleSingleColumn = (key: string) => {
    if (ALWAYS_VISIBLE_KEYS.has(key)) return;
    setColumnVisibility((prev) => ({
      ...prev,
      [key]: !(prev[key] !== false),
    }));
  };

  const handleCompareToggle = (studyId: number) => {
    const ok = toggleCompare(studyId);
    if (!ok) {
      setCompareMsg(`Compare holds up to ${COMPARE_MAX} studies. Remove one first.`);
      window.setTimeout(() => setCompareMsg(''), 2800);
    } else {
      setCompareMsg('');
    }
  };

  const moveFocus = (nextRow: number, nextCol: number) => {
    if (rows.length === 0) return;
    const r = Math.max(0, Math.min(rows.length - 1, nextRow));
    const c = Math.max(0, Math.min(totalCols - 1, nextCol));
    setActiveCell({ row: r, col: c });
    rowVirtualizer.scrollToIndex(r, { align: 'auto' });
    requestAnimationFrame(() => {
      const el = cellRefs.current.get(`${r}:${c}`);
      el?.focus();
    });
  };

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLTableCellElement>,
    rowIdx: number,
    colIdx: number,
    study: Study
  ) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveFocus(rowIdx + 1, colIdx);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveFocus(rowIdx - 1, colIdx);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocus(rowIdx, colIdx + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocus(rowIdx, colIdx - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      openStudyCard(study.id);
    } else if (e.key === ' ' && e.target === e.currentTarget) {
      e.preventDefault();
      if (colIdx === 0) {
        handleCompareToggle(study.id);
      } else {
        setExpandedId((prev) => (prev === study.id ? null : study.id));
      }
    }
  };

  const activeCoord =
    rows.length > 0 ? `${colIndexToLetter(activeCell.col)}${activeCell.row + 1}` : 'A0';

  const activeSortSummary = sorting.map((s) => s.id);

  // Sticky left offsets
  const CHECK_W = 42;
  const ID_W = 58;

  return (
    <div className="hm-table-shell" data-testid="studies-table-shell">
      {/* Live Totals & Ratios Ribbon + Coordinate Indicator */}
      <div className="hm-totals-ribbon" role="status" aria-live="polite" aria-atomic="true">
        <div className="hm-totals-metrics">
          <span className="hm-totals-count" data-testid="table-visible-count">
            {totals.n} {totals.n === 1 ? 'study' : 'studies'} shown
          </span>
          <span className="hm-metric-chip can-do">
            <span className="hm-shape circle" aria-hidden="true" style={{ width: 7, height: 7 }} />
            Avg Can do {totals.canDo}%
          </span>
          <span className="hm-metric-chip tested">
            <span className="hm-shape square" aria-hidden="true" style={{ width: 7, height: 7 }} />
            Tested {totals.tested}%
          </span>
          <span className="hm-metric-chip safe">
            <span className="hm-shape diamond" aria-hidden="true" style={{ width: 7, height: 7 }} />
            Safe {totals.safe}%
          </span>
          <span className="hm-metric-chip">
            Blueprint avg {totals.bpMean}/15
          </span>
        </div>

        <div className="hm-coord-bar">
          <span>Active cell</span>
          <span className="hm-coord-box" data-testid="cell-coordinate">
            {activeCoord}
          </span>
        </div>
      </div>

      {(picked.ids.length > 0 || picked.unknown.length > 0) && (
        <div className="hm-picked-note" role="status" data-testid="picked-note">
          <span>
            {picked.ids.length > 0
              ? `This link shows ${picked.ids.length} chosen ${picked.ids.length === 1 ? 'study' : 'studies'}.`
              : 'This link names no study of the review, so the table shows all of them.'}
            {picked.unknown.length > 0 && ` Not among the 147 studies: ${picked.unknown.slice(0, 8).join(', ')}.`}
          </span>
          <button type="button" className="hm-btn hm-btn-sm" onClick={clearPicked}>
            Show all 147
          </button>
        </div>
      )}

      {/* Filter Lenses, Search, Presets, Column Chooser */}
      <div className="hm-toolbar">
        <div className="hm-toolbar-row">
          <div className="hm-lens-group" role="group" aria-label="Filter lenses">
            {LENSES.map((l) => (
              <button
                key={l.id}
                type="button"
                className="hm-pill-btn"
                aria-pressed={lens === l.id}
                onClick={() => {
                  setLens(l.id);
                  setExpandedId(null);
                }}
                data-testid={`lens-${l.id}`}
              >
                <span>{l.label}</span>
                {l.id !== 'all' && (
                  <span className="hm-pill-count">{lensCounts[l.id]}</span>
                )}
              </button>
            ))}
          </div>

          <div className="hm-search-wrap" style={{ marginLeft: 'auto' }}>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              className="hm-search-input"
              placeholder="Search study, title, task, notes..."
              aria-label="Search studies"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              data-testid="table-search-input"
            />
            {searchInput && (
              <button
                type="button"
                className="hm-search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="hm-toolbar-row">
          <div className="hm-preset-bar" role="group" aria-label="Column presets">
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontWeight: 600, marginRight: 2 }}>
              Columns:
            </span>
            {(Object.keys(PRESETS) as PresetId[]).map((pid) => (
              <button
                key={pid}
                type="button"
                className="hm-preset-btn"
                aria-pressed={preset === pid}
                onClick={() => applyPreset(pid)}
                data-testid={`preset-${pid}`}
              >
                {PRESETS[pid].label}
              </button>
            ))}
          </div>

          {totals.n > 0 && totals.n < studies.length && (
            <button type="button" className="hm-btn hm-btn-sm" onClick={copyLink} data-testid="table-copy-link">
              {linkCopied ? 'Link copied' : `Copy link to ${totals.n === 1 ? 'this study' : `these ${totals.n} studies`}`}
            </button>
          )}

          <div style={{ marginLeft: 'auto' }}>
            <ModeSwitch place="names" />
          </div>

          <div className="hm-col-chooser-wrap" ref={chooserRef}>
            <button
              type="button"
              className="hm-btn hm-btn-sm"
              aria-expanded={chooserOpen}
              aria-haspopup="dialog"
              onClick={() => setChooserOpen((v) => !v)}
              data-testid="column-chooser-btn"
            >
              <Columns3 size={14} aria-hidden="true" />
              Choose columns ({visibleLeafCols.length}/{fields.length})
            </button>

            {chooserOpen && (
              <div
                className="hm-col-chooser"
                role="dialog"
                aria-label="Choose visible columns"
              >
                <div className="hm-col-chooser-head">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.84rem' }}>All 81 columns</strong>
                    <button
                      type="button"
                      className="hm-icon-btn"
                      style={{ minWidth: 28, height: 28, padding: 0 }}
                      aria-label="Close column chooser"
                      onClick={() => setChooserOpen(false)}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    type="search"
                    className="hm-search-input"
                    style={{ paddingLeft: 10, minHeight: 32 }}
                    placeholder="Filter columns..."
                    aria-label="Filter column names"
                    value={chooserQuery}
                    onChange={(e) => setChooserQuery(e.target.value)}
                  />
                </div>
                <div className="hm-col-chooser-list">
                  {groupedChooserFields.map((grp) => (
                    <div key={grp.group}>
                      <div className="hm-col-group-title">{grp.group}</div>
                      {grp.items.map((f) => {
                        const locked = ALWAYS_VISIBLE_KEYS.has(f.key);
                        const checked = locked || columnVisibility[f.key] !== false;
                        const label = mode === 'concise' ? f.simple : f.label;
                        return (
                          <label key={f.key} className="hm-col-check-row">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={locked}
                              onChange={() => toggleSingleColumn(f.key)}
                            />
                            <span style={{ display: 'grid', gap: 1 }}>
                              <span style={{ fontWeight: 560 }}>{label}</span>
                              <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                                {f.help}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ))}
                  {groupedChooserFields.length === 0 && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      No matching columns.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {compareMsg && (
          <p role="status" style={{ fontSize: '0.8rem', color: 'var(--safe-ink)' }}>
            {compareMsg}
          </p>
        )}
      </div>

      {/* Virtualized Spreadsheet Grid */}
      <div className="hm-grid-frame">
        <div
          className="hm-grid-scroll"
          ref={scrollRef}
          tabIndex={-1}
        >
          <table
            className="hm-grid"
            role="grid"
            aria-label="All 147 healthcare agent studies"
            aria-rowcount={rows.length + 1}
            aria-colcount={totalCols}
          >
            <thead>
              <tr role="row" aria-rowindex={1}>
                <th
                  scope="col"
                  className="hm-th hm-th-sticky"
                  style={{ left: 0, width: CHECK_W, minWidth: CHECK_W }}
                  aria-label="Compare"
                >
                  <div className="hm-th-inner" style={{ alignItems: 'center', justifyContent: 'center' }}>
                    <span className="hm-col-letter">A</span>
                    <span style={{ fontSize: '0.66rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                      Cmp
                    </span>
                  </div>
                </th>

                {table.getFlatHeaders().map((header, idx) => {
                  const field = header.column.columnDef.meta?.field;
                  if (!field) return null;
                  const colW = header.column.columnDef.meta?.width ?? 140;
                  const colLetter = colIndexToLetter(idx + 1);
                  const isSorted = header.column.getIsSorted();
                  const sortIndex = header.column.getSortIndex();
                  const isId = field.key === 'id';
                  const isCite = field.key === 'cite';
                  const stickyLeft = isId ? CHECK_W : isCite ? CHECK_W + ID_W : undefined;
                  const ariaSort =
                    isSorted === 'asc'
                      ? 'ascending'
                      : isSorted === 'desc'
                        ? 'descending'
                        : 'none';
                  const label = isId
                    ? '#'
                    : mode === 'concise'
                      ? field.simple
                      : field.label;

                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={ariaSort}
                      className={`hm-th ${isId ? 'hm-th-sticky hm-col-id' : ''} ${
                        isCite ? 'hm-th-sticky hm-col-cite hm-th-seam' : ''
                      }`}
                      style={{
                        width: colW,
                        minWidth: colW,
                        maxWidth: colW,
                        left: stickyLeft,
                      }}
                      title={field.help}
                    >
                      <div className="hm-th-inner">
                        <div className="hm-th-top">
                          <span className="hm-col-letter">{colLetter}</span>
                          {activeSortSummary.length > 1 && sortIndex >= 0 && (
                            <span className="hm-sort-badge" aria-label={`Sort priority ${sortIndex + 1}`}>
                              {sortIndex + 1}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="hm-sort-btn"
                          aria-label={isId ? `Sort by ${field.label}` : undefined}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          <span
                            style={{
                              overflow: 'hidden',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                            }}
                          >
                            {label}
                          </span>
                          <span className="hm-sort-badge" aria-hidden="true">
                            {isSorted === 'asc' ? (
                              <ArrowUp size={12} />
                            ) : isSorted === 'desc' ? (
                              <ArrowDown size={12} />
                            ) : (
                              <ArrowUpDown size={11} style={{ opacity: 0.38 }} />
                            )}
                          </span>
                        </button>
                        <HeaderMicroChart field={field} rows={filteredStudies} />
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {paddingTop > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={totalCols} style={{ height: paddingTop, padding: 0, border: 0 }} />
                </tr>
              )}

              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalCols}
                    style={{
                      padding: '32px 20px',
                      textAlign: 'center',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    No studies match the current lens and search.
                  </td>
                </tr>
              ) : (
                virtualRows.map((virtualRow) => {
                  const row = rows[virtualRow.index] as Row<typeof features, Study>;
                  const study = row.original;
                  const rIdx = virtualRow.index;
                  const isExpanded = expandedId === study.id;
                  const inCompare = compareIds.includes(study.id);

                  return (
                    <TableRowBundle
                      key={row.id}
                      row={row}
                      study={study}
                      rowIndex={rIdx}
                      virtualIndex={virtualRow.index}
                      measureRef={rowVirtualizer.measureElement}
                      isExpanded={isExpanded}
                      inCompare={inCompare}
                      compareBlocked={!inCompare && compareFull}
                      activeCell={activeCell}
                      totalCols={totalCols}
                      cellRefs={cellRefs}
                      checkW={CHECK_W}
                      idW={ID_W}
                      onToggleExpand={() =>
                        setExpandedId((prev) => (prev === study.id ? null : study.id))
                      }
                      onToggleCompare={() => handleCompareToggle(study.id)}
                      onFocusCell={(cIdx) => setActiveCell({ row: rIdx, col: cIdx })}
                      onCellKeyDown={(e, cIdx) => handleCellKeyDown(e, rIdx, cIdx, study)}
                    />
                  );
                })
              )}

              {paddingBottom > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={totalCols} style={{ height: paddingBottom, padding: 0, border: 0 }} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hm-grid-hint">
        <span>
          Click a row to preview details. Click a Study name to open its full card. Shift+click headers to sort by multiple columns.
        </span>
        <span>
          Arrow keys move active cell. Enter opens study card. Tab leaves grid.
        </span>
      </div>
    </div>
  );
}

function TableRowBundle({
  row,
  study,
  rowIndex,
  virtualIndex,
  measureRef,
  isExpanded,
  inCompare,
  compareBlocked,
  activeCell,
  totalCols,
  cellRefs,
  checkW,
  idW,
  onToggleExpand,
  onToggleCompare,
  onFocusCell,
  onCellKeyDown,
}: {
  row: Row<typeof features, Study>;
  study: Study;
  rowIndex: number;
  virtualIndex: number;
  measureRef: (node: Element | null) => void;
  isExpanded: boolean;
  inCompare: boolean;
  compareBlocked: boolean;
  activeCell: { row: number; col: number };
  totalCols: number;
  cellRefs: React.MutableRefObject<Map<string, HTMLTableCellElement>>;
  checkW: number;
  idW: number;
  onToggleExpand: () => void;
  onToggleCompare: () => void;
  onFocusCell: (colIdx: number) => void;
  onCellKeyDown: (e: React.KeyboardEvent<HTMLTableCellElement>, colIdx: number) => void;
}) {
  const cells = row.getVisibleCells();
  const doiUrl =
    study.doi && /^https?:\/\//i.test(study.doi)
      ? study.doi
      : study.url && /^https?:\/\//i.test(study.url)
        ? study.url
        : null;

  return (
    <>
      <tr
        role="row"
        aria-rowindex={rowIndex + 2}
        aria-selected={inCompare}
        data-index={virtualIndex}
        ref={measureRef}
        className={`hm-tr ${isExpanded ? 'is-expanded' : ''}`}
        onClick={onToggleExpand}
      >
        <td
          role="gridcell"
          aria-colindex={1}
          tabIndex={activeCell.row === rowIndex && activeCell.col === 0 ? 0 : -1}
          ref={(el) => {
            if (el) cellRefs.current.set(`${rowIndex}:0`, el);
            else cellRefs.current.delete(`${rowIndex}:0`);
          }}
          className="hm-td hm-td-sticky"
          style={{ left: 0, width: checkW, textAlign: 'center', padding: '4px' }}
          onClick={(e) => e.stopPropagation()}
          onFocus={() => onFocusCell(0)}
          onKeyDown={(e) => onCellKeyDown(e, 0)}
        >
          <input
            type="checkbox"
            className="hm-row-check"
            checked={inCompare}
            disabled={compareBlocked}
            onChange={onToggleCompare}
            aria-label={`Select ${study.cite} to compare`}
            data-testid={`compare-check-${study.id}`}
          />
        </td>

        {cells.map((cell, idx) => {
          const cIdx = idx + 1;
          const field = cell.column.columnDef.meta?.field;
          if (!field) return null;
          const isId = field.key === 'id';
          const isCite = field.key === 'cite';
          const stickyLeft = isId ? checkW : isCite ? checkW + idW : undefined;
          const colW = cell.column.columnDef.meta?.width ?? 140;
          const isActive = activeCell.row === rowIndex && activeCell.col === cIdx;

          return (
            <td
              key={cell.id}
              role="gridcell"
              aria-colindex={cIdx + 1}
              tabIndex={isActive ? 0 : -1}
              ref={(el) => {
                if (el) cellRefs.current.set(`${rowIndex}:${cIdx}`, el);
                else cellRefs.current.delete(`${rowIndex}:${cIdx}`);
              }}
              className={`hm-td ${isId ? 'hm-td-sticky hm-col-id' : ''} ${
                isCite ? 'hm-td-sticky hm-col-cite hm-td-seam' : ''
              }`}
              style={{
                left: stickyLeft,
                width: colW,
                maxWidth: colW,
              }}
              onFocus={() => onFocusCell(cIdx)}
              onKeyDown={(e) => onCellKeyDown(e, cIdx)}
            >
              {isCite ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                  <span aria-hidden="true" style={{ color: 'var(--ink-muted)', flexShrink: 0, display: 'inline-flex' }}>
                    {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <button
                    type="button"
                    className="hm-study-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      openStudyCard(study.id);
                    }}
                    data-testid={`open-study-${study.id}`}
                  >
                    {study.cite}
                  </button>
                </div>
              ) : (
                <SemanticCell field={field} study={study} value={cell.getValue()} />
              )}
            </td>
          );
        })}
      </tr>

      {isExpanded && (
        <tr role="row" aria-label={`Preview of ${study.cite}`}>
          <td colSpan={totalCols} className="hm-expand-cell">
            <div className="hm-expand-card">
              <div className="hm-expand-head">
                <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                  <span className="hm-kbd">Study {study.id}</span>
                  <div className="hm-expand-title">{study.title}</div>
                  <div className="hm-expand-meta">
                    {formatCellValue(study.authors)} · {formatCellValue(study.year)} ·{' '}
                    {formatCellValue(study.venueType)}
                  </div>
                </div>

                <div className="hm-expand-actions">
                  <button
                    type="button"
                    className="hm-btn hm-btn-primary hm-btn-sm"
                    onClick={() => openStudyCard(study.id)}
                  >
                    Open full card
                  </button>
                  <button
                    type="button"
                    className="hm-btn hm-btn-sm"
                    disabled={compareBlocked}
                    onClick={onToggleCompare}
                  >
                    {inCompare ? 'Remove from compare' : 'Add to compare'}
                  </button>
                  {doiUrl && (
                    <a
                      href={doiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hm-btn hm-btn-sm"
                    >
                      Open paper
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <div className="hm-expand-grid">
                <div>
                  <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    Task and domain
                  </strong>
                  <span>
                    {formatCellValue(study.task)} · {formatCellValue(study.domain)}
                  </span>
                </div>
                <div>
                  <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    Evidence and maintenance
                  </strong>
                  <span>
                    {formatCellValue(study.evidence)} · {formatCellValue(study.maintenance)}
                  </span>
                </div>
                <div>
                  <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-muted)', marginBottom: 4 }}>
                    15 blueprint parts
                  </strong>
                  <BlueprintBarcode blueprint={study.blueprint} count={study.blueprintParts} compact />
                </div>
              </div>

              <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', maxWidth: '80ch' }}>
                {formatCellValue(study.finding ?? study.contribution)}
              </p>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
