import { useEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_15_NAMES,
  formatCellValue,
  getStudyById,
  openStudyCard,
  type Study,
} from '../../lib/studies';
import { useCompareIds } from './compareStore';
import { BlueprintBarcode } from './cells';

interface CompareRowDef {
  id: string;
  label: string;
  render: (s: Study) => React.ReactNode;
  compareKey: (s: Study) => string;
}

interface CompareSection {
  title: string;
  rows: CompareRowDef[];
}

function boolText(v: boolean): string {
  return v ? 'Reported' : 'Not reported';
}

function pctText(v: number): string {
  return `${Math.round((v || 0) * 100)}%`;
}

const COMPARE_SECTIONS: CompareSection[] = [
  {
    title: 'Overview',
    rows: [
      {
        id: 'year',
        label: 'Year',
        render: (s) => <span className="hm-num">{formatCellValue(s.year)}</span>,
        compareKey: (s) => formatCellValue(s.year),
      },
      {
        id: 'venueType',
        label: 'Venue type',
        render: (s) => formatCellValue(s.venueType),
        compareKey: (s) => formatCellValue(s.venueType),
      },
      {
        id: 'task',
        label: 'Healthcare task',
        render: (s) => formatCellValue(s.task),
        compareKey: (s) => formatCellValue(s.task),
      },
      {
        id: 'domain',
        label: 'Clinical domain',
        render: (s) => formatCellValue(s.domain),
        compareKey: (s) => formatCellValue(s.domain),
      },
      {
        id: 'riskTier',
        label: 'Risk of use',
        render: (s) => formatCellValue(s.riskTier),
        compareKey: (s) => formatCellValue(s.riskTier),
      },
      {
        id: 'design',
        label: 'Architecture',
        render: (s) => formatCellValue(s.design),
        compareKey: (s) => formatCellValue(s.design),
      },
      {
        id: 'autonomy',
        label: 'Autonomy level',
        render: (s) => formatCellValue(s.autonomy),
        compareKey: (s) => formatCellValue(s.autonomy),
      },
    ],
  },
  {
    title: 'Three group shares',
    rows: [
      {
        id: 'canDoShare',
        label: 'Can do share',
        render: (s) => <strong className="hm-num" style={{ color: 'var(--can-do)' }}>{pctText(s.canDoShare)}</strong>,
        compareKey: (s) => pctText(s.canDoShare),
      },
      {
        id: 'testedShare',
        label: 'Tested share',
        render: (s) => <strong className="hm-num" style={{ color: 'var(--tested)' }}>{pctText(s.testedShare)}</strong>,
        compareKey: (s) => pctText(s.testedShare),
      },
      {
        id: 'safeShare',
        label: 'Safe share',
        render: (s) => <strong className="hm-num" style={{ color: 'var(--safe-ink)' }}>{pctText(s.safeShare)}</strong>,
        compareKey: (s) => pctText(s.safeShare),
      },
      {
        id: 'blueprintParts',
        label: 'Blueprint parts',
        render: (s) => <BlueprintBarcode blueprint={s.blueprint} count={s.blueprintParts} compact />,
        compareKey: (s) => String(s.blueprintParts),
      },
    ],
  },
  {
    title: 'Key facts',
    rows: [
      { id: 'planning', label: 'Planning', render: (s) => boolText(s.planning), compareKey: (s) => boolText(s.planning) },
      { id: 'memory', label: 'Memory', render: (s) => boolText(s.memory), compareKey: (s) => boolText(s.memory) },
      { id: 'tools', label: 'Tools', render: (s) => boolText(s.tools), compareKey: (s) => boolText(s.tools) },
      { id: 'acts', label: 'Acts on its own', render: (s) => boolText(s.acts), compareKey: (s) => boolText(s.acts) },
      { id: 'realData', label: 'Real-world data', render: (s) => boolText(s.realData), compareKey: (s) => boolText(s.realData) },
      { id: 'expertReview', label: 'Expert review', render: (s) => boolText(s.expertReview), compareKey: (s) => boolText(s.expertReview) },
      { id: 'prospective', label: 'Prospective data', render: (s) => boolText(s.prospective), compareKey: (s) => boolText(s.prospective) },
      { id: 'pilot', label: 'Pilot', render: (s) => boolText(s.pilot), compareKey: (s) => boolText(s.pilot) },
      { id: 'pathToHuman', label: 'Path to a human', render: (s) => boolText(s.pathToHuman), compareKey: (s) => boolText(s.pathToHuman) },
      { id: 'namedRule', label: 'Named rule', render: (s) => boolText(s.namedRule), compareKey: (s) => boolText(s.namedRule) },
      { id: 'maintenance', label: 'Maintenance', render: (s) => formatCellValue(s.maintenance), compareKey: (s) => formatCellValue(s.maintenance) },
      { id: 'evidence', label: 'Highest evidence', render: (s) => formatCellValue(s.evidence), compareKey: (s) => formatCellValue(s.evidence) },
    ],
  },
  {
    title: '15 blueprint parts',
    rows: BLUEPRINT_15_NAMES.map((name, idx) => ({
      id: `bp-${idx}`,
      label: `${idx + 1}. ${name}`,
      render: (s: Study) => (
        <span style={{ fontWeight: s.blueprint[idx] ? 650 : 400, color: s.blueprint[idx] ? 'var(--ink)' : 'var(--ink-muted)' }}>
          {s.blueprint[idx] ? 'Reported' : 'Not reported'}
        </span>
      ),
      compareKey: (s: Study) => (s.blueprint[idx] ? 'Reported' : 'Not reported'),
    })),
  },
  {
    title: 'Notes',
    rows: [
      {
        id: 'finding',
        label: 'Key finding',
        render: (s) => <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{formatCellValue(s.finding)}</span>,
        compareKey: (s) => formatCellValue(s.finding),
      },
      {
        id: 'limitations',
        label: 'Limits',
        render: (s) => <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{formatCellValue(s.limitations)}</span>,
        compareKey: (s) => formatCellValue(s.limitations),
      },
    ],
  },
];

