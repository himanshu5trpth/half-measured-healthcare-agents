import { useMemo, useState } from 'react';
import flowRaw from '../../../data/figures/12_flow.json';
import { studies } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';

type FlowTuple = [string, string, string, number];
const rows = flowRaw as FlowTuple[];

function matchAutonomy(s: any, label: string): boolean {
  if (label === 'Only advises') return s.autonomy === 'Only advises';
  if (label === 'Acts after approval') return s.autonomy === 'Acts after approval';
  return s.autonomy === 'Bounded action' || s.autonomy === 'Fully autonomous';
}

export default function TaskFlow({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [hoverNode, setHoverNode] = useState<string | null>(null);

  const layout = useMemo(() => {
    const colVals = [
      [...new Set(rows.map((r) => r[0]))],
      ['Only advises', 'Acts after approval', 'Acts on its own'],
      ['No real-world data', 'Real-world data, retrospective', 'Pilot', 'Prospective data'],
    ];

    const colX = [16, 305, 594];
    const nodeW = 190;
    const totalH = 380;
    const gap = 8;

    const nodes = new Map<string, { col: number; label: string; x: number; y: number; h: number; total: number }>();

    colVals.forEach((list, ci) => {
      const totals = list.map((lbl) =>
        rows.filter((r) => r[ci] === lbl).reduce((a, r) => a + r[3], 0)
      );
      const sum = totals.reduce((a, b) => a + b, 0) || 1;
      const availH = totalH - gap * (list.length - 1);
      let y = 26;
      list.forEach((lbl, idx) => {
        const h = Math.max(18, (totals[idx] / sum) * availH);
        nodes.set(`${ci}:${lbl}`, { col: ci, label: lbl, x: colX[ci], y, h, total: totals[idx] });
        y += h + gap;
      });
    });

    const links01Map = new Map<string, number>();
    const links12Map = new Map<string, number>();
    for (const [t, a, e, v] of rows) {
      links01Map.set(`${t}||${a}`, (links01Map.get(`${t}||${a}`) ?? 0) + v);
      links12Map.set(`${a}||${e}`, (links12Map.get(`${a}||${e}`) ?? 0) + v);
    }

    const buildRibbon = (map: Map<string, number>, c1: number, c2: number) => {
      const srcOff = new Map<string, number>();
      const tgtOff = new Map<string, number>();
      const out: { key: string; from: string; to: string; val: number; d: string; color: string }[] = [];

      for (const [pair, val] of map.entries()) {
        const [a, b] = pair.split('||');
        const n1 = nodes.get(`${c1}:${a}`);
        const n2 = nodes.get(`${c2}:${b}`);
        if (!n1 || !n2) continue;
        const h1 = (val / (n1.total || 1)) * n1.h;
        const h2 = (val / (n2.total || 1)) * n2.h;
        const y1 = n1.y + (srcOff.get(a) ?? 0);
        const y2 = n2.y + (tgtOff.get(b) ?? 0);
        srcOff.set(a, (srcOff.get(a) ?? 0) + h1);
        tgtOff.set(b, (tgtOff.get(b) ?? 0) + h2);
        const x1 = n1.x + nodeW;
        const x2 = n2.x;
        const mx = (x1 + x2) / 2;
        const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2} L ${x2} ${y2 + h2} C ${mx} ${y2 + h2}, ${mx} ${y1 + h1}, ${x1} ${y1 + h1} Z`;
        const color =
          b === 'Acts on its own' || a === 'Acts on its own'
            ? c.safe
            : b === 'Prospective data' || b === 'Pilot'
              ? c.tested
              : c.canDo;
        out.push({ key: `${c1}-${c2}-${pair}`, from: `${c1}:${a}`, to: `${c2}:${b}`, val, d, color });
      }
      return out;
    };

    return {
      nodes: [...nodes.values()],
      links: [...buildRibbon(links01Map, 0, 1), ...buildRibbon(links12Map, 1, 2)],
      nodeW,
    };
  }, [c]);

  const handleNodeClick = (col: number, label: string) => {
    const ids = studies
      .filter((s) =>
        col === 0 ? s.task === label : col === 1 ? matchAutonomy(s, label) : s.evidence === label
      )
      .map((s) => s.id);
    onPickStudies(`${label} (${ids.length} studies)`, ids);
  };

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
        Hover a band or column block to highlight connected flows. Click any block to view studies.
      </p>
      <div className="res-svg-wrap">
        <svg
          viewBox="0 0 800 436"
          style={{ width: '100%', minWidth: 620, height: 'auto', display: 'block' }}
          role="group"
          aria-label="Three-column flow from healthcare task to autonomy level to evidence level"
        >
          <text x={16} y={15} fill={c.muted} fontSize={11} fontWeight={700}>TASK</text>
          <text x={305} y={15} fill={c.muted} fontSize={11} fontWeight={700}>FREEDOM TO ACT</text>
          <text x={594} y={15} fill={c.muted} fontSize={11} fontWeight={700}>HIGHEST EVIDENCE</text>

          {layout.links.map((lk) => {
            const active = hoverNode === null || hoverNode === lk.from || hoverNode === lk.to;
            return (
              <path
                key={lk.key}
                d={lk.d}
                fill={lk.color}
                fillOpacity={active ? (hoverNode ? 0.5 : 0.24) : 0.05}
                style={{ transition: 'fill-opacity 150ms ease' }}
              >
                <title>{`${lk.from.slice(2)} to ${lk.to.slice(2)}: ${lk.val}`}</title>
              </path>
            );
          })}

          {layout.nodes.map((n) => {
            const id = `${n.col}:${n.label}`;
            const isAct = hoverNode === id;
            const barCol = n.col === 0 ? c.canDo : n.col === 1 ? c.safe : c.tested;
            return (
              <g key={id}>
                <g
                  style={{ cursor: 'pointer' }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${n.label} ${n.total} studies`}
                  onMouseEnter={() => setHoverNode(id)}
                  onMouseLeave={() => setHoverNode(null)}
                  onClick={() => handleNodeClick(n.col, n.label)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleNodeClick(n.col, n.label);
                    }
                  }}
                >
                  <rect
                    x={n.x}
                    y={n.y}
                    width={layout.nodeW}
                    height={n.h}
                    rx={5}
                    fill={c.surface}
                    stroke={isAct ? c.ink : barCol}
                    strokeWidth={isAct ? 2 : 1.2}
                  />
                  <rect x={n.x} y={n.y} width={5} height={n.h} rx={2} fill={barCol} />
                </g>
                <text
                  x={n.x + 12}
                  y={n.y + n.h / 2 + 4}
                  pointerEvents="none"
                  aria-hidden="true"
                  fill={c.ink}
                  fontSize={n.h < 22 ? 9.5 : 10.8}
                  fontWeight={580}
                >
                  {n.label.length > 26 ? `${n.label.slice(0, 24)}..` : n.label}
                </text>
                <text
                  x={n.x + layout.nodeW - 8}
                  y={n.y + n.h / 2 + 4}
                  pointerEvents="none"
                  aria-hidden="true"
                  textAnchor="end"
                  fill={c.muted}
                  fontSize={10}
                  fontFamily="Azeret Mono Variable, monospace"
                >
                  {n.total}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
