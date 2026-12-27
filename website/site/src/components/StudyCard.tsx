import { useEffect, useRef, useState } from 'react';
import { Check, Columns2, ExternalLink, X } from 'lucide-react';
import { useMode } from '../lib/mode';
import type { GroupKey, Study } from '../lib/studies';
import { useCompareIds } from './data/compareStore';
import ModeSwitch from './ModeSwitch';

type StudiesModule = typeof import('../lib/studies');

const OPEN_EVENT = 'hm-open-study';
const CLOSE_EVENT = 'hm-close-study';
const GROUPS: GroupKey[] = ['canDo', 'tested', 'safe'];

const GROUP_GLYPH: Record<GroupKey, string> = {
  canDo: '⊕',
  tested: '▣',
  safe: '◆',
};

interface MatrixPart {
  label: string;
  reported: (s: Study) => boolean;
}

const NINE_PART_MATRIX: Record<GroupKey, MatrixPart[]> = {
  canDo: [
    { label: 'Memory', reported: (s) => s.memory },
    { label: 'Planning', reported: (s) => s.planning },
    { label: 'Tools', reported: (s) => s.tools },
  ],
  tested: [
    { label: 'Real-world data', reported: (s) => s.realData },
    { label: 'Expert review', reported: (s) => s.expertReview },
    { label: 'Prospective data', reported: (s) => s.prospective },
  ],
  safe: [
    { label: 'Path to a human', reported: (s) => s.pathToHuman },
    { label: 'Named rule', reported: (s) => s.namedRule },
    { label: 'Maintenance', reported: (s) => s.maintenance !== 'No mention found' },
  ],
};

function safeExternalUrl(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function clearUrlAndDispatchClose(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('study')) {
      url.searchParams.delete('study');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history restrictions
  }
  window.dispatchEvent(new CustomEvent(CLOSE_EVENT));
}

