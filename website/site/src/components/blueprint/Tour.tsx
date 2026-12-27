import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Compass, Play, X } from 'lucide-react';
import { BASE } from '../../lib/base';
import { blueprintParts } from '../../lib/studies';

interface TourProps {
  tourIndex: number | null;
  onStart: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLeave: () => void;
}

export default function Tour({ tourIndex, onStart, onPrev, onNext, onLeave }: TourProps) {
  const total = blueprintParts.length;
  const isActive = tourIndex !== null && tourIndex >= 0 && tourIndex < total;
  const activePart = isActive ? blueprintParts[tourIndex] : null;

  useEffect(() => {
    if (!isActive) return;

    const onKeyDown = (ev: KeyboardEvent) => {
      // Do not hijack keys inside inputs or while StudyCard modal is open
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[data-testid="study-card"]')) {
        return;
      }

      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        onPrev();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        onNext();
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        onLeave();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, onPrev, onNext, onLeave]);

  if (!isActive || !activePart) {
    return (
      <div className="bp-tour-bar" data-testid="blueprint-tour">
        <div className="bp-tour-info">
          <div className="bp-tour-eyebrow">
            <Compass size={14} aria-hidden="true" />
            <span>Guided tour</span>
          </div>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
            Walk through all {total} parts in order from A1 through C4.
          </p>
        </div>
        <div className="bp-tour-actions">
          <a className="hm-btn hm-btn-sm" href={`${BASE}?story=triage`}>
            <Play size={15} aria-hidden="true" />
            Play Demo Story
          </a>
          <button type="button" className="hm-btn hm-btn-primary hm-btn-sm" onClick={onStart}>
            Start tour
          </button>
        </div>
      </div>
    );
  }

  const progressPct = ((tourIndex + 1) / total) * 100;

  return (
    <div
      className="bp-tour-bar is-active"
      data-testid="blueprint-tour"
      role="region"
      aria-label="Guided blueprint tour"
    >
      <div className="bp-tour-info">
        <div className="bp-tour-eyebrow">
          <span className="hm-mono" data-testid="tour-progress">
            {tourIndex + 1} of {total}
          </span>
          <span className="bp-badge-step">{activePart.step}</span>
        </div>
        <div className="bp-tour-current" aria-live="polite">
          {activePart.title}
        </div>
        <div className="bp-tour-progress-track" aria-hidden="true">
          <div className="bp-tour-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="bp-tour-actions">
        <button
          type="button"
          className="bp-tool-btn"
          onClick={onPrev}
          disabled={tourIndex === 0}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back</span>
        </button>
        <button
          type="button"
          className="bp-tool-btn"
          onClick={onNext}
          disabled={tourIndex === total - 1}
        >
          <span>Next</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
        <button type="button" className="bp-tool-btn" onClick={onLeave}>
          <X size={14} aria-hidden="true" />
          <span>Leave tour</span>
        </button>
      </div>
    </div>
  );
}
