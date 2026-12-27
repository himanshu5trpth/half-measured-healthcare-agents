import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Sparkles } from 'lucide-react';
import siteContent from '../../content-in/site.json';
import {
  buildFitMarkdown,
  getFitParts,
  type ActionScope,
  type FitAnswers,
  type PatientDataChoice,
  type UtilizerChoice,
} from '../../lib/fit';
import { blueprintParts } from '../../lib/studies';

interface FitProps {
  openId: string | null;
  onHighlight: (ids: string[], label: string) => void;
  onSelectPart: (partId: string) => void;
}

const fitContent = siteContent.blueprint.fit;

export default function Fit({ openId, onHighlight, onSelectPart }: FitProps) {
  const [answers, setAnswers] = useState<FitAnswers>({
    action: 'Only reads',
    patientData: 'No',
    users: 'Staff',
  });
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const matchedParts = useMemo(() => getFitParts(answers), [answers]);
  const matchedIds = useMemo(() => matchedParts.map((p) => p.id), [matchedParts]);
  const markdown = useMemo(
    () => buildFitMarkdown(answers, matchedParts, fitContent.caveat),
    [answers, matchedParts]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'my-healthcare-agent-blueprint.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const q0 = fitContent.questions[0];
  const q1 = fitContent.questions[1];
  const q2 = fitContent.questions[2];

  return (
    <section className="bp-fit" id="fit" aria-labelledby="bp-fit-heading" data-testid="blueprint-fit">
      <div className="bp-fit-head">
        <h2 id="bp-fit-heading" className="bp-fit-title">
          {fitContent.title}
        </h2>
        <p className="bp-fit-subtitle">
          Answer three quick questions to filter the {blueprintParts.length} blueprint parts for your setting.
        </p>
      </div>

      <div className="bp-fit-questions">
        <div className="bp-fit-qcard" role="group" aria-labelledby="bp-fit-q0">
          <p id="bp-fit-q0" className="bp-fit-qtext">
            {q0.q}
          </p>
          <div className="bp-fit-chips">
            {q0.a.map((option) => (
              <button
                key={option}
                type="button"
                className="bp-chip"
                aria-pressed={answers.action === option}
                onClick={() => setAnswers((prev) => ({ ...prev, action: option as ActionScope }))}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="bp-fit-qcard" role="group" aria-labelledby="bp-fit-q1">
          <p id="bp-fit-q1" className="bp-fit-qtext">
            {q1.q}
          </p>
          <div className="bp-fit-chips">
            {q1.a.map((option) => (
              <button
                key={option}
                type="button"
                className="bp-chip"
                aria-pressed={answers.patientData === option}
                onClick={() =>
                  setAnswers((prev) => ({ ...prev, patientData: option as PatientDataChoice }))
                }
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="bp-fit-qcard" role="group" aria-labelledby="bp-fit-q2">
          <p id="bp-fit-q2" className="bp-fit-qtext">
            {q2.q}
          </p>
          <div className="bp-fit-chips">
            {q2.a.map((option) => (
              <button
                key={option}
                type="button"
                className="bp-chip"
                aria-pressed={answers.users === option}
                onClick={() => setAnswers((prev) => ({ ...prev, users: option as UtilizerChoice }))}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bp-fit-result">
        <div className="bp-fit-result-head">
          <div className="bp-fit-count" aria-live="polite" data-testid="fit-count">
            {fitContent.result}: <span>{matchedParts.length}</span> of {blueprintParts.length} parts
          </div>

          <div className="bp-fit-actions">
            <button
              type="button"
              className="hm-btn hm-btn-primary hm-btn-sm"
              onClick={() =>
                onHighlight(
                  matchedIds,
                  `Showing ${matchedIds.length} parts matched to your answers.`
                )
              }
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Highlight on diagram</span>
            </button>
            <button type="button" className="hm-btn hm-btn-sm" onClick={handleCopy}>
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
            </button>
            <button type="button" className="hm-btn hm-btn-sm" onClick={handleDownload}>
              <Download size={14} aria-hidden="true" />
              <span>{fitContent.download}</span>
            </button>
          </div>
        </div>

        <div className="sr-only" aria-live="polite">
          {copied ? 'Copied Markdown to clipboard' : ''}
        </div>

        <div className="bp-fit-part-chips" aria-label="Matched blueprint parts">
          {matchedParts.map((part) => (
            <button
              key={part.id}
              type="button"
              className={`bp-fit-part-btn${part.id === openId ? ' is-active' : ''}`}
              onClick={() => onSelectPart(part.id)}
            >
              <span className="bp-fit-part-step">{part.step}</span>
              <span>{part.title}</span>
            </button>
          ))}
        </div>

        <p className="bp-fit-caveat">{fitContent.caveat}</p>
      </div>
    </section>
  );
}