export default function StudyCard() {
  const [study, setStudy] = useState<Study | null>(null);
  const [studiesMod, setStudiesMod] = useState<StudiesModule | null>(null);
  const [compareNotice, setCompareNotice] = useState('');
  const [mode] = useMode();
  const { ids: compareIds, toggle: toggleCompare, isFull } = useCompareIds();
  const openerRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const reqIdRef = useRef(0);
  const modRef = useRef<StudiesModule | null>(null);
  const isOpenRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = Boolean(study);
  }, [study]);

  useEffect(() => {
    let alive = true;

    const loadMod = async (): Promise<StudiesModule> => {
      if (modRef.current) return modRef.current;
      const mod = await import('../lib/studies');
      modRef.current = mod;
      if (alive) setStudiesMod(mod);
      return mod;
    };

    const captureOpener = () => {
      if (document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
    };

    const openById = async (rawId: number, shouldCaptureOpener: boolean) => {
      if (!Number.isFinite(rawId)) return;
      const reqId = ++reqIdRef.current;
      if (shouldCaptureOpener) captureOpener();
      const mod = await loadMod();
      if (!alive || reqId !== reqIdRef.current) return;
      const found = mod.getStudyById(rawId);
      if (found) {
        setCompareNotice('');
        setStudy(found);
      }
    };

    const syncFromUrl = () => {
      try {
        const raw = new URLSearchParams(window.location.search).get('study');
        if (!raw) return;
        const id = Number(raw);
        if (!Number.isFinite(id)) return;
        void openById(id, false);
      } catch {
        // Ignore URL parsing errors
      }
    };

    const onOpen = (ev: Event) => {
      const id = Number((ev as CustomEvent<{ id: number }>).detail?.id);
      void openById(id, true);
    };

    const onClose = () => {
      reqIdRef.current += 1;
      setStudy(null);
      setCompareNotice('');
      const prev = openerRef.current;
      openerRef.current = null;
      if (prev && prev.isConnected) {
        requestAnimationFrame(() => prev.focus());
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenRef.current) {
        e.preventDefault();
        clearUrlAndDispatchClose();
      }
    };

    syncFromUrl();
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener(CLOSE_EVENT, onClose);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      alive = false;
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener(CLOSE_EVENT, onClose);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (study) {
      requestAnimationFrame(() => closeBtnRef.current?.focus());
    }
  }, [study?.id]);

  if (!study || !studiesMod) return null;

  const { BLUEPRINT_15_NAMES, formatCellValue, getGroupMeta } = studiesMod;
  const doiUrl = safeExternalUrl(study.doi);
  const publisherUrl = safeExternalUrl(study.url);
  const paperUrl = doiUrl ?? publisherUrl;
  const inCompare = compareIds.includes(study.id);
  const compareBlocked = !inCompare && isFull;

  const onCompareClick = () => {
    const ok = toggleCompare(study.id);
    if (!ok) {
      setCompareNotice('Compare holds up to 4 studies. Remove one first.');
    } else {
      setCompareNotice('');
    }
  };

  return (
    <div
      className="hm-overlay hm-drawer-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) clearUrlAndDispatchClose();
      }}
    >
      <aside
        className="hm-dialog hm-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hm-study-card-title"
        data-testid="study-card"
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            padding: '20px 20px 16px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <span className="hm-kbd">Study {study.id}</span>
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                {study.cite} · {formatCellValue(study.year)} · {formatCellValue(study.venueType)}
              </span>
            </div>
            <h2
              id="hm-study-card-title"
              style={{ fontSize: '1.25rem', lineHeight: 1.22, letterSpacing: '-0.02em' }}
            >
              {study.title}
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 6 }}>
              {formatCellValue(study.authors)}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="hm-icon-btn"
            aria-label="Close study card"
            onClick={() => clearUrlAndDispatchClose()}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        <div style={{ overflowY: 'auto', padding: '18px 20px 28px', display: 'grid', gap: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {paperUrl && (
              <a
                href={paperUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hm-btn hm-btn-sm"
              >
                {doiUrl ? 'Open DOI' : 'Open paper'}
                <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              className={`hm-btn hm-btn-sm ${inCompare ? 'hm-btn-primary' : ''}`}
              aria-pressed={inCompare}
              disabled={compareBlocked}
              onClick={onCompareClick}
              data-testid="study-card-compare-btn"
            >
              {inCompare ? (
                <Check size={14} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Columns2 size={14} strokeWidth={2} aria-hidden="true" />
              )}
              {inCompare ? 'In compare' : 'Add to compare'}
            </button>
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {formatCellValue(study.venue)} ({formatCellValue(study.source)})
            </span>
          </div>

          {compareNotice && (
            <p role="status" style={{ fontSize: '0.82rem', color: 'var(--safe-ink)' }}>
              {compareNotice}
            </p>
          )}

          <section aria-label="9-part tri-group matrix" style={{ display: 'grid', gap: 10 }}>
            <h3 style={{ fontSize: '0.96rem' }}>
              Nine core parts ({study.nineParts} of 9 reported)
            </h3>
            <div className="hm-nine-matrix">
              {GROUPS.map((g) => {
                const meta = getGroupMeta(g);
                const pct = Math.round((Number(study[meta.shareKey]) || 0) * 100);
                return (
                  <div key={g} className="hm-nine-col">
                    <div className="hm-nine-col-head">
                      <span className={`hm-group-badge ${meta.cssClass}`}>
                        <span className="hm-glyph" aria-hidden="true">
                          {GROUP_GLYPH[g]}
                        </span>
                        {meta.label}
                      </span>
                      <span className="hm-num" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                        {pct}%
                      </span>
                    </div>
                    {NINE_PART_MATRIX[g].map((part) => {
                      const yes = part.reported(study);
                      return (
                        <div
                          key={part.label}
                          className={`hm-nine-item ${yes ? `is-reported ${meta.cssClass}` : ''}`}
                        >
                          <span>{part.label}</span>
                          <span
                            style={{
                              fontWeight: yes ? 650 : 400,
                              color: yes ? 'var(--ink)' : 'var(--ink-muted)',
                              whiteSpace: 'nowrap',
                              fontSize: '0.72rem',
                            }}
                          >
                            {yes ? 'Reported' : 'Not reported'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Key facts">
            <dl
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '10px 16px',
                margin: 0,
                fontSize: '0.85rem',
              }}
            >
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Task</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.task)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Domain</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.domain)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Architecture</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.design)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Autonomy</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.autonomy)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Highest evidence</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.evidence)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Path to a human</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.pathToHuman)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Maintenance</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.maintenance)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Countries</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.countries)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Source database</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.source)}</dd>
              </div>
              <div>
                <dt style={{ color: 'var(--ink-muted)' }}>Risk tier</dt>
                <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>{formatCellValue(study.riskTier)}</dd>
              </div>
            </dl>
          </section>

          <section aria-label="15 blueprint parts" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 style={{ fontSize: '0.96rem' }}>
                Blueprint parts ({study.blueprintParts} of 15 reported)
              </h3>
            </div>
            <div
              aria-hidden="true"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
                gap: 3,
              }}
            >
              {BLUEPRINT_15_NAMES.map((name, idx) => {
                const reported = Boolean(study.blueprint[idx]);
                return (
                  <span
                    key={name}
                    title={`${idx + 1}. ${name}: ${reported ? 'Reported' : 'Not reported'}`}
                    style={{
                      height: 8,
                      borderRadius: 2,
                      background: reported ? 'var(--tested)' : 'var(--well)',
                      border: `1px solid ${reported ? 'var(--tested)' : 'var(--border)'}`,
                    }}
                  />
                );
              })}
            </div>
            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: 0,
                display: 'grid',
                gap: 5,
                fontSize: '0.84rem',
              }}
            >
              {BLUEPRINT_15_NAMES.map((name, idx) => {
                const reported = Boolean(study.blueprint[idx]);
                return (
                  <li
                    key={name}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-xs)',
                      border: '1px solid var(--border)',
                      background: reported ? 'var(--tested-tint)' : 'var(--surface)',
                    }}
                  >
                    <span>
                      <span className="hm-num" style={{ color: 'var(--ink-muted)', marginRight: 6 }}>
                        {idx + 1}.
                      </span>
                      {name}
                    </span>
                    <span
                      style={{
                        fontWeight: reported ? 650 : 400,
                        color: reported ? 'var(--tested)' : 'var(--ink-muted)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {reported ? 'Reported' : 'Not reported'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-label="Study notes" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <h3 style={{ fontSize: '0.96rem' }}>Notes</h3>
              <ModeSwitch place="study" />
            </div>
            {mode === 'concise' ? (
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                {formatCellValue(study.finding ?? study.contribution)}
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10, fontSize: '0.86rem' }}>
                <div>
                  <strong style={{ display: 'block', marginBottom: 2 }}>Main contribution</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>{formatCellValue(study.contribution)}</span>
                </div>
                <div>
                  <strong style={{ display: 'block', marginBottom: 2 }}>Key finding</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>{formatCellValue(study.finding)}</span>
                </div>
                <div>
                  <strong style={{ display: 'block', marginBottom: 2 }}>Limits</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>{formatCellValue(study.limitations)}</span>
                </div>
                <div>
                  <strong style={{ display: 'block', marginBottom: 2 }}>Note on maintenance</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>{formatCellValue(study.maintenanceNote)}</span>
                </div>
              </div>
            )}
          </section>

          <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            “Not reported” means that we found no evidence for it in the paper. The system may still have it.
          </p>
        </div>
      </aside>
    </div>
  );
}
