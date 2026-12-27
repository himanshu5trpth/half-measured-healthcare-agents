import { useState } from 'react';
import wheelRaw from '../../../data/figures/28_wheel.json';
import { BLUEPRINT_15_NAMES, studies } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';

type WheelRow = [string, number];
const rows = wheelRaw as WheelRow[];

export default function BlueprintWheel({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [hovered, setHovered] = useState<number | null>(null);

  const cx = 270;
  const cy = 260;
  const innerR = 54;
  const maxR = 165;
  const step = (Math.PI * 2) / rows.length;

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
          15 blueprint parts across 147 studies. Zero studies report Shadow mode. One reports consent checked by the system.
        </span>
        {hovered !== null && (
          <span className="res-pill-count hm-num">
            {BLUEPRINT_15_NAMES[hovered]}: {rows[hovered][1]} / 147
          </span>
        )}
      </div>

      <div className="res-subgrid-2" style={{ alignItems: 'center' }}>
        <div className="res-svg-wrap">
          <svg
            viewBox="-75 0 690 520"
            style={{ width: '100%', maxWidth: 660, height: 'auto', display: 'block', marginInline: 'auto' }}
            role="group"
            aria-label="Radial wheel showing study counts for each of the 15 blueprint parts, highlighting 0 in Shadow mode and 1 in Consent check"
          >
            {[0.25, 0.5, 0.75, 1].map((g) => (
              <circle
                key={g}
                cx={cx}
                cy={cy}
                r={innerR + g * (maxR - innerR)}
                fill="none"
                stroke={c.grid}
                strokeDasharray="2 4"
              />
            ))}

            {rows.map(([, count], i) => {
              const a0 = -Math.PI / 2 + i * step + 0.04;
              const a1 = -Math.PI / 2 + (i + 1) * step - 0.04;
              const mid = (a0 + a1) / 2;
              const outerR = innerR + Math.max(8, (count / 100) * (maxR - innerR));
              const isSpecial = count <= 1;
              const col = isSpecial ? c.safe : count >= 50 ? c.canDo : c.tested;

              const d = `M ${cx + innerR * Math.cos(a0)} ${cy + innerR * Math.sin(a0)} L ${cx + outerR * Math.cos(a0)} ${cy + outerR * Math.sin(a0)} A ${outerR} ${outerR} 0 0 1 ${cx + outerR * Math.cos(a1)} ${cy + outerR * Math.sin(a1)} L ${cx + innerR * Math.cos(a1)} ${cy + innerR * Math.sin(a1)} A ${innerR} ${innerR} 0 0 0 ${cx + innerR * Math.cos(a0)} ${cy + innerR * Math.sin(a0)} Z`;
              const lx = cx + (maxR + 22) * Math.cos(mid);
              const ly = cy + (maxR + 22) * Math.sin(mid);
              const name = BLUEPRINT_15_NAMES[i] ?? rows[i][0];

              return (
                <g key={i}>
                  <g
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${name} (${count}) of 147 studies`}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => {
                      const ids = studies.filter((s) => s.blueprint[i]).map((s) => s.id);
                      onPickStudies(`${name} (${ids.length} studies)`, ids);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        const ids = studies.filter((s) => s.blueprint[i]).map((s) => s.id);
                        onPickStudies(`${name} (${ids.length} studies)`, ids);
                      }
                    }}
                  >
                    <path
                      d={d}
                      fill={col}
                      fillOpacity={count === 0 ? 0.25 : hovered === i ? 0.95 : 0.78}
                      stroke={hovered === i || isSpecial ? col : c.surface}
                      strokeWidth={hovered === i ? 2.2 : isSpecial ? 1.8 : 1}
                      strokeDasharray={count === 0 ? '3 2' : undefined}
                    />
                  </g>
                  <text
                    x={lx}
                    y={ly}
                    pointerEvents="none"
                    aria-hidden="true"
                    textAnchor={Math.cos(mid) > 0.2 ? 'start' : Math.cos(mid) < -0.2 ? 'end' : 'middle'}
                    dominantBaseline="middle"
                    fill={isSpecial ? c.safe : c.ink}
                    fontSize={12}
                    fontWeight={isSpecial || hovered === i ? 700 : 500}
                  >
                    {`${name} (${count})`}
                  </text>
                </g>
              );
            })}

            <circle cx={cx} cy={cy} r={innerR - 4} fill={c.surface} stroke={c.line} />
            <text x={cx} y={cy - 4} textAnchor="middle" fill={c.ink} fontSize={16} fontWeight={700} fontFamily="Azeret Mono Variable, monospace">
              15
            </text>
            <text x={cx} y={cy + 13} textAnchor="middle" fill={c.muted} fontSize={10}>
              parts
            </text>
          </svg>
        </div>

        <div className="res-subpanel">
          <div className="res-subpanel-title">Click any blueprint part</div>
          <div className="res-bar-list">
            {rows.map(([, count], i) => {
              const name = BLUEPRINT_15_NAMES[i] ?? rows[i][0];
              const col = count <= 1 ? 'var(--safe)' : count >= 50 ? 'var(--can-do)' : 'var(--tested)';
              return (
                <button
                  key={i}
                  type="button"
                  className="res-bar-row"
                  onMouseEnter={() => setHovered(i)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => {
                    const ids = studies.filter((s) => s.blueprint[i]).map((s) => s.id);
                    onPickStudies(`${name} (${ids.length} studies)`, ids);
                  }}
                >
                  <span style={{ fontWeight: count <= 1 ? 700 : 500 }}>{name}</span>
                  <span className="res-bar-track">
                    <span
                      className="res-bar-fill"
                      style={{
                        display: 'block',
                        width: `${Math.max(count === 0 ? 1 : 3, (count / 100) * 100)}%`,
                        background: col,
                      }}
                    />
                  </span>
                  <span className="hm-num" style={{ textAlign: 'right' }}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
