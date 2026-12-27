import { useMemo, useState } from 'react';
import specRaw from '../../../data/figures/24_specification.json';
import { triColors, useIsDark } from '../../../lib/plotly';

type SpecRow = [string, string, string, string, string, string, number, number, number, number];
const allRows = specRaw as SpecRow[];

const OUTCOMES = ['All outcomes', 'Real-world data', 'Expert review', 'Prospective data'];

export default function SpecCurve() {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [outcome, setOutcome] = useState('All outcomes');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const sorted = useMemo(() => {
    const filtered =
      outcome === 'All outcomes' ? allRows : allRows.filter((r) => r[0] === outcome);
    return [...filtered].sort((a, b) => a[7] - b[7]);
  }, [outcome]);

  const width = 760;
  const topH = 220;
  const gridTop = topH + 26;
  const dimLabels = ['Outcome: prosp.', 'Coding: after', 'Both: multi', 'Missing rule', 'Scope: strict', 'Adjusted'];
  const dimRowH = 22;
  const svgH = gridTop + dimLabels.length * dimRowH + 20;
  const padL = 94;
  const padR = 18;
  const plotW = width - padL - padR;

  const yMin = -0.6;
  const yMax = 0.25;
  const yOf = (val: number) => 20 + ((yMax - val) / (yMax - yMin)) * (topH - 36);
  const xOf = (idx: number) => padL + (idx / Math.max(1, sorted.length - 1)) * plotW;

  const active = hoverIdx !== null && sorted[hoverIdx] ? sorted[hoverIdx] : null;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {OUTCOMES.map((o) => (
            <button
              key={o}
              type="button"
              className={`hm-btn hm-btn-sm ${outcome === o ? 'hm-btn-primary' : ''}`}
              onClick={() => {
                setOutcome(o);
                setHoverIdx(null);
              }}
            >
              {o}
            </button>
          ))}
        </div>
        <span className="res-pill-count hm-num">{sorted.length} specifications</span>
      </div>

      <div className="res-note" aria-live="polite">
        {active
          ? `${active[0]} | Est ${(active[7] * 100).toFixed(1)} pts (95% CI ${(active[8] * 100).toFixed(1)} to ${(active[9] * 100).toFixed(1)}) | n=${active[6]} | ${active[1]}, both: ${active[2]}, adjust: ${active[5] === 'nan' ? 'None' : active[5]}`
          : 'Hover across the curve to read the estimate, 95% interval, sample size, and choices.'}
      </div>

      <div className="res-svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${svgH}`}
          style={{ width: '100%', minWidth: 600, height: 'auto', display: 'block' }}
          role="img"
          aria-label="Specification curve showing multi-agent minus single-agent differences across 288 model choices"
        >
          {/* Horizontal axis ticks */}
          {[-0.5, -0.25, 0, 0.2].map((tick) => {
            const y = yOf(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={tick === 0 ? c.ink : c.grid}
                  strokeDasharray={tick === 0 ? '4 3' : undefined}
                  strokeWidth={tick === 0 ? 1.2 : 1}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" fill={c.muted} fontSize={10} fontFamily="Azeret Mono Variable, monospace">
                  {`${Math.round(tick * 100)}`}
                </text>
              </g>
            );
          })}

          {/* Hover crosshair */}
          {hoverIdx !== null && (
            <line
              x1={xOf(hoverIdx)}
              y1={16}
              x2={xOf(hoverIdx)}
              y2={svgH - 12}
              stroke={c.ink}
              strokeWidth={1}
              strokeOpacity={0.35}
            />
          )}

          {/* Intervals and points */}
          {sorted.map((r, i) => {
            const x = xOf(i);
            const lo = Math.max(yMin, r[8]);
            const hi = Math.min(yMax, r[9]);
            const est = r[7];
            const crossesZero = r[8] <= 0 && r[9] >= 0;
            const col = crossesZero ? c.muted : est < 0 ? c.safe : c.canDo;
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={yOf(lo)}
                  x2={x}
                  y2={yOf(hi)}
                  stroke={col}
                  strokeWidth={sorted.length > 120 ? 1 : 2}
                  strokeOpacity={0.4}
                />
                <circle cx={x} cy={yOf(est)} r={hoverIdx === i ? 4 : 2.1} fill={col} />
                <rect
                  x={x - plotW / sorted.length / 2}
                  y={14}
                  width={Math.max(2, plotW / sorted.length)}
                  height={svgH - 24}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              </g>
            );
          })}

          {/* Choice grid rows */}
          {dimLabels.map((lbl, di) => (
            <g key={lbl}>
              <text
                x={padL - 8}
                y={gridTop + di * dimRowH + 14}
                textAnchor="end"
                fill={c.muted}
                fontSize={10}
              >
                {lbl}
              </text>
              <line
                x1={padL}
                y1={gridTop + di * dimRowH + 10}
                x2={width - padR}
                y2={gridTop + di * dimRowH + 10}
                stroke={c.grid}
              />
            </g>
          ))}

          {/* Choice indicator ticks */}
          {sorted.map((r, i) => {
            const x = xOf(i);
            const flags = [
              r[0] === 'Prospective data',
              r[1] === 'After',
              r[2] === 'multi',
              r[3] === 'missing',
              r[4] === 'strict',
              r[5] !== 'nan',
            ];
            return flags.map((on, di) =>
              on ? (
                <rect
                  key={`${i}-${di}`}
                  x={x - 1}
                  y={gridTop + di * dimRowH + 5}
                  width={2}
                  height={10}
                  fill={hoverIdx === i ? c.ink : c.canDo}
                  opacity={hoverIdx === i ? 1 : 0.45}
                />
              ) : null
            );
          })}
        </svg>
      </div>
    </div>
  );
}
