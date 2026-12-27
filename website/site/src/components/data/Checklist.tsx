import { useMemo, useState } from 'react';
import { Check, Copy, Download, Printer, RotateCcw } from 'lucide-react';
import {
  CHECKLIST_EXAMPLE_LABELS,
  CHECKLIST_OPTIONS,
  checklistData,
  countByOption,
  createEmptySelections,
  formatChecklistMarkdown,
  getExampleSelections,
  type ChecklistItem,
  type ChecklistOption,
  type ChecklistSelections,
} from '../../lib/checklist';

export default function Checklist() {
  const [selections, setSelections] = useState<ChecklistSelections>(() =>
    createEmptySelections()
  );
  const [activeExample, setActiveExample] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [liveMsg, setLiveMsg] = useState('');

  const groups = useMemo(() => {
    const out: Array<{ name: string; items: ChecklistItem[] }> = [];
    for (const item of checklistData.items) {
      const last = out[out.length - 1];
      if (!last || last.name !== item.group) {
        out.push({ name: item.group, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return out;
  }, []);

  const counts = useMemo(() => countByOption(selections), [selections]);
  const answeredCount =
    counts.Reported + counts['Not reported'] + counts['Does not apply'] + counts.Unsure;

  const setItem = (position: number, value: ChecklistOption) => {
    setActiveExample(null);
    setSelections((prev) => ({ ...prev, [position]: value }));
  };

  const applyExample = (studyId: number) => {
    const next = getExampleSelections(studyId);
    setSelections(next);
    setActiveExample(studyId);
    const label = CHECKLIST_EXAMPLE_LABELS[studyId] ?? `Study ${studyId}`;
    setLiveMsg(`Loaded example ${label}. ${countByOption(next).Reported} items set to Reported.`);
  };

  const reset = () => {
    setSelections(createEmptySelections());
    setActiveExample(null);
    setLiveMsg('Checklist cleared.');
  };

  const buildMarkdown = () =>
    formatChecklistMarkdown(
      selections,
      activeExample ? CHECKLIST_EXAMPLE_LABELS[activeExample] : null
    );

  const copyMarkdown = async () => {
    const md = buildMarkdown();
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = md;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    setCopied(true);
    setLiveMsg('Checklist copied as Markdown.');
    window.setTimeout(() => setCopied(false), 2200);
  };

  const downloadMarkdown = () => {
    const md = buildMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeExample
      ? `checklist-study-${activeExample}.md`
      : 'healthcare-agent-checklist.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setLiveMsg('Checklist Markdown file downloaded.');
  };

  const printChecklist = () => {
    window.print();
  };

  return (
    <div className="hm-card hm-checklist-card" data-testid="checklist-widget">
      <div className="hm-checklist-head">
        <h2>{checklistData.title}</h2>
        <p style={{ color: 'var(--ink-muted)' }}>{checklistData.intro}</p>
        <p className="hm-checklist-note">{checklistData.caveat}</p>
      </div>

      <div className="hm-checklist-controls no-print">
        <div className="hm-checklist-examples" role="group" aria-label="Pre-fill with example study">
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)', marginRight: 4 }}>
            Fill from study:
          </span>
          {checklistData.examples.map((id) => {
            const label = CHECKLIST_EXAMPLE_LABELS[id] ?? `Study ${id}`;
            return (
              <button
                key={id}
                type="button"
                className="hm-pill-btn"
                aria-pressed={activeExample === id}
                onClick={() => applyExample(id)}
                data-testid={`checklist-example-${id}`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="hm-checklist-actions">
          <button type="button" className="hm-btn hm-btn-sm" onClick={reset}>
            <RotateCcw size={14} aria-hidden="true" />
            Reset
          </button>
          <button type="button" className="hm-btn hm-btn-sm" onClick={copyMarkdown}>
            {copied ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
          <button type="button" className="hm-btn hm-btn-sm" onClick={downloadMarkdown}>
            <Download size={14} aria-hidden="true" />
            Download .md
          </button>
          <button type="button" className="hm-btn hm-btn-sm" onClick={printChecklist}>
            <Printer size={14} aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <div className="hm-checklist-tally" aria-label="Selection counts">
        <span data-testid="checklist-reported-count">
          Reported: <strong className="hm-num">{counts.Reported}</strong>
        </span>
        <span>
          Not reported: <strong className="hm-num">{counts['Not reported']}</strong>
        </span>
        <span>
          Does not apply: <strong className="hm-num">{counts['Does not apply']}</strong>
        </span>
        <span>
          Unsure: <strong className="hm-num">{counts.Unsure}</strong>
        </span>
        <span>
          Selected: <strong className="hm-num">{answeredCount}/15</strong>
        </span>
        {activeExample !== null && (
          <span>
            Example: <strong>{CHECKLIST_EXAMPLE_LABELS[activeExample]}</strong>
          </span>
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveMsg}
      </div>

      <div style={{ display: 'grid', gap: 12 }}>
        {groups.map((group) => (
          <div key={group.name} className="hm-checklist-group">
            <h3 className="hm-checklist-group-title">{group.name}</h3>
            {group.items.map((item) => {
              const selected = selections[item.position];
              return (
                <div key={item.position} className="hm-checklist-row">
                  <div className="hm-checklist-q">
                    <span className="hm-checklist-q-text">
                      <span className="hm-num" style={{ color: 'var(--ink-muted)', marginRight: 6 }}>
                        {item.position + 1}.
                      </span>
                      {item.question}
                    </span>
                    <span className="hm-checklist-q-meta">
                      {item.studies} of 147 studies reported this
                    </span>
                  </div>

                  <fieldset className="hm-checklist-radios">
                    <legend className="sr-only">
                      Question {item.position + 1}: {item.question}
                    </legend>
                    {CHECKLIST_OPTIONS.map((opt) => {
                      const isSel = selected === opt;
                      return (
                        <label
                          key={opt}
                          className={`hm-radio-opt ${isSel ? 'is-selected' : ''}`}
                        >
                          <input
                            type="radio"
                            name={`hm-cl-${item.position}`}
                            value={opt}
                            checked={isSel}
                            onChange={() => setItem(item.position, opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <p className="hm-checklist-note">{checklistData.noteOnMaintenance}</p>
    </div>
  );
}
