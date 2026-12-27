import { useState } from 'react';
import radarData from '../../../data/figures/19_radar.json';
import { triColors, useIsDark } from '../../../lib/plotly';

const parts = radarData.parts as string[];
const allBaseline = radarData.all as number[];
const taskRows = radarData.tasks as [string, number, number[]][];

function MiniRadar({
  name,
  n,
  vals,
  showAll,
  isDark,
}: {
  name: string;
  n: number;
  vals: number[];
  showAll: boolean;
  isDark: boolean;
}) {
  const c = triColors(isDark);
  const cx = 105;
  const cy = 98;
  const rMax = 66;
  const angle = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / parts.length;
  const toPts = (arr: number[]) =>
    arr
      .map((v, i) => {
        const a = angle(i);
        return `${(cx + v * rMax * Math.cos(a)).toFixed(1)},${(cy + v * rMax * Math.sin(a)).toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="hm-card" style={{ padding: 12, display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <strong style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>{name}</strong>
        <span className="res-pill-count hm-num" style={{ whiteSpace: 'nowrap' }}>n = {n}</span>
      </div>
      <svg
        viewBox="-22 0 254 198"
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`${name} radar profile across nine parts`}
      >
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <polygon
            key={g}
            points={toPts(parts.map(() => g))}
            fill="none"
            stroke={c.grid}
            strokeWidth={1}
          />
        ))}
        {parts.map((p, i) => {
          const a = angle(i);
          return (
            <g key={p}>
              <line
                x1={cx}
                y1={cy}
                x2={cx + rMax * Math.cos(a)}
                y2={cy + rMax * Math.sin(a)}
                stroke={c.grid}
              />
              <text
                x={cx + (rMax + 11) * Math.cos(a)}
                y={cy + (rMax + 11) * Math.sin(a)}
                textAnchor={Math.cos(a) > 0.25 ? 'start' : Math.cos(a) < -0.25 ? 'end' : 'middle'}
                dominantBaseline="middle"
                fill={c.muted}
                fontSize={8.6}
              >
                {p.replace('Real-world data', 'Real data').replace('Path to a human', 'Human').replace('Prospective data', 'Prosp.').replace('Expert review', 'Expert')}
              </text>
            </g>
          );
        })}

        {showAll && (
          <polygon
            points={toPts(allBaseline)}
            fill="none"
            stroke={c.muted}
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}
        <polygon
          points={toPts(vals)}
          fill={c.canDo}
          fillOpacity={0.22}
          stroke={c.canDo}
          strokeWidth={2}
        />
        {vals.map((v, i) => {
          const a = angle(i);
          const ptCol = i < 3 ? c.canDo : i < 6 ? c.tested : c.safe;
          return (
            <circle
              key={i}
              cx={cx + v * rMax * Math.cos(a)}
              cy={cy + v * rMax * Math.sin(a)}
              r={3}
              fill={ptCol}
            >
              <title>{`${parts[i]}: ${Math.round(v * 100)}%`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

export default function TaskRadar() {
  const isDark = useIsDark();
  const [showAll, setShowAll] = useState(true);

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
          Share of studies in each task reporting each of the nine parts.
        </span>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showAll}
            onChange={(e) => setShowAll(e.target.checked)}
          />
          <span>Overlay all-studies dashed baseline</span>
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: 12 }}>
        {taskRows.map(([name, n, vals]) => (
          <MiniRadar key={name} name={name} n={n} vals={vals} showAll={showAll} isDark={isDark} />
        ))}
      </div>
    </div>
  );
}
