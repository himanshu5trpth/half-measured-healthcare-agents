import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Link2, Search, X } from 'lucide-react';
import { useMode } from '../../lib/mode';
import { formatPartStudyCount } from '../../lib/fit';
import ModeSwitch from '../ModeSwitch';
import {
  blueprintData,
  blueprintParts,
  matchesBlueprintFilter,
  openStudyCard,
  studies,
  type BlueprintPart,
} from '../../lib/studies';

const GROUP_ORDER = ['People', 'A', 'B', 'C'] as const;

interface PartPanelProps {
  part: BlueprintPart | null;
  onClose: () => void;
  onStartTour: () => void;
  onOpenStep?: (partId: string) => void;
}

export function PartPanel({ part, onClose, onStartTour, onOpenStep }: PartPanelProps) {
  const [mode] = useMode();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [part?.id]);

  const matchingStudies = useMemo(() => {
    if (!part || !part.filter) return [];
    return studies.filter((s) => matchesBlueprintFilter(s, part.filter));
  }, [part]);

  const copyPartLink = async () => {
    if (!part || typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('part', part.id);
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  if (!part) {
    return (
      <aside className="bp-panel" aria-label="Blueprint part details" data-testid="blueprint-panel">
        <div className="bp-panel-empty">
          <div className="bp-badge-group">35 parts</div>
          <h2 className="bp-panel-title">Inspect any part</h2>
          <p className="bp-panel-desc" style={{ color: 'var(--ink-muted)' }}>
            Select a box on the diagram or choose a part from the list below to see what it does, how to build it, and which studies report it.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
            <button type="button" className="hm-btn hm-btn-primary hm-btn-sm" onClick={onStartTour}>
              Start tour
            </button>
            {onOpenStep && (
              <button
                type="button"
                className="hm-btn hm-btn-sm"
                onClick={() => onOpenStep('core')}
              >
                Inspect Agent Core
              </button>
            )}
          </div>
        </div>
      </aside>
    );
  }

  const groupLabel = blueprintData.groups[part.group] ?? part.group;
  const countText = formatPartStudyCount(part.studies);

  return (
    <aside
      className="bp-panel"
      aria-label={`Details for ${part.title}`}
      data-testid="blueprint-panel"
      data-active-part={part.id}
    >
      <div className="bp-panel-header">
        <div style={{ minWidth: 0 }}>
          <div className="bp-panel-badges">
            <span className={`bp-badge-group group-${part.group}`}>{groupLabel}</span>
            <span className="bp-badge-step">{part.step}</span>
          </div>
          <h2 className="bp-panel-title">{part.title}</h2>
        </div>
        <button
          type="button"
          className="bp-tool-btn"
          aria-label="Close part panel"
          onClick={onClose}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="bp-panel-body">
        <div className="bp-panel-col">
          <div style={{ display: 'grid', gap: '6px' }}>
            <ModeSwitch place="part" />
            <p className="bp-panel-desc">{part.simple}</p>
            {mode === 'verbose' && <p className="bp-panel-desc">{part.does}</p>}
          </div>

          <div className="bp-panel-section">
            <h3 className="bp-section-label">How to build it</h3>
            <ol className="bp-how-list">
              {part.how.map((stepText, idx) => (
                <li key={idx}>{stepText}</li>
              ))}
            </ol>
          </div>
        </div>

        <div className="bp-panel-col">
          <div className="bp-panel-section">
            <div className="bp-gap-box">
              <div className="bp-count-row">
                <h3 className="bp-section-label">What the studies report</h3>
                <span className="bp-count-pill" data-testid="part-study-count">
                  {countText}
                </span>
              </div>
              <p style={{ fontSize: '0.88rem', lineHeight: 1.5, color: 'var(--ink)' }}>{part.gap}</p>
            </div>
          </div>

          <div className="bp-panel-section">
            <div className="bp-count-row">
              <h3 className="bp-section-label">Studies behind this count</h3>
              {part.filter && (
                <span className="hm-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  {matchingStudies.length} shown
                </span>
              )}
            </div>

            {matchingStudies.length > 0 ? (
              <ul
                className="bp-study-list"
                style={{ listStyle: 'none', margin: 0, padding: '0 4px 0 0' }}
                aria-label={`Studies for ${part.title}`}
              >
                {matchingStudies.map((study) => (
                  <li key={study.id}>
                    <button
                      type="button"
                      className="bp-study-item"
                      onClick={() => openStudyCard(study.id)}
                    >
                      <span className="bp-study-cite" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span>{study.cite}</span>
                        <ChevronRight size={13} aria-hidden="true" />
                      </span>
                      <span className="bp-study-title">{study.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                {part.studies === 0
                  ? 'No completed studies were found for this part in the review of 147 studies.'
                  : 'This part was not linked to a single study filter in the dataset.'}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bp-panel-actions">
        <button type="button" className="hm-btn hm-btn-sm" onClick={copyPartLink}>
          {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
          <span>{copied ? 'Link copied' : 'Copy link to part'}</span>
        </button>
        <span className="sr-only" aria-live="polite">
          {copied ? `Direct link to ${part.title} copied` : ''}
        </span>
      </div>
    </aside>
  );
}

interface PartDirectoryProps {
  openId: string | null;
  highlightedIds: string[];
  onSelect: (partId: string) => void;
}

export function PartDirectory({ openId, highlightedIds, onSelect }: PartDirectoryProps) {
  const [query, setQuery] = useState('');
  const highlightSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (part: BlueprintPart) => {
      if (!q) return true;
      const groupName = blueprintData.groups[part.group] ?? part.group;
      return (
        part.title.toLowerCase().includes(q) ||
        part.step.toLowerCase().includes(q) ||
        part.id.toLowerCase().includes(q) ||
        groupName.toLowerCase().includes(q) ||
        part.simple.toLowerCase().includes(q) ||
        part.does.toLowerCase().includes(q)
      );
    };

    return GROUP_ORDER.map((groupKey) => ({
      key: groupKey,
      label: blueprintData.groups[groupKey] ?? groupKey,
      parts: blueprintParts.filter((p) => p.group === groupKey && matches(p)),
    })).filter((g) => g.parts.length > 0);
  }, [query]);

  const totalVisible = grouped.reduce((acc, g) => acc + g.parts.length, 0);

  return (
    <section className="bp-directory" aria-labelledby="bp-directory-heading">
      <div className="bp-directory-head">
        <div style={{ display: 'grid', gap: '4px' }}>
          <h2 id="bp-directory-heading" className="bp-directory-title">
            All 35 parts by group
          </h2>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
            Useful on small screens or when searching for a specific step.
          </p>
        </div>

        <div className="bp-search-wrap">
          <Search size={15} className="bp-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="bp-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter parts..."
            aria-label="Filter blueprint parts"
          />
          {query && (
            <button
              type="button"
              className="bp-search-clear"
              aria-label="Clear filter"
              onClick={() => setQuery('')}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {totalVisible === 0 ? (
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
          No parts match "{query}". Clear the search box to see all 35 parts.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '20px' }}>
          {grouped.map((group) => (
            <div key={group.key} className="bp-dir-group">
              <h3 className="bp-dir-group-title">
                <span className={`bp-badge-group group-${group.key}`}>{group.key}</span>
                <span>{group.label}</span>
                <span className="hm-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                  {group.parts.length}
                </span>
              </h3>
              <div className="bp-dir-grid">
                {group.parts.map((part) => {
                  const isActive = part.id === openId;
                  const isHighlighted = highlightSet.has(part.id);
                  const shortCount = part.studies === null ? 'Not counted' : `${part.studies}/147`;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      aria-pressed={isActive}
                      data-dir-part-id={part.id}
                      className={`bp-dir-item${isActive ? ' is-active' : ''}${
                        isHighlighted ? ' is-highlighted' : ''
                      }`}
                      onClick={() => onSelect(part.id)}
                    >
                      <span className="bp-dir-item-top">
                        <span className="bp-dir-step">{part.step}</span>
                        <span className="bp-dir-count">{shortCount}</span>
                      </span>
                      <span className="bp-dir-name">{part.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
