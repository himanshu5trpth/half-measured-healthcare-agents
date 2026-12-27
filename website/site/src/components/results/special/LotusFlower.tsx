import { useMemo, useState } from 'react';
import lotusData from '../../../data/figures/02_lotus.json';
import { studies } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';
import GroupTag from '../GroupTag';

const PART_META: Record<
  string,
  { group: 'canDo' | 'tested' | 'safe'; pairName: string; test: (s: any) => boolean }
> = {
  Memory: { group: 'canDo', pairName: 'Memory', test: (s) => s.memory === true },
  Planning: { group: 'canDo', pairName: 'Planning', test: (s) => s.planning === true },
  Tools: { group: 'canDo', pairName: 'Tools and API', test: (s) => s.tools === true },
  'Real-world data': {
    group: 'tested',
    pairName: 'Real Patient Data',
    test: (s) => s.realData === true,
  },
  'Expert review': {
    group: 'tested',
    pairName: 'Expert Review',
    test: (s) => s.expertReview === true,
  },
  'Prospective data': {
    group: 'tested',
    pairName: 'Prospective Data',
    test: (s) => s.prospective === true,
  },
  'Path to a human': {
    group: 'safe',
    pairName: 'Path to a Human',
    test: (s) => s.pathToHuman === true,
  },
  'Named rule': { group: 'safe', pairName: 'Named Rule', test: (s) => s.namedRule === true },
  Maintenance: {
    group: 'safe',
    pairName: 'Maintenance',
    test: (s) => s.maintenance !== 'No mention found',
  },
};

