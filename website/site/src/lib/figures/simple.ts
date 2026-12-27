import periodData from '../../data/figures/01_period.json';
import prismaData from '../../data/figures/04_prisma.json';
import landscapeData from '../../data/figures/06_landscape.json';
import inputsData from '../../data/figures/07_inputs.json';
import modelsData from '../../data/figures/08_models.json';
import autonomyData from '../../data/figures/10_autonomy.json';
import readinessData from '../../data/figures/11_readiness.json';
import failuresData from '../../data/figures/14_failures.json';
import governanceData from '../../data/figures/16_governance.json';
import maintenanceData from '../../data/figures/17_maintenance.json';
import capabilityData from '../../data/figures/21_capability.json';
import primaryData from '../../data/figures/23_primary.json';
import evidenceData from '../../data/figures/25_evidence.json';
import gapsData from '../../data/figures/26_gaps.json';
import countryIso3 from '../../data/country_iso3.json';
import { studies } from '../studies';
import { triColors } from '../plotly';

export interface PlotPanel {
  key: string;
  title: string;
  height?: number;
  ariaLabel: string;
  build: (isDark: boolean) => { traces: any[]; layout?: Record<string, any> };
}

interface CiEntry {
  k: number;
  n: number;
  share: number;
  lo: number;
  hi: number;
}

const isoLookup = countryIso3 as Record<string, string>;

const SMALL_PLACE_COORDS: Record<string, { lat: number; lon: number }> = {
  Singapore: { lat: 1.3521, lon: 103.8198 },
  'Hong Kong': { lat: 22.3193, lon: 114.1694 },
};

const idsWhere = (fn: (s: any) => boolean): number[] => studies.filter(fn).map((s) => s.id);

const DAY = 86_400_000;

// We know the year of each study and not the month. So a value covers its whole year,
// 2026 up to September, and the axis marks the 12 months of each year.
const yearSpan = (year: number) => {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year, year === 2026 ? 9 : 12, 1);
  return { mid: (start + end) / 2, width: end - start };
};
const yearMid = (year: number) => new Date(yearSpan(year).mid).toISOString();
const yearWidth = (year: number) => yearSpan(year).width - 12 * DAY;
const yearAxis = (years: number[], labels: string[], tickColor: string) => ({
  type: 'date',
  range: [`${Math.min(...years)}-01-01`, `${Math.max(...years) + 1}-01-01`],
  tickmode: 'array',
  tickvals: years.map(yearMid),
  ticktext: labels,
  ticks: '',
  ticklabelstandoff: 8,
  showgrid: false,
  minor: { dtick: 'M1', tick0: '2024-01-01', ticks: 'outside', ticklen: 6, tickcolor: tickColor, showgrid: false },
});

