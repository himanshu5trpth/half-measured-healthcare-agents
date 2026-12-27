import { useEffect, useId, useRef, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { useMode, type Mode } from '../lib/mode';

/** What changes at each place that has the switch. */
const HELP = {
  demo: {
    concise: 'A short description of each step.',
    verbose: 'Each step includes details about how the system works.',
  },
  findings: {
    concise: 'Each result in one or two sentences.',
    verbose: 'Includes intervals and explains how to read them.',
  },
  part: {
    concise: 'What the part does, in one sentence.',
    verbose: 'Includes how the part works.',
  },
  study: {
    concise: 'The main finding.',
    verbose: 'Includes the contribution, limitations, and maintenance.',
  },
  names: {
    concise: 'Column names in everyday words, such as “Job of the agent”.',
    verbose: 'The terms of the paper, such as “Healthcare task”.',
  },
} as const;

const MODES: { id: Mode; label: string }[] = [
  { id: 'concise', label: 'Everyday terms' },
  { id: 'verbose', label: 'Research terms' },
];

export default function ModeSwitch({ place }: { place: keyof typeof HELP }) {
  const [mode, setMode] = useMode();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const helpId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // Escape closes the help and not the study card behind it
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div className="hm-mode-wrap" ref={wrapRef} data-testid="mode-switch" data-place={place}>
      <div className="hm-mode-switch" role="group" aria-label="Language and detail">
        <span className={`hm-mode-pill${mode === 'verbose' ? ' is-right' : ''}`} aria-hidden="true" />
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className="hm-mode-btn"
            aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            data-mode-option={m.id}
          >
            {m.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="hm-mode-help-btn"
        aria-label="How Everyday terms and Research terms differ"
        aria-expanded={open}
        aria-controls={helpId}
        onClick={() => setOpen((v) => !v)}
      >
        <CircleHelp size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="hm-mode-help" id={helpId} role="note" data-testid="mode-help">
          <p>
            <strong>Everyday terms.</strong> {HELP[place].concise}
          </p>
          <p>
            <strong>Research terms.</strong> {HELP[place].verbose}
          </p>
          <p className="hm-mode-help-foot">Only the wording and level of detail change. Your choice applies across the site.</p>
        </div>
      )}
    </div>
  );
}