export default function LotusFlower({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [active, setActive] = useState<string | null>(null);

  const parts = lotusData.parts as [string, number][];
  const pairs = lotusData.pairs as [string, number][];

  const pairMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const [k, v] of pairs) {
      const [a, b] = k.split(' + ');
      map.set(`${a}||${b}`, v);
      map.set(`${b}||${a}`, v);
    }
    return map;
  }, [pairs]);

  const cx = 260;
  const cy = 225;
  const maxR = 148;
  const innerR = 46;

  const angleOf = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / parts.length;
  const colorOf = (name: string) => {
    const g = PART_META[name]?.group ?? 'canDo';
    return g === 'canDo' ? c.canDo : g === 'tested' ? c.tested : c.safe;
  };

  const activePairs = useMemo(() => {
    if (!active) return [];
    const activePairName = PART_META[active]?.pairName;
    if (!activePairName) return [];
    return parts
      .map(([name]) => name)
      .filter((name) => name !== active)
      .map((name) => {
        const count = pairMap.get(`${activePairName}||${PART_META[name]?.pairName}`) ?? 0;
        return { name, count };
      })
      .sort((a, b) => b.count - a.count);
  }, [active, parts, pairMap]);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <GroupTag group="canDo" extra="139 studies" />
        <GroupTag group="tested" extra="108 studies" />
        <GroupTag group="safe" extra="78 studies" />
        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          Hover a petal to inspect co-occurrence chords. Click to open studies.
        </span>
      </div>

      <div className="res-subgrid-2" style={{ alignItems: 'center' }}>
        <div className="res-svg-wrap">
          <svg
            viewBox="0 0 520 450"
            style={{ width: '100%', maxWidth: 520, height: 'auto', display: 'block', marginInline: 'auto' }}
            role="group"
            aria-label="Nine-petal flower summarizing Can do, Tested, and Safe counts across 147 studies"
          >
            {/* Ring guides */}
            {[0.25, 0.5, 0.75, 1].map((frac) => (
              <circle
                key={frac}
                cx={cx}
                cy={cy}
                r={innerR + frac * (maxR - innerR)}
                fill="none"
                stroke={c.grid}
                strokeDasharray="3 4"
              />
            ))}

            {/* Co-occurrence chords for active petal */}
            {active &&
              parts.map(([name], i) => {
                if (name === active) return null;
                const ai = parts.findIndex(([p]) => p === active);
                const a1 = angleOf(ai);
                const a2 = angleOf(i);
                const count =
                  pairMap.get(`${PART_META[active]?.pairName}||${PART_META[name]?.pairName}`) ?? 0;
                if (!count) return null;
                const x1 = cx + innerR * Math.cos(a1);
                const y1 = cy + innerR * Math.sin(a1);
                const x2 = cx + innerR * Math.cos(a2);
                const y2 = cy + innerR * Math.sin(a2);
                return (
                  <path
                    key={`chord-${name}`}
                    d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                    fill="none"
                    stroke={colorOf(active)}
                    strokeWidth={Math.max(1, (count / 85) * 6)}
                    strokeOpacity={0.55}
                  />
                );
              })}

            {/* Nine petals */}
            {parts.map(([name, count], i) => {
              const theta = angleOf(i);
              const tipR = innerR + (count / 147) * (maxR - innerR) + 18;
              const spread = 0.24;
              const x0 = cx + innerR * Math.cos(theta);
              const y0 = cy + innerR * Math.sin(theta);
              const xL = cx + tipR * 0.72 * Math.cos(theta - spread);
              const yL = cy + tipR * 0.72 * Math.sin(theta - spread);
              const xT = cx + tipR * Math.cos(theta);
              const yT = cy + tipR * Math.sin(theta);
              const xR = cx + tipR * 0.72 * Math.cos(theta + spread);
              const yR = cy + tipR * 0.72 * Math.sin(theta + spread);
              const lx = cx + (maxR + 36) * Math.cos(theta);
              const ly = cy + (maxR + 36) * Math.sin(theta);
              const col = colorOf(name);
              const isAct = active === name;
              const dimmed = active !== null && !isAct;

              return (
                <g key={name} style={{ opacity: dimmed ? 0.45 : 1, transition: 'opacity 160ms ease' }}>
                  <g
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setActive(name)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(name)}
                    onBlur={() => setActive(null)}
                    onClick={() => {
                      const meta = PART_META[name];
                      if (!meta) return;
                      const ids = studies.filter(meta.test).map((s) => s.id);
                      onPickStudies(`${name} (${count} studies)`, ids);
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${name} ${count} of 147 studies`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        const meta = PART_META[name];
                        if (!meta) return;
                        onPickStudies(`${name} (${count} studies)`, studies.filter(meta.test).map((s) => s.id));
                      }
                    }}
                  >
                    <path
                      d={`M ${x0} ${y0} Q ${xL} ${yL} ${xT} ${yT} Q ${xR} ${yR} ${x0} ${y0} Z`}
                      fill={col}
                      fillOpacity={isAct ? 0.92 : 0.72}
                      stroke={isAct ? c.ink : col}
                      strokeWidth={isAct ? 2 : 1}
                    />
                  </g>
                  <text
                    x={lx}
                    y={ly - 4}
                    pointerEvents="none"
                    aria-hidden="true"
                    textAnchor={Math.cos(theta) > 0.25 ? 'start' : Math.cos(theta) < -0.25 ? 'end' : 'middle'}
                    fill={c.ink}
                    fontSize={11.5}
                    fontWeight={600}
                  >
                    {name}
                  </text>
                  <text
                    x={lx}
                    y={ly + 11}
                    pointerEvents="none"
                    aria-hidden="true"
                    textAnchor={Math.cos(theta) > 0.25 ? 'start' : Math.cos(theta) < -0.25 ? 'end' : 'middle'}
                    fill={c.muted}
                    fontSize={11}
                    fontFamily="Azeret Mono Variable, monospace"
                  >
                    {count}
                  </text>
                </g>
              );
            })}

            {/* Center hub */}
            <circle cx={cx} cy={cy} r={innerR} fill={c.surface} stroke={c.line} strokeWidth={1.5} />
            <text x={cx} y={cy - 4} textAnchor="middle" fill={c.ink} fontSize={20} fontWeight={700} fontFamily="Azeret Mono Variable, monospace">
              147
            </text>
            <text x={cx} y={cy + 14} textAnchor="middle" fill={c.muted} fontSize={11}>
              studies
            </text>
          </svg>
        </div>

        <div className="res-subpanel">
          <div className="res-subpanel-title">
            {active ? `Pairs with ${active}` : 'Select or hover a petal'}
          </div>
          {!active ? (
            <div className="res-bar-list">
              {parts.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  className="res-bar-row"
                  onMouseEnter={() => setActive(name)}
                  onClick={() => {
                    const meta = PART_META[name];
                    if (meta) onPickStudies(`${name} (${count} studies)`, studies.filter(meta.test).map((s) => s.id));
                  }}
                >
                  <span>{name}</span>
                  <span className="res-bar-track">
                    <span
                      className="res-bar-fill"
                      style={{
                        display: 'block',
                        width: `${(count / 147) * 100}%`,
                        background: colorOf(name),
                      }}
                    />
                  </span>
                  <span className="hm-num" style={{ textAlign: 'right' }}>{count}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="res-bar-list">
              {activePairs.map((pair) => (
                <button
                  key={pair.name}
                  type="button"
                  className="res-bar-row"
                  onClick={() => {
                    const m1 = PART_META[active];
                    const m2 = PART_META[pair.name];
                    if (!m1 || !m2) return;
                    const ids = studies.filter((s) => m1.test(s) && m2.test(s)).map((s) => s.id);
                    onPickStudies(`${active} + ${pair.name}`, ids);
                  }}
                >
                  <span>{pair.name}</span>
                  <span className="res-bar-track">
                    <span
                      className="res-bar-fill"
                      style={{
                        display: 'block',
                        width: `${(pair.count / 100) * 100}%`,
                        background: colorOf(pair.name),
                      }}
                    />
                  </span>
                  <span className="hm-num" style={{ textAlign: 'right' }}>{pair.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
