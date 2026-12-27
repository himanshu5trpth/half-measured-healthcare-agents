import { useMemo } from 'react';
import gainsData from '../../../data/figures/13_gains.json';
import { studies } from '../../../lib/studies';
import { triColors } from '../../../lib/plotly';
import Graph from '../Graph';

const FUNNEL_FILTERS: ((s: any) => boolean)[] = [
  (s) => s.result === 'Agent better',
  (s) => s.result === 'Agent better' && s.realData === true,
  (s) => s.result === 'Agent better' && s.realData === true && s.uncertainty === true,
  (s) =>
    s.result === 'Agent better' &&
    s.realData === true &&
    s.uncertainty === true &&
    s.expertReview === true,
];

export default function GainsFunnel({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const funnel = gainsData.funnel as [string, number][];
  const sbRows = gainsData.sunburst as [string, string, string, number][];

  const sunburstData = useMemo(() => {
    const ids: string[] = ['Comparisons'];
    const labels: string[] = ['97 comparisons'];
    const parents: string[] = [''];
    const values: number[] = [0];

    const outcomes = [...new Set(sbRows.map((r) => r[0]))];
    for (const o of outcomes) {
      ids.push(o);
      labels.push(o);
      parents.push('Comparisons');
      values.push(0);
      const dataKinds = [...new Set(sbRows.filter((r) => r[0] === o).map((r) => r[1]))];
      for (const dk of dataKinds) {
        const dId = `${o}|${dk}`;
        ids.push(dId);
        labels.push(dk);
        parents.push(o);
        values.push(0);
        for (const row of sbRows.filter((r) => r[0] === o && r[1] === dk)) {
          ids.push(`${dId}|${row[2]}`);
          labels.push(row[2]);
          parents.push(dId);
          values.push(row[3]);
        }
      }
    }
    return { ids, labels, parents, values };
  }, [sbRows]);

  return (
    <div className="res-subgrid-2">
      <div className="res-subpanel">
        <div className="res-subpanel-title">Sunburst of 97 comparisons</div>
        <Graph
          traces={[]}
          height={360}
          label="Sunburst of 97 comparisons with non-agent systems by outcome, real-world data, expert review, and uncertainty"
          build={(isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'sunburst',
                  ids: sunburstData.ids,
                  labels: sunburstData.labels,
                  parents: sunburstData.parents,
                  values: sunburstData.values,
                  marker: { line: { width: 1.5, color: c.surface } },
                  sunburstcolorway: [c.canDo, c.safe, c.neutral],
                  hovertemplate: '%{label}: %{value}<extra></extra>',
                },
              ],
              layout: { margin: { t: 10, r: 10, b: 10, l: 10 } },
            };
          }}
        />
      </div>

      <div className="res-subpanel" style={{ alignContent: 'center', gap: 14 }}>
        <div className="res-subpanel-title">Verification funnel (83 down to 18)</div>
        <div style={{ display: 'grid', gap: 10 }}>
          {funnel.map(([lbl, count], idx) => {
            const pct = (count / 83) * 100;
            const colors = ['var(--can-do)', 'var(--can-do)', 'var(--tested)', 'var(--safe)'];
            return (
              <button
                key={lbl}
                type="button"
                className="hm-card"
                style={{
                  padding: '12px 14px',
                  display: 'grid',
                  gap: 6,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
                onClick={() => {
                  const fn = FUNNEL_FILTERS[idx];
                  const ids = fn ? studies.filter(fn).map((s) => s.id) : [];
                  onPickStudies(`${lbl} (${ids.length} studies)`, ids);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink)' }}>{lbl}</span>
                  <span className="hm-num" style={{ fontSize: '1.1rem', fontWeight: 700, color: colors[idx] === 'var(--safe)' ? 'var(--safe-ink)' : colors[idx] }}>
                    {count}
                  </span>
                </div>
                <div style={{ height: 12, borderRadius: 999, background: 'var(--well)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.max(8, pct)}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: colors[idx],
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          Click any step to list the exact studies behind the count.
        </p>
      </div>
    </div>
  );
}
