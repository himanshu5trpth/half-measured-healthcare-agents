import setsRaw from '../../../data/figures/09_sets.json';
import { studies } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';

interface SetRow {
  abilities: Record<string, boolean>;
  studies: number;
  assurance: number[];
}

const KEYS = ['Planning', 'Memory', 'Reflection', 'External calls', 'Acts on its own'] as const;
const rows = setsRaw as SetRow[];

function matchStudy(s: any, combo: Record<string, boolean>): boolean {
  return (
    (s.planning === true) === combo.Planning &&
    (s.memory === true) === combo.Memory &&
    (s.reflection === true) === combo.Reflection &&
    (s.externalCalls === true) === combo['External calls'] &&
    (s.acts === true) === combo['Acts on its own']
  );
}

export default function SetsOverlap({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const maxStudies = Math.max(...rows.map((r) => r.studies));

  const labelW = 128;
  const colW = 36;
  const topBarH = 124;
  const matrixTop = topBarH + 22;
  const rowH = 26;
  const assTop = matrixTop + KEYS.length * rowH + 18;
  const assH = 68;
  const svgW = labelW + rows.length * colW + 24;
  const svgH = assTop + assH + 24;

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
        Top bars show how many studies share each combination of five abilities. Bottom dots show
        their assurance scores (0 to 6). Click any column to open matching studies.
      </p>
      <div className="res-svg-wrap">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          style={{ width: '100%', minWidth: 560, height: 'auto', display: 'block' }}
          role="group"
          aria-label="UpSet overlap plot for 14 combinations of five abilities"
        >
          {/* Row labels */}
          {KEYS.map((k, ri) => (
            <text
              key={k}
              x={labelW - 10}
              y={matrixTop + ri * rowH + 5}
              textAnchor="end"
              fill={c.ink}
              fontSize={11.5}
              fontWeight={550}
            >
              {k}
            </text>
          ))}
          <text x={labelW - 10} y={assTop + assH / 2 + 4} textAnchor="end" fill={c.muted} fontSize={11}>
            Assurance (0 to 6)
          </text>

          {/* Subtle row stripes */}
          {KEYS.map((k, ri) =>
            ri % 2 === 0 ? (
              <rect
                key={`stripe-${k}`}
                x={labelW - 4}
                y={matrixTop + ri * rowH - rowH / 2}
                width={rows.length * colW + 12}
                height={rowH}
                fill={c.well}
                opacity={0.7}
                rx={4}
              />
            ) : null
          )}

          {/* Assurance guide lines */}
          {[0, 3, 6].map((score) => {
            const y = assTop + assH - (score / 6) * assH;
            return (
              <g key={score}>
                <line x1={labelW - 4} y1={y} x2={svgW - 12} y2={y} stroke={c.grid} strokeDasharray="2 3" />
                <text x={svgW - 8} y={y + 4} fill={c.muted} fontSize={9.5} fontFamily="Azeret Mono Variable, monospace">
                  {score}
                </text>
              </g>
            );
          })}

          {rows.map((row, ci) => {
            const x = labelW + ci * colW + colW / 2;
            const barH = (row.studies / maxStudies) * (topBarH - 22);
            const activeIndices = KEYS.map((k, ri) => (row.abilities[k] ? ri : -1)).filter((v) => v >= 0);
            const meanAss = row.assurance.reduce((a, b) => a + b, 0) / row.assurance.length;
            const minAss = Math.min(...row.assurance);
            const maxAss = Math.max(...row.assurance);
            const desc = activeIndices.map((ri) => KEYS[ri]).join(' + ') || 'None of the five';

            return (
              <g key={ci}>
                <g
                  style={{ cursor: 'pointer' }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${desc}: ${row.studies} studies, mean assurance ${meanAss.toFixed(1)}`}
                  onClick={() => {
                    const ids = studies.filter((s) => matchStudy(s, row.abilities)).map((s) => s.id);
                    onPickStudies(`${desc} (${ids.length} studies)`, ids);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      const ids = studies.filter((s) => matchStudy(s, row.abilities)).map((s) => s.id);
                      onPickStudies(`${desc} (${ids.length} studies)`, ids);
                    }
                  }}
                >
                  <rect x={x - colW / 2} y={0} width={colW} height={svgH} fill="transparent" />

                  {/* Top bar */}
                  <rect
                    x={x - 10}
                    y={topBarH - barH}
                    width={20}
                    height={barH}
                    rx={4}
                    fill={c.canDo}
                    opacity={0.85}
                  />

                  {/* Connecting line */}
                  {activeIndices.length > 1 && (
                    <line
                      x1={x}
                      y1={matrixTop + activeIndices[0] * rowH}
                      x2={x}
                      y2={matrixTop + activeIndices[activeIndices.length - 1] * rowH}
                      stroke={c.canDo}
                      strokeWidth={2.5}
                    />
                  )}

                  {/* Matrix dots */}
                  {KEYS.map((k, ri) => {
                    const on = Boolean(row.abilities[k]);
                    return (
                      <circle
                        key={k}
                        cx={x}
                        cy={matrixTop + ri * rowH}
                        r={on ? 6 : 4}
                        fill={on ? c.canDo : c.line}
                        opacity={on ? 1 : 0.45}
                      />
                    );
                  })}

                  {/* Assurance range + mean */}
                  <line
                    x1={x}
                    y1={assTop + assH - (minAss / 6) * assH}
                    x2={x}
                    y2={assTop + assH - (maxAss / 6) * assH}
                    stroke={c.tested}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    opacity={0.55}
                  />
                  <rect
                    x={x - 4}
                    y={assTop + assH - (meanAss / 6) * assH - 4}
                    width={8}
                    height={8}
                    rx={1.5}
                    fill={c.tested}
                  />
                </g>
                <text
                  x={x}
                  y={topBarH - barH - 5}
                  pointerEvents="none"
                  aria-hidden="true"
                  textAnchor="middle"
                  fill={c.ink}
                  fontSize={10.5}
                  fontFamily="Azeret Mono Variable, monospace"
                  fontWeight={600}
                >
                  {row.studies}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