export default function Compare() {
  const { ids, remove, clear } = useCompareIds();
  const [open, setOpen] = useState(false);
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const selectedStudies = useMemo(
    () => ids.map((id) => getStudyById(id)).filter((s): s is Study => Boolean(s)),
    [ids]
  );

  useEffect(() => {
    if (selectedStudies.length === 0 && open) {
      setOpen(false);
    }
  }, [selectedStudies.length, open]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => closeBtnRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (selectedStudies.length === 0) return null;

  const closeModal = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <div
        className="hm-compare-tray no-print"
        role="region"
        aria-label="Study comparison tray"
        data-testid="compare-tray"
      >
        <div className="hm-compare-chips">
          <span className="hm-mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginRight: 4 }}>
            Compare ({selectedStudies.length}/4)
          </span>
          {selectedStudies.map((s) => (
            <span key={s.id} className="hm-compare-chip">
              <span>{s.cite}</span>
              <button
                type="button"
                aria-label={`Remove ${s.cite} from compare`}
                onClick={() => remove(s.id)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="hm-btn hm-btn-sm"
            onClick={() => clear()}
          >
            <Trash2 size={13} aria-hidden="true" />
            Clear
          </button>
          <button
            ref={triggerRef}
            type="button"
            className="hm-btn hm-btn-primary hm-btn-sm"
            onClick={() => setOpen(true)}
            data-testid="open-compare-btn"
          >
            <Columns2 size={14} aria-hidden="true" />
            Compare {selectedStudies.length}
          </button>
        </div>
      </div>

      {open && (
        <div
          className="hm-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="hm-dialog hm-compare-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hm-compare-title"
            data-testid="compare-modal"
          >
            <header
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '16px 20px',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <div>
                <h2 id="hm-compare-title" style={{ fontSize: '1.25rem' }}>
                  Side-by-side comparison ({selectedStudies.length} studies)
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  “Not reported” means that we found no evidence for it in the paper. The system may still have it.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={highlightDiff}
                    onChange={(e) => setHighlightDiff(e.target.checked)}
                    style={{ accentColor: 'var(--safe)' }}
                  />
                  Highlight differences
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={onlyDiff}
                    onChange={(e) => setOnlyDiff(e.target.checked)}
                    disabled={selectedStudies.length < 2}
                    style={{ accentColor: 'var(--can-do)' }}
                  />
                  Only differences
                </label>
                <button
                  type="button"
                  className="hm-btn hm-btn-sm"
                  onClick={() => clear()}
                >
                  Clear
                </button>
                <button
                  ref={closeBtnRef}
                  type="button"
                  className="hm-icon-btn"
                  aria-label="Close comparison"
                  onClick={closeModal}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </header>

            <p className="hm-compare-scroll-hint">
              Scroll sideways or press Tab and use arrow keys on narrow screens to view all columns.
            </p>

            <div
              className="hm-compare-scroll"
              role="region"
              aria-label="Side-by-side study comparison table"
              tabIndex={0}
            >
              <table className="hm-compare-table">
                <thead>
                  <tr>
                    <th scope="col" className="hm-compare-label">Field</th>
                    {selectedStudies.map((s) => (
                      <th key={s.id} scope="col" style={{ minWidth: 200, background: 'var(--surface)' }}>
                        <div style={{ display: 'grid', gap: 6 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <span className="hm-kbd">Study {s.id}</span>
                            <button
                              type="button"
                              className="hm-icon-btn"
                              style={{ minWidth: 28, height: 28, padding: 0 }}
                              aria-label={`Remove ${s.cite} from comparison`}
                              onClick={() => remove(s.id)}
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="hm-study-btn"
                            style={{ whiteSpace: 'normal' }}
                            onClick={() => openStudyCard(s.id)}
                          >
                            {s.cite}
                          </button>
                          <span style={{ fontSize: '0.76rem', fontWeight: 400, color: 'var(--ink-muted)' }}>
                            {s.title}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_SECTIONS.map((section) => {
                    const visibleRows = section.rows.filter((row) => {
                      if (!onlyDiff || selectedStudies.length < 2) return true;
                      const first = row.compareKey(selectedStudies[0]);
                      return selectedStudies.some((s) => row.compareKey(s) !== first);
                    });
                    if (visibleRows.length === 0) return null;
                    return (
                      <FragmentGroup
                        key={section.title}
                        title={section.title}
                        colSpan={selectedStudies.length + 1}
                        rows={visibleRows}
                        studies={selectedStudies}
                        highlightDiff={highlightDiff}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function FragmentGroup({
  title,
  colSpan,
  rows,
  studies,
  highlightDiff,
}: {
  title: string;
  colSpan: number;
  rows: CompareRowDef[];
  studies: Study[];
  highlightDiff: boolean;
}) {
  return (
    <>
      <tr className="hm-compare-group-row">
        <th colSpan={colSpan} scope="colgroup">
          {title}
        </th>
      </tr>
      {rows.map((row) => {
        const isDiff =
          studies.length > 1 &&
          studies.some((s) => row.compareKey(s) !== row.compareKey(studies[0]));
        return (
          <tr
            key={row.id}
            className={`hm-compare-row ${highlightDiff && isDiff ? 'is-diff' : ''}`}
          >
            <th scope="row" className="hm-compare-label">
              {row.label}
            </th>
            {studies.map((s) => (
              <td key={s.id}>{row.render(s)}</td>
            ))}
          </tr>
        );
      })}
    </>
  );
}
