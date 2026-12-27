import { useEffect, useId, useRef, useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { useMode, type Mode } from '../lib/mode';

/** What changes at each place that has the switch. */
const HELP = {
  demo: {
    concise: 'One short sentence for each step.',
    verbose: 'The same sentence, and what the system does in detail.',
  },
  findings: {
    concise: 'Each result in one or two sentences.',
    verbose: 'Also the intervals and how to read the numbers.',
  },
  part: {
    concise: 'What the part does, in one sentence.',
    verbose: 'Also how the part works.',
  },
  study: {
    concise: 'The main finding.',
    verbose: 'Also the contribution, the limits, and maintenance.',
  },
  names: {
    concise: 'Column names in everyday words, such as “Job of the agent”.',
    verbose: 'The terms of the paper, such as “Healthcare task”.',
  },
} as const;

const MODES: { id: Mode; label: string }[] = [
  { id: 'concise', label: 'Concise' },
  { id: 'verbose', label: 'Verbose' },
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
      <div className="hm-mode-switch" role="group" aria-label="Amount of detail">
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
        aria-label="What Concise and Verbose show"
        aria-expanded={open}
        aria-controls={helpId}
        onClick={() => setOpen((v) => !v)}
      >
        <CircleHelp size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="hm-mode-help" id={helpId} role="note" data-testid="mode-help">
          <p>
            <strong>Concise.</strong> {HELP[place].concise}
          </p>
          <p>
            <strong>Verbose.</strong> {HELP[place].verbose}
          </p>
          <p className="hm-mode-help-foot">The numbers are the same in both. Your choice holds on every page.</p>
        </div>
      )}
    </div>
  );
}
