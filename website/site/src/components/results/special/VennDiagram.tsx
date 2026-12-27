import { useMemo, useState } from 'react';
import vennRaw from '../../../data/figures/20_venn.json';
import { openStudyCard } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';
import GroupTag from '../GroupTag';

interface VennRegion {
  canDo: boolean;
  tested: boolean;
  safe: boolean;
  studies: { id: number; cite: string }[];
}

const regions = vennRaw as VennRegion[];

function regionLabel(r: VennRegion): string {
  const parts: string[] = [];
  if (r.canDo) parts.push('Can do');
  if (r.tested) parts.push('Tested');
  if (r.safe) parts.push('Safe');
  return parts.length === 0 ? 'None' : parts.join(' + ');
}

function regionKey(r: VennRegion): string {
  return `${r.canDo ? 1 : 0}${r.tested ? 1 : 0}${r.safe ? 1 : 0}`;
}

export default function VennDiagram() {
  const isDark = useIsDark();
  const c = triColors(isDark);
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const countMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of regions) m.set(regionKey(r), r.studies.length);
    return m;
  }, []);

  const q = query.trim().toLowerCase();

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <GroupTag group="canDo" extra="139 total" />
          <GroupTag group="tested" extra="108 total" />
          <GroupTag group="safe" extra="78 total" />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <input
            type="search"
            className="res-search-input"
            placeholder="Find a study name..."
            aria-label="Filter study names in Venn diagram"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {selectedKey && (
            <button type="button" className="hm-btn hm-btn-sm" onClick={() => setSelectedKey(null)}>
              Show all regions
            </button>
          )}
        </div>
      </div>

      <div className="res-subgrid-2" style={{ alignItems: 'start' }}>
        <div className="res-svg-wrap">
          <svg
            viewBox="0 0 420 350"
            style={{ width: '100%', maxWidth: 420, height: 'auto', display: 'block', marginInline: 'auto' }}
            role="group"
            aria-label="Three-set Venn diagram: 53 in all three, 47 Can do and Tested, 24 Can do and Safe, 15 Can do only, 7 Tested only, 1 Tested and Safe, 0 Safe only"
          >
            {/* Three circles */}
            <circle cx={165} cy={145} r={104} fill={c.canDo} fillOpacity={0.18} stroke={c.canDo} strokeWidth={2.4} />
            <circle cx={255} cy={145} r={104} fill={c.tested} fillOpacity={0.18} stroke={c.tested} strokeWidth={2.4} strokeDasharray="6 3" />
            <circle cx={210} cy={222} r={104} fill={c.safe} fillOpacity={0.18} stroke={c.safe} strokeWidth={2.4} strokeDasharray="2 3" />

            {/* Set headers */}
            <text x={112} y={40} textAnchor="middle" fill={c.canDo} fontSize={13} fontWeight={700}>Can do</text>
            <text x={308} y={40} textAnchor="middle" fill={c.tested} fontSize={13} fontWeight={700}>Tested</text>
            <text x={210} y={342} textAnchor="middle" fill={c.safe} fontSize={13} fontWeight={700}>Safe</text>

            {/* Exact 7 region counts */}
            {[
              { key: '100', x: 120, y: 125, n: countMap.get('100') ?? 0 },
              { key: '010', x: 300, y: 125, n: countMap.get('010') ?? 0 },
              { key: '001', x: 210, y: 278, n: countMap.get('001') ?? 0 },
              { key: '110', x: 210, y: 112, n: countMap.get('110') ?? 0 },
              { key: '101', x: 150, y: 212, n: countMap.get('101') ?? 0 },
              { key: '011', x: 270, y: 212, n: countMap.get('011') ?? 0 },
              { key: '111', x: 210, y: 175, n: countMap.get('111') ?? 0 },
            ].map((node) => {
              const active = selectedKey === node.key;
              return (
                <g key={node.key}>
                  <g
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedKey(active ? null : node.key)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Filter region with ${node.n} studies`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedKey(active ? null : node.key);
                      }
                    }}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={active ? 22 : 18}
                      fill={active ? c.ink : c.surface}
                      stroke={active ? c.ink : c.line}
                      strokeWidth={1.5}
                    />
                  </g>
                  <text
                    x={node.x}
                    y={node.y + 5}
                    pointerEvents="none"
                    aria-hidden="true"
                    textAnchor="middle"
                    fill={active ? c.surface : c.ink}
                    fontSize={14}
                    fontWeight={700}
                    fontFamily="Azeret Mono Variable, monospace"
                  >
                    {node.n}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div style={{ display: 'grid', gap: 10, maxHeight: 480, overflowY: 'auto', paddingRight: 4 }}>
          {regions
            .filter((r) => !selectedKey || regionKey(r) === selectedKey)
            .map((r) => {
              const rk = regionKey(r);
              const filtered = r.studies.filter(
                (s) => !q || s.cite.toLowerCase().includes(q) || String(s.id).includes(q)
              );
              return (
                <div key={rk} className="res-subpanel" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                      {regionLabel(r)}
                    </strong>
                    <span className="res-pill-count hm-num">{r.studies.length}</span>
                  </div>
                  {r.studies.length === 0 ? (
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      Zero studies in this region.
                    </span>
                  ) : filtered.length === 0 ? (
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      No match for current search.
                    </span>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {filtered.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className="res-study-tile"
                          style={{
                            borderColor: q && s.cite.toLowerCase().includes(q) ? 'var(--can-do)' : undefined,
                          }}
                          onClick={() => openStudyCard(s.id)}
                        >
                          {s.cite}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
