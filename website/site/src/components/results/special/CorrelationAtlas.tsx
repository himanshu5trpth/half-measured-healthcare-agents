import { useMemo, useState } from 'react';
import atlasRaw from '../../../data/figures/22_atlas.json';
import { triColors, useIsDark } from '../../../lib/plotly';

/** Two features, studies, phi, and the p value after the correction for all pairs (Benjamini-Hochberg). */
type AtlasRow = [string, string, number, number, number];
const rows = atlasRaw as AtlasRow[];
const CLEAR = 0.05;
const clearPairs = rows.filter((r) => r[4] < CLEAR).length;

export default function CorrelationAtlas() {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [hover, setHover] = useState<{ r: number; col: number } | null>(null);

  const { feats, lookup } = useMemo(() => {
    const names = [...new Set(rows.flatMap((r) => [r[0], r[1]]))];
    const map = new Map<string, AtlasRow>();
    for (const row of rows) {
      map.set(`${row[0]}||${row[1]}`, row);
      map.set(`${row[1]}||${row[0]}`, row);
    }
    return { feats: names, lookup: map };
  }, []);

  const labelW = 165;
  const cell = 21;
  const topPad = 148;
  const svgW = labelW + feats.length * cell + 16;
  const svgH = topPad + feats.length * cell + 16;

  const activeInfo = useMemo(() => {
    if (!hover || hover.r === hover.col) return null;
    const f1 = feats[hover.r];
    const f2 = feats[hover.col];
    return lookup.get(`${f1}||${f2}`) ?? null;
  }, [hover, feats, lookup]);

  const colorForR = (r: number) => (r >= 0 ? c.canDo : c.safe);

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--can-do)' }} />
            Together more often than expected
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--safe)' }} />
            Less often than expected
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--ink)' }} />
            Black dot: a clear link
          </span>
        </div>
        <div className="res-note" style={{ padding: '5px 12px', fontSize: '0.8rem' }} aria-live="polite">
          {activeInfo
            ? `${activeInfo[0]} vs ${activeInfo[1]} | phi ${activeInfo[3].toFixed(2)}, corrected p ${activeInfo[4] < 0.001 ? 'below 0.001' : activeInfo[4].toFixed(3)}, ${activeInfo[2]} studies, ${activeInfo[4] < CLEAR ? 'clear link' : 'no clear link'}`
            : 'Point at a circle to see the numbers of the pair.'}
        </div>
      </div>

      <div className="res-svg-wrap">
        <svg
          viewBox={`0 0 ${svgW + 85} ${svgH}`}
          style={{ width: '100%', minWidth: 620, height: 'auto', display: 'block' }}
          role="img"
          aria-label={`Links between 23 features in 147 studies, ${clearPairs} of ${rows.length} pairs have a clear link`}
        >
          {/* Highlight bands */}
          {hover && (
            <>
              <rect
                x={labelW}
                y={topPad + hover.r * cell}
                width={feats.length * cell}
                height={cell}
                fill={c.well}
              />
              <rect
                x={labelW + hover.col * cell}
                y={topPad}
                width={cell}
                height={feats.length * cell}
                fill={c.well}
              />
            </>
          )}

          {/* Column labels */}
          {feats.map((f, ci) => (
            <text
              key={`c-${f}`}
              x={labelW + ci * cell + cell / 2}
              y={topPad - 6}
              transform={`rotate(-52 ${labelW + ci * cell + cell / 2} ${topPad - 6})`}
              textAnchor="start"
              fontSize={9.5}
              fill={hover?.col === ci ? c.ink : c.muted}
              fontWeight={hover?.col === ci ? 700 : 500}
            >
              {f}
            </text>
          ))}

          {/* Rows */}
          {feats.map((f1, ri) => (
            <g key={`r-${f1}`}>
              <text
                x={labelW - 8}
                y={topPad + ri * cell + cell / 2 + 3.5}
                textAnchor="end"
                fontSize={9.5}
                fill={hover?.r === ri ? c.ink : c.muted}
                fontWeight={hover?.r === ri ? 700 : 500}
              >
                {f1}
              </text>
              {feats.map((f2, ci) => {
                const cx = labelW + ci * cell + cell / 2;
                const cy = topPad + ri * cell + cell / 2;
                if (ri === ci) {
                  return (
                    <rect
                      key={ci}
                      x={cx - 3}
                      y={cy - 3}
                      width={6}
                      height={6}
                      fill={c.line}
                      opacity={0.5}
                    />
                  );
                }
                const entry = lookup.get(`${f1}||${f2}`);
                if (!entry) return null;
                const rVal = entry[3];
                const pVal = entry[4];
                const rad = Math.max(1.8, Math.min(8.5, Math.abs(rVal) * 10.5));
                const col = colorForR(rVal);
                return (
                  <g
                    key={ci}
                    onMouseEnter={() => setHover({ r: ri, col: ci })}
                    onMouseLeave={() => setHover(null)}
                  >
                    <rect x={labelW + ci * cell} y={topPad + ri * cell} width={cell} height={cell} fill="transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={rad}
                      fill={col}
                      fillOpacity={pVal < CLEAR ? 0.86 : 0.3}
                      stroke={hover?.r === ri && hover?.col === ci ? c.ink : 'none'}
                      strokeWidth={1.4}
                    >
                      <title>{`${f1} and ${f2}: phi ${rVal.toFixed(2)}, corrected p ${pVal.toFixed(4)}, ${entry[2]} studies`}</title>
                    </circle>
                    {pVal < CLEAR && <circle cx={cx} cy={cy} r={1.7} fill={c.ink} pointerEvents="none" />}
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