export function getSimpleFigurePanels(id: string): PlotPanel[] {
  switch (id) {
    case '01_period':
      return [
        {
          key: 'search',
          title: 'Search results by year (to September 2026)',
          height: 320,
          ariaLabel: 'Bar chart of search results from 2022 to 2026',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = periodData.searchResults as [number, number][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => String(r[0])),
                  y: rows.map((r) => r[1]),
                  marker: { color: c.neutral },
                  hovertemplate: '%{x}: %{y} records<extra></extra>',
                },
              ],
              layout: {
                xaxis: { title: 'Year' },
                yaxis: { title: 'Records found' },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'included',
          title: 'Included studies by year and design',
          height: 320,
          ariaLabel: 'Stacked bar chart of 147 included studies by year and agent design',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = periodData.included as [number, string, number][];
            const years = [...new Set(rows.map((r) => r[0]))].sort();
            const designs = ['Multi-agent', 'Single-agent', 'Both compared'];
            const colors: Record<string, string> = {
              'Multi-agent': c.canDo,
              'Single-agent': c.tested,
              'Both compared': c.safe,
            };
            return {
              traces: designs.map((d) => ({
                type: 'bar',
                name: d,
                x: years.map(String),
                y: years.map((yr) => rows.find((r) => r[0] === yr && r[1] === d)?.[2] ?? 0),
                customdata: years.map((yr) => idsWhere((s) => s.year === yr && s.design === d)),
                marker: { color: colors[d] },
                hovertemplate: '%{x} | ' + d + ': %{y} studies<extra></extra>',
              })),
              layout: {
                barmode: 'stack',
                xaxis: { title: 'Year' },
                yaxis: { title: 'Included studies' },
              },
            };
          },
        },
      ];

    case '04_prisma':
      return [
        {
          key: 'sankey',
          title: 'Study selection flow (206 identified to 147 included)',
          height: 380,
          ariaLabel: 'Sankey diagram showing 206 identified records, 59 removed, and 147 included studies',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = prismaData as [string, string, number][];
            const identified = rows.filter((r) => r[0] === 'identified');
            const removed = rows.filter((r) => r[0] === 'removed');
            const labels = [
              ...identified.map((r) => r[1]),
              'All records (206)',
              'Included (147)',
              ...removed.map((r) => r[1]),
            ];
            const allIdx = identified.length;
            const incIdx = allIdx + 1;
            const source: number[] = [];
            const target: number[] = [];
            const value: number[] = [];
            const linkColors: string[] = [];

            identified.forEach((r, i) => {
              source.push(i);
              target.push(allIdx);
              value.push(r[2]);
              linkColors.push(c.canDoSoft);
            });
            source.push(allIdx);
            target.push(incIdx);
            value.push(147);
            linkColors.push(c.testedSoft);

            removed.forEach((r, i) => {
              source.push(allIdx);
              target.push(incIdx + 1 + i);
              value.push(r[2]);
              linkColors.push(c.safeSoft);
            });

            const nodeColors = labels.map((lbl, i) =>
              i < allIdx ? c.canDo : i === allIdx ? c.neutral : i === incIdx ? c.tested : c.safe
            );

            return {
              traces: [
                {
                  type: 'sankey',
                  arrangement: 'snap',
                  node: {
                    pad: 14,
                    thickness: 16,
                    label: labels,
                    color: nodeColors,
                    line: { color: c.surface, width: 1 },
                  },
                  link: { source, target, value, color: linkColors },
                },
              ],
              layout: { margin: { t: 16, r: 16, b: 16, l: 16 } },
            };
          },
        },
      ];

    case '06_landscape': {
      const countryTotals = new Map<string, number>();
      for (const [country, , count] of landscapeData.countries as [string, string, number][]) {
        countryTotals.set(country, (countryTotals.get(country) ?? 0) + count);
      }
      const countryEntries = [...countryTotals.entries()].sort((a, b) => b[1] - a[1]);
      const choroplethEntries = countryEntries.filter(
        ([name]) => !SMALL_PLACE_COORDS[name] && Boolean(isoLookup[name])
      );
      const smallEntries = countryEntries.filter(([name]) => Boolean(SMALL_PLACE_COORDS[name]));

      return [
        {
          key: 'map',
          title: 'Countries in the 147 studies (world map)',
          height: 360,
          ariaLabel: 'World choropleth map of countries represented in the 147 studies',
          build: (isDark) => {
            const c = triColors(isDark);
            const mapTraces: Record<string, any>[] = [
              {
                type: 'choropleth',
                locationmode: 'ISO-3',
                locations: choroplethEntries.map(([name]) => isoLookup[name] ?? ''),
                z: choroplethEntries.map(([, v]) => v),
                text: choroplethEntries.map(([name]) => name),
                hoverinfo: 'text+z',
                customdata: choroplethEntries.map(([name]) =>
                  idsWhere((s) => Array.isArray(s.countries) && s.countries.includes(name))
                ),
                colorscale: isDark
                  ? [
                      [0, '#1B2D47'],
                      [0.2, '#3567A8'],
                      [1, '#5CA0FF'],
                    ]
                  : [
                      [0, '#DCE8F7'],
                      [0.35, '#5C91DA'],
                      [1, '#1858B8'],
                    ],
                marker: { line: { color: c.surface, width: 0.7 } },
                colorbar: {
                  title: { text: 'Studies', font: { size: 11, color: c.ink } },
                  tickfont: { color: c.muted },
                  thickness: 12,
                },
                hovertemplate: '<b>%{text}</b><br>%{z} studies<extra></extra>',
              },
            ];
            if (smallEntries.length > 0) {
              mapTraces.push({
                type: 'scattergeo',
                mode: 'markers',
                name: 'Small regions',
                lat: smallEntries.map(([name]) => SMALL_PLACE_COORDS[name].lat),
                lon: smallEntries.map(([name]) => SMALL_PLACE_COORDS[name].lon),
                text: smallEntries.map(([name, v]) => `${name}: ${v} studies`),
                hoverinfo: 'text',
                customdata: smallEntries.map(([name]) =>
                  idsWhere((s) => Array.isArray(s.countries) && s.countries.includes(name))
                ),
                marker: {
                  size: smallEntries.map(([, v]) => Math.max(9, Math.min(20, 7 + Math.sqrt(v) * 2.5))),
                  color: isDark ? '#F29B58' : '#D96B1F',
                  line: { color: '#FFFFFF', width: 1.5 },
                },
                hovertemplate: '<b>%{text}</b><extra></extra>',
              });
            }
            return {
              traces: mapTraces,
              layout: {
                margin: { t: 12, r: 12, b: 12, l: 12 },
                showlegend: false,
                geo: {
                  projection: { type: 'natural earth' },
                  showframe: false,
                  showcoastlines: true,
                  coastlinecolor: c.line,
                  showcountries: true,
                  countrycolor: c.line,
                  showland: true,
                  bgcolor: 'rgba(0,0,0,0)',
                  landcolor: isDark ? '#1B2B42' : '#E6EDF5',
                  lakecolor: 'rgba(0,0,0,0)',
                },
              },
            };
          },
        },
        {
          key: 'countries-bar',
          title: `All ${countryEntries.length} countries and regions`,
          height: 675,
          ariaLabel: `Horizontal bar chart listing all ${countryEntries.length} countries and regions including Singapore and Hong Kong`,
          build: (isDark) => {
            const c = triColors(isDark);
            const rev = [...countryEntries].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rev.map(([name]) => name),
                  x: rev.map(([, v]) => v),
                  customdata: rev.map(([name]) =>
                    idsWhere((s) => Array.isArray(s.countries) && s.countries.includes(name))
                  ),
                  marker: { color: c.canDo },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 16, r: 20, b: 44, l: 120 },
                xaxis: { title: 'Studies (papers with multiple countries count once per place)' },
                yaxis: { dtick: 1, automargin: true, tickfont: { size: 11, color: c.muted } },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'domains',
          title: 'Clinical domains',
          height: 330,
          ariaLabel: 'Horizontal bar chart of clinical domains',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(landscapeData.domains as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) => idsWhere((s) => s.domain === r[0])),
                  marker: { color: c.tested },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 16, r: 20, b: 40, l: 210 },
                xaxis: { title: 'Studies' },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'tasks',
          title: 'Healthcare tasks',
          height: 320,
          ariaLabel: 'Horizontal bar chart of healthcare tasks',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(landscapeData.tasks as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) => idsWhere((s) => s.task === r[0])),
                  marker: { color: c.safe },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 16, r: 20, b: 40, l: 150 },
                xaxis: { title: 'Studies' },
                showlegend: false,
              },
            };
          },
        },
      ];
    }

    case '07_inputs':
      return [
        {
          key: 'inputs-total',
          title: 'Input data types across 147 studies (multi-select)',
          height: 330,
          ariaLabel: 'Horizontal bar chart of input data modalities',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(inputsData.inputs as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) =>
                    idsWhere((s) => Array.isArray(s.inputs) && s.inputs.includes(r[0]))
                  ),
                  marker: { color: c.canDo },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 16, r: 20, b: 40, l: 138 },
                xaxis: { title: 'Studies (sum exceeds 147 because studies read several inputs)' },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'inputs-bubble',
          title: 'Inputs by healthcare task (bubble size = share of task)',
          height: 370,
          ariaLabel: 'Bubble table of input data types by healthcare task',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = inputsData.byTask as [string, string, number, number][];
            return {
              traces: [
                {
                  type: 'scatter',
                  mode: 'markers',
                  x: rows.map((r) => r[0]),
                  y: rows.map((r) => r[1]),
                  customdata: rows.map((r) =>
                    idsWhere(
                      (s) => s.task === r[0] && Array.isArray(s.inputs) && s.inputs.includes(r[1])
                    )
                  ),
                  text: rows.map((r) => `${r[2]} studies (${Math.round(r[3] * 100)}%)`),
                  marker: {
                    size: rows.map((r) => Math.max(8, Math.sqrt(r[3]) * 38)),
                    color: rows.map((r) => r[3]),
                    colorscale: isDark
                      ? [
                          [0, '#22344D'],
                          [1, '#5CA0FF'],
                        ]
                      : [
                          [0, '#E6F0FD'],
                          [1, '#1858B8'],
                        ],
                    line: { color: c.surface, width: 1 },
                  },
                  hovertemplate: '%{x} | %{y}<br>%{text}<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 18, r: 20, b: 92, l: 138 },
                xaxis: { tickangle: -28 },
                showlegend: false,
              },
            };
          },
        },
      ];

    case '08_models':
      return [
        {
          key: 'families',
          title: 'Model families by agent design',
          height: 340,
          ariaLabel: 'Stacked bar chart of model families by agent design',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = modelsData.families as [string, string, number][];
            const fams = [...new Set(rows.map((r) => r[0]))];
            const designs = ['Multi-agent', 'Single-agent', 'Both compared'];
            const colors: Record<string, string> = {
              'Multi-agent': c.canDo,
              'Single-agent': c.tested,
              'Both compared': c.safe,
            };
            return {
              traces: designs.map((d) => ({
                type: 'bar',
                name: d,
                x: fams,
                y: fams.map((f) => rows.find((r) => r[0] === f && r[1] === d)?.[2] ?? 0),
                customdata: fams.map((f) =>
                  idsWhere((s) => s.design === d && Array.isArray(s.models) && s.models.includes(f))
                ),
                marker: { color: colors[d] },
                hovertemplate: '%{x} | ' + d + ': %{y} studies<extra></extra>',
              })),
              layout: {
                barmode: 'stack',
                margin: { t: 30, r: 16, b: 80, l: 48 },
                xaxis: { tickangle: -26 },
                yaxis: { title: 'Studies' },
              },
            };
          },
        },
        {
          key: 'access-sizes',
          title: 'Model access by design',
          height: 320,
          ariaLabel: 'Stacked bar chart of model access by agent design',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = modelsData.access as [string, string, number][];
            const designs = ['Multi-agent', 'Single-agent', 'Both compared'];
            const accesses = ['Both', 'Closed', 'Open', 'Not stated'];
            const cols = [c.canDo, c.safe, c.tested, c.neutral];
            return {
              traces: accesses.map((a, idx) => ({
                type: 'bar',
                name: a,
                x: designs,
                y: designs.map((d) => rows.find((r) => r[0] === d && r[1] === a)?.[2] ?? 0),
                customdata: designs.map((d) =>
                  idsWhere((s) => s.design === d && (a === 'Not stated' ? s.modelAccess == null : s.modelAccess === a))
                ),
                marker: { color: cols[idx] },
              })),
              layout: { barmode: 'stack', yaxis: { title: 'Studies' } },
            };
          },
        },
        {
          key: 'sizes',
          title: 'Stated model sizes',
          height: 320,
          ariaLabel: 'Bar chart of stated model parameter sizes',
          build: (isDark) => {
            const c = triColors(isDark);
            const order = ['Under 10B', '10B to 30B', '30B to 70B', '70B to 100B', '100B or more'];
            const rows = modelsData.sizes as [string, number][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: order,
                  y: order.map((o) => rows.find((r) => r[0] === o)?.[1] ?? 0),
                  customdata: order.map((o) =>
                    idsWhere((s) => Array.isArray(s.modelSizes) && s.modelSizes.includes(o))
                  ),
                  marker: { color: c.tested },
                  hovertemplate: '%{x}: %{y} studies<extra></extra>',
                },
              ],
              layout: { yaxis: { title: 'Studies' }, showlegend: false },
            };
          },
        },
      ];

    case '10_autonomy':
      return [
        {
          key: 'heatmap',
          title: 'Autonomy level by task',
          height: 340,
          ariaLabel: 'Heatmap of autonomy levels across eight healthcare tasks',
          build: (isDark) => {
            const rows = autonomyData.byTask as [string, string, number][];
            const tasks = [...new Set(rows.map((r) => r[0]))];
            const levels = ['Only advises', 'Acts after approval', 'Bounded action', 'Fully autonomous'];
            const z = levels.map((lvl) =>
              tasks.map((t) => rows.find((r) => r[0] === t && r[1] === lvl)?.[2] ?? 0)
            );
            const cd = levels.map((lvl) =>
              tasks.map((t) => idsWhere((s) => s.task === t && s.autonomy === lvl))
            );
            return {
              traces: [
                {
                  type: 'heatmap',
                  x: tasks,
                  y: levels,
                  z,
                  customdata: cd,
                  text: z.map((r) => r.map((v) => (v ? String(v) : ''))),
                  texttemplate: '%{text}',
                  colorscale: isDark
                    ? [
                        [0, '#0B1320'],
                        [1, '#F29B58'],
                      ]
                    : [
                        [0, '#F4F7FA'],
                        [1, '#B45714'],
                      ],
                  hovertemplate: '%{x} | %{y}: %{z} studies<extra></extra>',
                },
              ],
              layout: { margin: { t: 20, r: 20, b: 86, l: 138 }, xaxis: { tickangle: -25 } },
            };
          },
        },
        {
          key: 'rights',
          title: 'Action rights across 147 studies',
          height: 320,
          ariaLabel: 'Horizontal bar chart of system action rights',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(autonomyData.rights as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) =>
                    idsWhere((s) =>
                      r[0].includes('outside')
                        ? s.externalCalls === true
                        : r[0].includes('permissions')
                          ? s.permissions === true
                          : s.irreversible === true
                    )
                  ),
                  marker: { color: c.canDo },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 16, r: 20, b: 40, l: 120 },
                yaxis: { automargin: true },
                xaxis: { title: 'Studies' },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'path',
          title: 'Path to a human by autonomy level (with 95% intervals)',
          height: 320,
          ariaLabel: 'Bar chart with 95 percent intervals showing path to a human by autonomy level',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = autonomyData.pathToHuman as [string, CiEntry][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => `${r[0]}<br>${r[1].k} of ${r[1].n}`),
                  y: rows.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: rows.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.ink,
                  },
                  customdata: rows.map((r) =>
                    idsWhere((s) => s.autonomy === r[0] && s.pathToHuman === true)
                  ),
                  marker: { color: c.safe },
                  hovertemplate: '%{x}<br>%{y:.1f}%<extra></extra>',
                },
              ],
              layout: {
                yaxis: { title: 'Percent with path to a human', range: [0, 118] },
                showlegend: false,
              },
            };
          },
        },
      ];

    case '11_readiness':
      return [
        {
          key: 'stage',
          title: 'Development stage across 147 studies',
          height: 320,
          ariaLabel: 'Horizontal bar chart of development stages across 147 studies',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(readinessData.stage as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) => idsWhere((s) => s.stage === r[0])),
                  marker: { color: c.canDo },
                  hovertemplate: '%{y}: %{x} studies<extra></extra>',
                },
              ],
              layout: { margin: { t: 18, r: 20, b: 40, l: 210 }, xaxis: { title: 'Studies' }, showlegend: false },
            };
          },
        },
        {
          key: 'openness',
          title: 'Code and prompt sharing (with 95% intervals)',
          height: 320,
          ariaLabel: 'Bar chart of code and prompt sharing with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = readinessData.openness as [string, CiEntry][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => `${r[0]}<br>${r[1].k} of ${r[1].n}`),
                  y: rows.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: rows.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.ink,
                  },
                  customdata: rows.map((r) =>
                    idsWhere((s) =>
                      r[0] === 'Code' ? s.code : r[0] === 'Prompts' ? s.prompts : s.codeAndPrompts
                    )
                  ),
                  marker: { color: c.tested },
                  hovertemplate: '%{x}<br>%{y:.1f}%<extra></extra>',
                },
              ],
              layout: { yaxis: { title: 'Percent of studies', range: [0, 95] }, showlegend: false },
            };
          },
        },
        {
          key: 'oversight-stage',
          title: 'Oversight by stage (with 95% intervals)',
          height: 330,
          ariaLabel: 'Grouped bar chart of oversight by development stage with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = readinessData.oversight as [string, string, CiEntry][];
            const stages = [...new Set(rows.map((r) => r[0]))];
            const metrics = ['Expert review', 'Path to a human', 'Named rule'];
            const colors = [c.tested, c.safe, c.canDo];
            return {
              traces: metrics.map((m, i) => {
                const sub = stages.map((st) => rows.find((r) => r[0] === st && r[1] === m)?.[2]);
                return {
                  type: 'bar',
                  name: m,
                  x: stages,
                  y: sub.map((e) => (e ? e.share * 100 : 0)),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: sub.map((e) => (e ? (e.hi - e.share) * 100 : 0)),
                    arrayminus: sub.map((e) => (e ? (e.share - e.lo) * 100 : 0)),
                    color: c.ink,
                  },
                  marker: { color: colors[i] },
                };
              }),
              layout: { barmode: 'group', yaxis: { title: 'Percent of studies', range: [0, 102] } },
            };
          },
        },
      ];

    case '14_failures':
      return [
        {
          key: 'types',
          title: 'Reported failure types: single-agent vs multi-agent (95% CI)',
          height: 380,
          ariaLabel: 'Grouped horizontal bar chart of failure types comparing single and multi-agent studies with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = failuresData.types as [string, string, CiEntry][];
            const types = [...new Set(rows.map((r) => r[0]))].reverse();
            return {
              traces: ['Multi-agent', 'Single-agent'].map((d) => {
                const sub = types.map((t) => rows.find((r) => r[0] === t && r[1] === d)?.[2]);
                return {
                  type: 'bar',
                  orientation: 'h',
                  name: d,
                  y: types,
                  x: sub.map((e) => (e ? e.share * 100 : 0)),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: sub.map((e) => (e ? (e.hi - e.share) * 100 : 0)),
                    arrayminus: sub.map((e) => (e ? (e.share - e.lo) * 100 : 0)),
                    color: c.ink,
                  },
                  customdata: types.map((t) =>
                    idsWhere(
                      (s) => s.design === d && Array.isArray(s.failureTypes) && s.failureTypes.includes(t)
                    )
                  ),
                  marker: { color: d === 'Multi-agent' ? c.canDo : c.tested },
                };
              }),
              layout: {
                barmode: 'group',
                margin: { t: 30, r: 20, b: 44, l: 210 },
                xaxis: { title: 'Percent of studies reporting failure type' },
              },
            };
          },
        },
        {
          key: 'by-expert',
          title: 'Mean failure items reported by expert review (95% CI)',
          height: 320,
          ariaLabel: 'Bar chart of mean failure count by presence of expert review with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = failuresData.byExpert as [string, { n: number; mean: number; lo: number; hi: number }][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => `${r[0]} (n=${r[1].n})`),
                  y: rows.map((r) => r[1].mean),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => r[1].hi - r[1].mean),
                    arrayminus: rows.map((r) => r[1].mean - r[1].lo),
                    color: c.ink,
                  },
                  customdata: rows.map((r) =>
                    idsWhere((s) => (r[0] === 'Expert review') === (s.expertReview === true))
                  ),
                  marker: { color: [c.neutral, c.tested] },
                },
              ],
              layout: { yaxis: { title: 'Mean failures reported', range: [0, 5] }, showlegend: false },
            };
          },
        },
      ];

    case '16_governance':
      return [
        {
          key: 'by-year',
          title: 'Named rule or standard by year (95% CI)',
          height: 320,
          ariaLabel: 'Bar chart of studies naming a law or standard by year with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = governanceData.byYear as [number, CiEntry][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => yearMid(r[0])),
                  width: rows.map((r) => yearWidth(r[0])),
                  y: rows.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: rows.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.ink,
                  },
                  customdata: rows.map((r) => idsWhere((s) => s.year === r[0] && s.namedRule === true)),
                  marker: { color: c.safe },
                  hovertext: rows.map((r) => `${r[0]}: ${(r[1].share * 100).toFixed(1)}% (${r[1].k} of ${r[1].n})`),
                  hovertemplate: '%{hovertext}<extra></extra>',
                },
              ],
              layout: {
                margin: { t: 28, r: 20, b: 60, l: 56 },
                xaxis: yearAxis(rows.map((r) => r[0]), rows.map((r) => `${r[0]}<br>${r[1].k} of ${r[1].n}`), c.muted),
                yaxis: { title: 'Percent naming a rule', range: [0, 44] },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'by-risk',
          title: 'Named rule or standard by risk group (95% CI)',
          height: 330,
          ariaLabel: 'Grouped bar chart showing named rules by risk group with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = governanceData.byRisk as [string, string, CiEntry][];
            const labels = rows.map((r) => `${r[0]}: ${r[1]} (${r[2].k} of ${r[2].n})`);
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: [...labels].reverse(),
                  x: [...rows].reverse().map((r) => r[2].share * 100),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: [...rows].reverse().map((r) => (r[2].hi - r[2].share) * 100),
                    arrayminus: [...rows].reverse().map((r) => (r[2].share - r[2].lo) * 100),
                    color: c.ink,
                  },
                  marker: { color: [...rows].reverse().map((r) => (r[1] === 'Yes' ? c.safe : c.slate)) },
                },
              ],
              layout: {
                margin: { t: 18, r: 24, b: 40, l: 120 },
                yaxis: { automargin: true },
                xaxis: { title: 'Percent naming a rule', range: [0, 102] },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'per-study',
          title: 'How many rules each study names',
          height: 320,
          ariaLabel: 'Bar chart showing count of named rules per study',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = governanceData.perStudy as [string, number][];
            return {
              traces: [
                {
                  type: 'bar',
                  x: rows.map((r) => `${r[0]} ${r[0] === '1' ? 'rule' : 'rules'}`),
                  y: rows.map((r) => r[1]),
                  customdata: rows.map((r) =>
                    idsWhere((s) =>
                      r[0] === '3 or more' ? s.rulesCount >= 3 : s.rulesCount === Number(r[0])
                    )
                  ),
                  marker: { color: c.tested },
                  text: rows.map((r) => String(r[1])),
                  textposition: 'outside',
                },
              ],
              layout: {
                yaxis: { title: 'Studies', range: [0, 145] },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'rules',
          title: 'Laws, regulators, and standards named',
          height: 340,
          ariaLabel: 'Horizontal bar chart of named laws and standards',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(governanceData.rules as [string, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  customdata: rows.map((r) =>
                    idsWhere((s) => Array.isArray(s.rules) && s.rules.includes(r[0]))
                  ),
                  marker: { color: c.canDo },
                },
              ],
              layout: { margin: { t: 16, r: 20, b: 40, l: 175 }, xaxis: { title: 'Studies' }, showlegend: false },
            };
          },
        },
      ];

    case '17_maintenance':
      return [
        {
          key: 'groups',
          title: 'Maintenance reporting by study group',
          height: 320,
          ariaLabel: 'Stacked bar chart of maintenance reporting across study groups',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = maintenanceData.groups as [string, number, number, number, number][];
            return {
              traces: [
                {
                  type: 'bar',
                  name: 'No mention found',
                  x: rows.map((r) => r[0]),
                  y: rows.map((r) => r[2]),
                  marker: { color: c.slate },
                },
                {
                  type: 'bar',
                  name: 'Names the need',
                  x: rows.map((r) => r[0]),
                  y: rows.map((r) => r[3]),
                  marker: { color: c.safe },
                },
                {
                  type: 'bar',
                  name: 'Built, measured, or specified',
                  x: rows.map((r) => r[0]),
                  y: rows.map((r) => r[4]),
                  marker: { color: c.tested },
                },
              ],
              layout: { barmode: 'stack', yaxis: { title: 'Studies' } },
            };
          },
        },
        {
          key: 'parts',
          title: 'Six maintenance parts: built vs named only',
          height: 320,
          ariaLabel: 'Stacked bar chart of six maintenance parts showing built versus named counts',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = [...(maintenanceData.parts as [string, number, number][])].reverse();
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  name: 'Built, measured, or specified',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[1]),
                  marker: { color: c.tested },
                },
                {
                  type: 'bar',
                  orientation: 'h',
                  name: 'Names the need',
                  y: rows.map((r) => r[0]),
                  x: rows.map((r) => r[2]),
                  marker: { color: c.safe },
                },
              ],
              layout: {
                barmode: 'stack',
                margin: { t: 28, r: 20, b: 40, l: 190 },
                xaxis: { title: 'Studies' },
              },
            };
          },
        },
      ];

    case '21_capability':
      return [
        {
          key: 'heatmap',
          title: 'Capability score vs assurance score (Spearman r = 0.12, 95% CI -0.04 to 0.27)',
          height: 340,
          ariaLabel: 'Heatmap of capability score versus assurance score across 147 studies',
          build: (isDark) => {
            const cells = capabilityData.cells as [number, number, number][];
            const xVals = [0, 1, 2, 3, 4, 5, 6, 7];
            const yVals = [0, 1, 2, 3, 4, 5, 6];
            const z = yVals.map((y) =>
              xVals.map((x) => cells.find((cell) => cell[0] === x && cell[1] === y)?.[2] ?? 0)
            );
            return {
              traces: [
                {
                  type: 'heatmap',
                  x: xVals.map(String),
                  y: yVals.map(String),
                  z,
                  customdata: yVals.map((y) =>
                    xVals.map((x) => idsWhere((s) => s.capabilityScore === x && s.assuranceScore === y))
                  ),
                  text: z.map((r) => r.map((v) => (v ? String(v) : ''))),
                  texttemplate: '%{text}',
                  colorscale: isDark
                    ? [
                        [0, '#0B1320'],
                        [1, '#5CA0FF'],
                      ]
                    : [
                        [0, '#F4F7FA'],
                        [1, '#1858B8'],
                      ],
                  hovertemplate: 'Capability %{x} | Assurance %{y}: %{z} studies<extra></extra>',
                },
              ],
              layout: {
                xaxis: { title: 'Capability score (0 to 7)' },
                yaxis: { title: 'Assurance score (0 to 6)' },
              },
            };
          },
        },
        {
          key: 'by-risk',
          title: 'Testing share by risk tier (95% CI)',
          height: 340,
          ariaLabel: 'Grouped bar chart of testing shares across four risk tiers with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            const rows = capabilityData.byRisk as [string, string, CiEntry][];
            const tiers = [...new Set(rows.map((r) => r[0]))];
            const checks = ['Real-world data', 'Expert review', 'Prospective data'];
            const cols = [c.canDo, c.tested, c.safe];
            return {
              traces: checks.map((ck, i) => {
                const sub = tiers.map((t) => rows.find((r) => r[0] === t && r[1] === ck)?.[2]);
                return {
                  type: 'bar',
                  name: ck,
                  x: tiers,
                  y: sub.map((e) => (e ? e.share * 100 : 0)),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: sub.map((e) => (e ? (e.hi - e.share) * 100 : 0)),
                    arrayminus: sub.map((e) => (e ? (e.share - e.lo) * 100 : 0)),
                    color: c.ink,
                  },
                  marker: { color: cols[i] },
                };
              }),
              layout: {
                barmode: 'group',
                margin: { t: 28, r: 16, b: 64, l: 50 },
                yaxis: { title: 'Percent of tier', range: [0, 102] },
              },
            };
          },
        },
      ];

    case '23_primary': {
      const blocks = primaryData as {
        outcome: string;
        multi: CiEntry;
        single: CiEntry;
        rows: [string, number, number, number][];
      }[];
      return [
        {
          key: 'raw',
          title: 'Multi-agent (n=90) vs single-agent (n=39) with 95% intervals',
          height: 320,
          ariaLabel: 'Grouped bar chart comparing multi-agent and single-agent shares for three outcomes',
          build: (isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'bar',
                  name: 'Multi-agent (n=90)',
                  x: blocks.map((b) => b.outcome),
                  y: blocks.map((b) => b.multi.share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: blocks.map((b) => (b.multi.hi - b.multi.share) * 100),
                    arrayminus: blocks.map((b) => (b.multi.share - b.multi.lo) * 100),
                    color: c.ink,
                  },
                  marker: { color: c.canDo },
                },
                {
                  type: 'bar',
                  name: 'Single-agent (n=39)',
                  x: blocks.map((b) => b.outcome),
                  y: blocks.map((b) => b.single.share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: blocks.map((b) => (b.single.hi - b.single.share) * 100),
                    arrayminus: blocks.map((b) => (b.single.share - b.single.lo) * 100),
                    color: c.ink,
                  },
                  marker: { color: c.tested },
                },
              ],
              layout: { barmode: 'group', yaxis: { title: 'Percent of studies', range: [0, 100] } },
            };
          },
        },
        {
          key: 'forest',
          title: 'Difference (multi minus single) across nine models (95% CI)',
          height: 410,
          ariaLabel: 'Forest interval plot showing multi-agent minus single-agent differences across nine model specifications',
          build: (isDark) => {
            const c = triColors(isDark);
            const colors = [c.canDo, c.tested, c.safe];
            const labels = [...blocks[0].rows].map((r) => r[0]).reverse();
            return {
              traces: blocks.map((b, bi) => {
                const rev = [...b.rows].reverse();
                return {
                  type: 'scatter',
                  mode: 'markers',
                  name: b.outcome,
                  x: rev.map((r) => r[1] * 100),
                  y: labels.map((lbl, idx) => idx + (bi - 1) * 0.22),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: rev.map((r) => (r[3] - r[1]) * 100),
                    arrayminus: rev.map((r) => (r[1] - r[2]) * 100),
                    color: colors[bi],
                    thickness: 1.8,
                  },
                  marker: { color: colors[bi], size: 7, symbol: bi === 0 ? 'circle' : bi === 1 ? 'square' : 'diamond' },
                  hovertemplate: b.outcome + ': %{x:.1f} pts<extra></extra>',
                };
              }),
              layout: {
                margin: { t: 30, r: 20, b: 46, l: 235 },
                xaxis: { title: 'Difference in percentage points (multi minus single)', zeroline: true, zerolinewidth: 1.6 },
                yaxis: { tickvals: labels.map((_, i) => i), ticktext: labels },
              },
            };
          },
        },
      ];
    }

    case '25_evidence': {
      const ladder = evidenceData.ladder as [string, string, number][];
      const prosp = evidenceData.prospective as { all: [number, CiEntry][]; withoutACM: [number, CiEntry][] };
      const multi = evidenceData.multi as { all: [number, CiEntry][]; withoutACM: [number, CiEntry][] };
      return [
        {
          key: 'ladder',
          title: 'Evidence level by agent design',
          height: 320,
          ariaLabel: 'Stacked bar chart of highest evidence level by agent design',
          build: (isDark) => {
            const c = triColors(isDark);
            const designs = ['Multi-agent', 'Single-agent', 'Both compared'];
            const levels = ['No real-world data', 'Real-world data, retrospective', 'Pilot', 'Prospective data'];
            const cols = [c.slate, c.canDo, c.safe, c.tested];
            return {
              traces: levels.map((lvl, i) => ({
                type: 'bar',
                name: lvl,
                x: designs,
                y: designs.map((d) => ladder.find((r) => r[0] === d && r[1] === lvl)?.[2] ?? 0),
                customdata: designs.map((d) => idsWhere((s) => s.design === d && s.evidence === lvl)),
                marker: { color: cols[i] },
              })),
              layout: { barmode: 'stack', yaxis: { title: 'Studies' } },
            };
          },
        },
        {
          key: 'trends-prospective',
          title: 'Prospective data trend: all studies vs without ACM papers (95% CI)',
          height: 320,
          ariaLabel: 'Line chart with 95 percent intervals comparing prospective data trend with and without ACM papers',
          build: (isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'All studies',
                  x: prosp.all.map((r) => yearMid(r[0])),
                  error_x: {
                    type: 'data',
                    array: prosp.all.map((r) => yearWidth(r[0]) / 2),
                    color: c.canDo,
                    thickness: 5,
                    width: 0,
                  },
                  hovertext: prosp.all.map((r) => `${r[0]}: ${(r[1].share * 100).toFixed(1)}% (${r[1].k} of ${r[1].n})`),
                  hovertemplate: '%{hovertext}<extra>%{fullData.name}</extra>',
                  y: prosp.all.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: prosp.all.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: prosp.all.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.canDo,
                  },
                  line: { color: c.canDo, width: 1.5 },
                  marker: { color: c.canDo, size: 8, symbol: 'circle' },
                },
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'Without ACM papers',
                  x: prosp.withoutACM.map((r) => yearMid(r[0])),
                  error_x: {
                    type: 'data',
                    array: prosp.withoutACM.map((r) => yearWidth(r[0]) / 2),
                    color: c.safe,
                    thickness: 5,
                    width: 0,
                  },
                  hovertext: prosp.withoutACM.map((r) => `${r[0]}: ${(r[1].share * 100).toFixed(1)}% (${r[1].k} of ${r[1].n})`),
                  hovertemplate: '%{hovertext}<extra>%{fullData.name}</extra>',
                  y: prosp.withoutACM.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: prosp.withoutACM.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: prosp.withoutACM.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.safe,
                  },
                  line: { color: c.safe, width: 1.5, dash: 'dash' },
                  marker: { color: c.safe, size: 8, symbol: 'diamond' },
                },
              ],
              layout: { xaxis: yearAxis(prosp.all.map((r) => r[0]), prosp.all.map((r) => String(r[0])), c.muted), yaxis: { title: 'Percent with prospective data', range: [0, 78] } },
            };
          },
        },
        {
          key: 'trends-multi',
          title: 'Multi-agent share trend: all studies vs without ACM papers (95% CI)',
          height: 320,
          ariaLabel: 'Line chart with 95 percent intervals comparing multi-agent share with and without ACM papers',
          build: (isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'All studies',
                  x: multi.all.map((r) => yearMid(r[0])),
                  error_x: {
                    type: 'data',
                    array: multi.all.map((r) => yearWidth(r[0]) / 2),
                    color: c.canDo,
                    thickness: 5,
                    width: 0,
                  },
                  hovertext: multi.all.map((r) => `${r[0]}: ${(r[1].share * 100).toFixed(1)}% (${r[1].k} of ${r[1].n})`),
                  hovertemplate: '%{hovertext}<extra>%{fullData.name}</extra>',
                  y: multi.all.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: multi.all.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: multi.all.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.canDo,
                  },
                  line: { color: c.canDo, width: 1.5 },
                  marker: { color: c.canDo, size: 8, symbol: 'circle' },
                },
                {
                  type: 'scatter',
                  mode: 'lines+markers',
                  name: 'Without ACM papers',
                  x: multi.withoutACM.map((r) => yearMid(r[0])),
                  error_x: {
                    type: 'data',
                    array: multi.withoutACM.map((r) => yearWidth(r[0]) / 2),
                    color: c.safe,
                    thickness: 5,
                    width: 0,
                  },
                  hovertext: multi.withoutACM.map((r) => `${r[0]}: ${(r[1].share * 100).toFixed(1)}% (${r[1].k} of ${r[1].n})`),
                  hovertemplate: '%{hovertext}<extra>%{fullData.name}</extra>',
                  y: multi.withoutACM.map((r) => r[1].share * 100),
                  error_y: {
                    type: 'data',
                    symmetric: false,
                    array: multi.withoutACM.map((r) => (r[1].hi - r[1].share) * 100),
                    arrayminus: multi.withoutACM.map((r) => (r[1].share - r[1].lo) * 100),
                    color: c.safe,
                  },
                  line: { color: c.safe, width: 1.5, dash: 'dash' },
                  marker: { color: c.safe, size: 8, symbol: 'diamond' },
                },
              ],
              layout: { xaxis: yearAxis(multi.all.map((r) => r[0]), multi.all.map((r) => String(r[0])), c.muted), yaxis: { title: 'Percent multi-agent or both', range: [0, 102] } },
            };
          },
        },
      ];
    }

    case '26_gaps': {
      const rows = [...(gapsData as { gap: string; studiesWithGap: CiEntry; noMatchInNotes: number[]; noMatchInText: number[] }[])].reverse();
      return [
        {
          key: 'gaps-share',
          title: 'Share of applicable studies with each gap (95% CI)',
          height: 360,
          ariaLabel: 'Horizontal bar chart showing eight gaps with 95 percent intervals',
          build: (isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'bar',
                  orientation: 'h',
                  y: rows.map((r) => `${r.gap} (${r.studiesWithGap.k} of ${r.studiesWithGap.n})`),
                  x: rows.map((r) => r.studiesWithGap.share * 100),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r.studiesWithGap.hi - r.studiesWithGap.share) * 100),
                    arrayminus: rows.map((r) => (r.studiesWithGap.share - r.studiesWithGap.lo) * 100),
                    color: c.ink,
                  },
                  marker: { color: c.safe },
                },
              ],
              layout: {
                margin: { t: 18, r: 24, b: 40, l: 120 },
                yaxis: { automargin: true },
                xaxis: { title: 'Percent of applicable studies', range: [0, 100] },
                showlegend: false,
              },
            };
          },
        },
        {
          key: 'gaps-search',
          title: 'Share with no matching passage in notes vs full text (95% CI)',
          height: 360,
          ariaLabel: 'Interval dot plot comparing no match in notes versus full text across eight gaps',
          build: (isDark) => {
            const c = triColors(isDark);
            return {
              traces: [
                {
                  type: 'scatter',
                  mode: 'markers',
                  name: 'No match in notes',
                  x: rows.map((r) => r.noMatchInNotes[0] * 100),
                  y: rows.map((r) => r.gap),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r.noMatchInNotes[2] - r.noMatchInNotes[0]) * 100),
                    arrayminus: rows.map((r) => (r.noMatchInNotes[0] - r.noMatchInNotes[1]) * 100),
                    color: c.canDo,
                  },
                  marker: { color: c.canDo, size: 8, symbol: 'circle' },
                },
                {
                  type: 'scatter',
                  mode: 'markers',
                  name: 'No match in text',
                  x: rows.map((r) => r.noMatchInText[0] * 100),
                  y: rows.map((r) => r.gap),
                  error_x: {
                    type: 'data',
                    symmetric: false,
                    array: rows.map((r) => (r.noMatchInText[2] - r.noMatchInText[0]) * 100),
                    arrayminus: rows.map((r) => (r.noMatchInText[0] - r.noMatchInText[1]) * 100),
                    color: c.tested,
                  },
                  marker: { color: c.tested, size: 8, symbol: 'square' },
                },
              ],
              layout: {
                margin: { t: 28, r: 20, b: 44, l: 215 },
                xaxis: { title: 'Percent without matching passage', range: [0, 105] },
              },
            };
          },
        },
      ];
    }

    default:
      return [];
  }
}
