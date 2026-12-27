import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight } from 'lucide-react';
import { studies } from '../../lib/studies';
import GroupTag from './GroupTag';

interface PillarSpec {
  key: 'canDo' | 'tested' | 'safe';
  cssKey: 'can-do' | 'tested' | 'safe';
  label: string;
  target: number;
  lo: number;
  hi: number;
  summary: string;
  parts: string;
  count: number;
}

export interface BalanceSculptureProps {
  onPickStudies?: (title: string, ids: number[]) => void;
}

const PILLARS: PillarSpec[] = [
  {
    key: 'canDo',
    cssKey: 'can-do',
    label: 'Can do',
    target: 71,
    lo: 66,
    hi: 76,
    summary: 'Unweighted share of three abilities',
    parts: 'Memory, planning, tools',
    count: studies.filter((s) => s.canDoShare > 0).length,
  },
  {
    key: 'tested',
    cssKey: 'tested',
    label: 'Tested',
    target: 40,
    lo: 34,
    hi: 46,
    summary: 'Unweighted share of three checks',
    parts: 'Real-world data, expert review, prospective',
    count: studies.filter((s) => s.testedShare > 0).length,
  },
  {
    key: 'safe',
    cssKey: 'safe',
    label: 'Safe',
    target: 25,
    lo: 21,
    hi: 30,
    summary: 'Unweighted share of three safeguards',
    parts: 'Path to a human, named rule, maintenance',
    count: studies.filter((s) => s.safeShare > 0).length,
  },
];

export default function BalanceSculpture({ onPickStudies }: BalanceSculptureProps) {
  const [progress, setProgress] = useState(1);

  const studyGroups = useMemo(
    () => ({
      canDo: studies.filter((s) => s.canDoShare > 0).map((s) => s.id),
      tested: studies.filter((s) => s.testedShare > 0).map((s) => s.id),
      safe: studies.filter((s) => s.safeShare > 0).map((s) => s.id),
    }),
    []
  );

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setProgress(1);
      return;
    }

    setProgress(0);
    const start = performance.now();
    const duration = 820;
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="res-sculpture-scene">
      <div
        className="res-sculpture-stage"
        role="region"
        aria-label="Average share of reported parts across 147 studies: Can do 71 percent, Tested 40 percent, Safe 25 percent"
      >
        {PILLARS.map((p) => {
          const shown = Math.round(p.target * progress);
          const colorVar = `var(--${p.cssKey})`;
          const textVar = p.cssKey === 'safe' ? 'var(--safe-ink)' : colorVar;
          const shapeRadius =
            p.cssKey === 'can-do' ? '999px' : p.cssKey === 'tested' ? '2px' : '1px';
          const shapeTransform =
            p.cssKey === 'safe'
              ? 'translate(-50%, -50%) rotate(45deg)'
              : 'translate(-50%, -50%)';

          return (
            <div key={p.key} className="res-pillar" data-group={p.cssKey}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <GroupTag group={p.key} />
                <span className="hm-num" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                  95% CI {p.lo} to {p.hi}%
                </span>
              </div>

              <div className="res-pillar-track" aria-hidden="true">
                <div className="res-pillar-grid" />
                <div
                  className={`res-pillar-bar ${p.cssKey}`}
                  style={{ height: `${Math.max(4, p.target * progress)}%` }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <span
                  className="hm-num"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3rem)',
                    fontWeight: 700,
                    lineHeight: 1,
                    color: textVar,
                  }}
                >
                  {shown}%
                </span>
                <span className="hm-num" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  {p.count} of 147 report any
                </span>
              </div>

              <div className="res-ci-rail" aria-hidden="true">
                <div
                  className="res-ci-band"
                  style={{
                    left: `${p.lo}%`,
                    width: `${p.hi - p.lo}%`,
                    background: colorVar,
                  }}
                />
                <div
                  className="res-ci-cap"
                  style={{ left: `${p.lo}%`, background: colorVar }}
                />
                <div
                  className="res-ci-cap"
                  style={{ left: `${p.hi}%`, background: colorVar }}
                />
                <div
                  className="res-ci-dot"
                  style={{
                    left: `${p.target}%`,
                    background: colorVar,
                    borderRadius: shapeRadius,
                    transform: shapeTransform,
                  }}
                />
              </div>

              <div style={{ display: 'grid', gap: 2 }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink)' }}>
                  {p.parts}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{p.summary}</span>
              </div>

              {onPickStudies ? (
                <button
                  type="button"
                  className="hm-btn hm-btn-sm"
                  style={{ justifyContent: 'space-between', width: '100%' }}
                  onClick={() =>
                    onPickStudies(`Studies with any ${p.label} part`, studyGroups[p.key])
                  }
                >
                  <span>View {p.count} studies</span>
                  <ArrowDownRight size={14} aria-hidden="true" />
                </button>
              ) : (
                <a
                  href="#fig-20_venn"
                  className="hm-btn hm-btn-sm"
                  style={{ justifyContent: 'space-between', width: '100%' }}
                >
                  <span>See overlap diagram</span>
                  <ArrowDownRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          );
        })}
      </div>
      <p style={{ marginTop: 12, fontSize: '0.82rem', color: 'var(--ink-muted)', lineHeight: 1.45, maxWidth: '88ch' }}>
        Scope note: 71%, 40%, and 25% are unweighted means of three selected items reported per group across the 147 reviewed studies. They are not universal capability, testing, or clinical safety scores.
      </p>
    </div>
  );
}
