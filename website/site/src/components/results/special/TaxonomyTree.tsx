import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import taxRaw from '../../../data/figures/05_taxonomy.json';
import Graph from '../Graph';
import { triColors } from '../../../lib/plotly';

interface TaxRow {
  branch: string;
  dimension: string;
  attribute: string;
  value: string | null;
  studies: number;
}

const rows = taxRaw as TaxRow[];

export default function TaxonomyTree() {
  const [view, setView] = useState<'tree' | 'sunburst'>('sunburst');
  const [openBranches, setOpenBranches] = useState<Set<string>>(
    () => new Set([rows[0]?.branch ?? ''])
  );
  const [openDims, setOpenDims] = useState<Set<string>>(
    () => new Set([`${rows[0]?.branch}||${rows[0]?.dimension}`])
  );

  const tree = useMemo(() => {
    const map = new Map<string, Map<string, TaxRow[]>>();
    for (const r of rows) {
      let dims = map.get(r.branch);
      if (!dims) {
        dims = new Map();
        map.set(r.branch, dims);
      }
      const list = dims.get(r.dimension) ?? [];
      list.push(r);
      dims.set(r.dimension, list);
    }
    return [...map.entries()].map(([branch, dims]) => ({
      branch,
      dims: [...dims.entries()].map(([dimension, items]) => ({ dimension, items })),
    }));
  }, []);

  const sunburst = useMemo(() => {
    const ids: string[] = ['Taxonomy'];
    const labels: string[] = ['147 studies'];
    const parents: string[] = [''];
    const values: number[] = [0];

    for (const b of tree) {
      const bid = `b:${b.branch}`;
      ids.push(bid);
      labels.push(b.branch);
      parents.push('Taxonomy');
      values.push(0);
      for (const d of b.dims) {
        const did = `${bid}|d:${d.dimension}`;
        ids.push(did);
        labels.push(d.dimension);
        parents.push(bid);
        values.push(0);
        for (const item of d.items) {
          const val = item.value ?? 'Not stated';
          ids.push(`${did}|a:${item.attribute}|v:${val}`);
          labels.push(`${val} (${item.studies})`);
          parents.push(did);
          values.push(item.studies);
        }
      }
    }
    return { ids, labels, parents, values };
  }, [tree]);

  const toggleBranch = (branch: string) => {
    setOpenBranches((prev) => {
      const next = new Set(prev);
      if (next.has(branch)) next.delete(branch);
      else next.add(branch);
      return next;
    });
  };

  const toggleDim = (key: string) => {
    setOpenDims((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
          {view === 'sunburst'
            ? 'Click a slice to open it and the middle to go back. A larger slice means more reports, and one study can count in several slices.'
            : `${tree.length} branches, 19 dimensions, ${rows.length} rows`}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`hm-btn hm-btn-sm ${view === 'tree' ? 'hm-btn-primary' : ''}`}
            onClick={() => setView('tree')}
          >
            Tree view
          </button>
          <button
            type="button"
            className={`hm-btn hm-btn-sm ${view === 'sunburst' ? 'hm-btn-primary' : ''}`}
            onClick={() => setView('sunburst')}
          >
            Sunburst view
          </button>
        </div>
      </div>

      {view === 'tree' ? (
        <div style={{ display: 'grid', gap: 8 }}>
          {tree.map((b) => {
            const bOpen = openBranches.has(b.branch);
            return (
              <div key={b.branch} className="hm-card" style={{ overflow: 'hidden' }}>
                <button
                  type="button"
                  onClick={() => toggleBranch(b.branch)}
                  aria-expanded={bOpen}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px 14px',
                    background: 'var(--well)',
                    border: 0,
                    color: 'var(--ink)',
                    fontWeight: 650,
                    fontSize: '0.94rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {bOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    {b.branch}
                  </span>
                  <span className="res-pill-count hm-num">{b.dims.length} dimensions</span>
                </button>

                {bOpen && (
                  <div style={{ padding: '10px 14px', display: 'grid', gap: 8 }}>
                    {b.dims.map((d) => {
                      const dKey = `${b.branch}||${d.dimension}`;
                      const dOpen = openDims.has(dKey);
                      return (
                        <div key={dKey} style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                          <button
                            type="button"
                            onClick={() => toggleDim(dKey)}
                            aria-expanded={dOpen}
                            style={{
                              width: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '8px 12px',
                              background: 'var(--surface)',
                              border: 0,
                              color: 'var(--ink)',
                              fontWeight: 600,
                              fontSize: '0.86rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              {dOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              {d.dimension}
                            </span>
                            <span className="hm-num" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                              {d.items.length} entries
                            </span>
                          </button>

                          {dOpen && (
                            <div style={{ overflowX: 'auto' }}>
                              <table className="res-table">
                                <thead>
                                  <tr>
                                    <th>Attribute</th>
                                    <th>Value</th>
                                    <th style={{ textAlign: 'right' }}>Studies</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {d.items.map((item, idx) => (
                                    <tr key={idx}>
                                      <td style={{ color: 'var(--ink-muted)' }}>{item.attribute}</td>
                                      <td>{item.value ?? 'Not stated'}</td>
                                      <td className="hm-num" style={{ textAlign: 'right', fontWeight: 600 }}>
                                        {item.studies}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <Graph
          traces={[]}
          height={460}
          label="Taxonomy sunburst across five branches and 19 dimensions"
          build={(isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'sunburst',
                  ids: sunburst.ids,
                  labels: sunburst.labels,
                  parents: sunburst.parents,
                  values: sunburst.values,
                  maxdepth: 3,
                  marker: { line: { width: 1, color: c.surface } },
                  sunburstcolorway: [c.canDo, c.tested, c.safe, c.neutral, '#7C6FB0'],
                  hovertemplate: '%{label}<extra></extra>',
                },
              ],
              layout: { margin: { t: 16, r: 16, b: 16, l: 16 } },
            };
          }}
        />
      )}
    </div>
  );
}
