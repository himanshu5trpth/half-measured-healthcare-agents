import { useState } from 'react';
import ringData from '../../../data/figures/18_ring.json';
import { openStudyCard } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';
import GroupTag from '../GroupTag';

type RingStudy = [number, string, string, number[]];
const parts = ringData.parts as string[];
const ringStudies = ringData.studies as RingStudy[];

export default function StudyRing() {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [hovered, setHovered] = useState<RingStudy | null>(null);

  const cx = 270;
  const cy = 270;
  const innerR = 72;
  const ringStep = 17.5;
  const total = ringStudies.length;
  const gapRad = 0.008;
  const segRad = (Math.PI * 2) / total;

  const colorOfRing = (ri: number) => (ri < 3 ? c.canDo : ri < 6 ? c.tested : c.safe);

  // Task boundary angles for outer subtle labels
  const taskBlocks: { task: string; start: number; end: number }[] = [];
  for (let i = 0; i < ringStudies.length; i++) {
    const task = ringStudies[i][2];
    const last = taskBlocks[taskBlocks.length - 1];
    if (last && last.task === task) last.end = i;
    else taskBlocks.push({ task, start: i, end: i });
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <GroupTag group="canDo" extra="Inner 3 rings" />
          <GroupTag group="tested" extra="Middle 3 rings" />
          <GroupTag group="safe" extra="Outer 3 rings" />
        </div>
        <div className="res-note" style={{ padding: '6px 12px', fontSize: '0.82rem' }} aria-live="polite">
          {hovered
            ? `${hovered[1]} (${hovered[2]}) | ${hovered[3].reduce((a, b) => a + b, 0)} of 9 parts`
            : 'Hover a ray to inspect a study. Click to open its card.'}
        </div>
      </div>

      <div className="res-svg-wrap">
        <svg
          viewBox="-115 0 770 540"
          style={{ width: '100%', maxWidth: 790, height: 'auto', display: 'block', marginInline: 'auto' }}
          role="img"
          aria-label="Radial ring showing all 147 studies as rays and the 9 measured parts as concentric rings"
        >
          {/* Ring cells */}
          {ringStudies.map((st, si) => {
            const a0 = -Math.PI / 2 + si * segRad + gapRad / 2;
            const a1 = -Math.PI / 2 + (si + 1) * segRad - gapRad / 2;
            const cos0 = Math.cos(a0);
            const sin0 = Math.sin(a0);
            const cos1 = Math.cos(a1);
            const sin1 = Math.sin(a1);
            const isHov = hovered?.[0] === st[0];

            return (
              <g
                key={st[0]}
                style={{ cursor: 'pointer', opacity: hovered && !isHov ? 0.45 : 1 }}
                onMouseEnter={() => setHovered(st)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => openStudyCard(st[0])}
              >
                {st[3].map((val, ri) => {
                  const r0 = innerR + ri * ringStep;
                  const r1 = r0 + ringStep - 2;
                  const d = `M ${cx + r0 * cos0} ${cy + r0 * sin0} L ${cx + r1 * cos0} ${cy + r1 * sin0} A ${r1} ${r1} 0 0 1 ${cx + r1 * cos1} ${cy + r1 * sin1} L ${cx + r0 * cos1} ${cy + r0 * sin1} A ${r0} ${r0} 0 0 0 ${cx + r0 * cos0} ${cy + r0 * sin0} Z`;
                  return (
                    <path
                      key={ri}
                      d={d}
                      fill={val ? colorOfRing(ri) : c.well}
                      fillOpacity={val ? (isHov ? 1 : 0.85) : 0.85}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Outer task dividers and labels */}
          {taskBlocks.map((tb) => {
            const mid = -Math.PI / 2 + ((tb.start + tb.end + 1) / 2) * segRad;
            const lx = cx + (innerR + 9 * ringStep + 18) * Math.cos(mid);
            const ly = cy + (innerR + 9 * ringStep + 18) * Math.sin(mid);
            const divA = -Math.PI / 2 + tb.start * segRad;
            return (
              <g key={tb.task}>
                <line
                  x1={cx + (innerR - 4) * Math.cos(divA)}
                  y1={cy + (innerR - 4) * Math.sin(divA)}
                  x2={cx + (innerR + 9 * ringStep + 4) * Math.cos(divA)}
                  y2={cy + (innerR + 9 * ringStep + 4) * Math.sin(divA)}
                  stroke={c.surface}
                  strokeWidth={2}
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor={Math.cos(mid) > 0.25 ? 'start' : Math.cos(mid) < -0.25 ? 'end' : 'middle'}
                  dominantBaseline="middle"
                  fill={c.muted}
                  fontSize={11.5}
                  fontWeight={600}
                >
                  {tb.task}
                </text>
              </g>
            );
          })}

          {/* Center readout */}
          <circle cx={cx} cy={cy} r={innerR - 6} fill={c.surface} stroke={c.line} />
          <text x={cx} y={cy - 8} textAnchor="middle" fill={c.ink} fontSize={13} fontWeight={700}>
            {hovered ? `ID ${hovered[0]}` : '147 studies'}
          </text>
          <text x={cx} y={cy + 10} textAnchor="middle" fill={c.muted} fontSize={10}>
            {hovered ? `${hovered[3].reduce((a, b) => a + b, 0)} / 9 parts` : `${parts.length} rings`}
          </text>
        </svg>
      </div>
    </div>
  );
}
