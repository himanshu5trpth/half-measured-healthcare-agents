import chartTypesRaw from '../data/chart_types.json';
import fieldsRaw from '../data/fields.json';
import countryIso3Raw from '../data/country_iso3.json';
import { formatCellValue, parseStudyIds, type Field, type Study } from './studies';
import type { Mode } from './mode';
import { hoverLabelStyle, withReadableHoverLabels } from './plotly';

// Plotly has no scale named Teal and its default is white in the middle, so dark mode gets its own
const DARK_BLUES = [[0, '#16263D'], [0.35, '#1D4E7A'], [1, '#5CA0FF']];
const LIGHT_BLUES = [[0, '#EAF1FA'], [0.35, '#9EC2F0'], [1, '#1858B8']];

export interface ChartTypeDef {
  id: string;
  name: string;
  family: string;
  plotly: string;
  x: string | null;
  y: string | null;
  z: string | null;
  options: string;
  tip: string;
}

export interface BuilderFilters {
  task: string;
  year: string;
  design: string;
  /** Only these studies, from a link with ?ids= */
  ids?: number[];
}

export interface BuilderState {
  chart: string;
  x: string | null;
  y: string | null;
  z: string | null;
  color: string | null;
  multiCols: string[];
  filters: BuilderFilters;
  norm: 'count' | 'percent';
  logEval: boolean;
  view2d: boolean;
}

export interface ChartFitResult {
  ok: boolean;
  reason: string;
}

export interface WaffleSquare {
  studyId: number;
  cite: string;
  group: string;
  color: string;
  valueLabel: string;
}

export interface WaffleGroup {
  label: string;
  color: string;
  count: number;
  ids: number[];
}

export interface WaffleSpec {
  title: string;
  squares: WaffleSquare[];
  groups: WaffleGroup[];
  multiNote: boolean;
}

export interface UpsetSetRow {
  key: string;
  label: string;
  count: number;
  ids: number[];
}

export interface UpsetCombo {
  key: string;
  activeKeys: string[];
  label: string;
  count: number;
  ids: number[];
}

export interface UpsetSpec {
  title: string;
  sets: UpsetSetRow[];
  combos: UpsetCombo[];
  totalStudies: number;
}

export interface CountrySummary {
  country: string;
  iso3: string;
  count: number;
  ids: number[];
  noPolygon: boolean;
}

export type PlotlyTrace = Record<string, unknown>;
export type PlotlyLayout = Record<string, unknown>;

export interface BuiltChartSpec {
  engine: 'plotly' | 'waffle' | 'upset';
  traces?: PlotlyTrace[];
  layout?: PlotlyLayout;
  waffle?: WaffleSpec;
  upset?: UpsetSpec;
  countries?: CountrySummary[];
  csvRows: Record<string, unknown>[];
  includedIds: number[];
  missingCount: number;
  multiNote: boolean;
  evalUnitAutoColor: boolean;
  effectiveColor: string | null;
  isMap: boolean;
  is3d: boolean;
  usesEvalSize: boolean;
  supportsNorm: boolean;
  usesMultiCols: boolean;
  title: string;
  subtitle: string;
}

export const CHART_FAMILIES = [
  'Compare',
  'Change over time',
  'Parts of a whole',
  'Two columns at once',
  'Spread of numbers',
  'Numbers against numbers',
  '3D',
  'Places',
] as const;

export const MULTI_COLUMN_CHARTS = new Set([
  'funnel',
  'parcats',
  'sankey',
  'upset',
  'radar',
  'splom',
  'parcoords',
]);

export const THREE_D_CHARTS = new Set([
  'scatter3d',
  'bubble3d',
  'bar3d',
  'surface',
  'ternary',
]);

export const COUNT_PERCENT_CHARTS = new Set([
  'bar',
  'barh',
  'grouped',
  'stacked',
  'stacked100',
  'lollipop',
  'polarbar',
]);

const PLOTTABLE_TYPES = new Set(['cat', 'multi', 'bool', 'num']);

export const chartTypes: ChartTypeDef[] = chartTypesRaw as ChartTypeDef[];
const allFields: Field[] = fieldsRaw as Field[];
const countryIso3: Record<string, string> = countryIso3Raw as Record<string, string>;

const fieldMap = new Map<string, Field>(allFields.map((f) => [f.key, f]));
const chartMap = new Map<string, ChartTypeDef>(chartTypes.map((c) => [c.id, c]));

/** Small regions without a polygon outline in world_110m.json. */
const SMALL_PLACE_COORDS: Record<string, { lat: number; lon: number }> = {
  Singapore: { lat: 1.3521, lon: 103.8198 },
  'Hong Kong': { lat: 22.3193, lon: 114.1694 },
};

const LIGHT_PALETTE = [
  '#1858B8',
  '#0B7A68',
  '#B45714',
  '#5D4B9E',
  '#1B7F9E',
  '#8C4A6E',
  '#4F6E2A',
  '#485D78',
  '#9A6324',
  '#2E6F5E',
];

const DARK_PALETTE = [
  '#5CA0FF',
  '#35C9B0',
  '#F29B58',
  '#A594F9',
  '#55C2E2',
  '#DE8BB7',
  '#94C458',
  '#9FB2C9',
  '#D9A05B',
  '#64D4B5',
];

export const DEFAULT_FILTERS: BuilderFilters = {
  task: '',
  year: '',
  design: '',
};

/** Default starting state mirrors Starter Question 1. */
export const DEFAULT_BUILDER_STATE: BuilderState = {
  chart: 'stacked100',
  x: 'task',
  y: null,
  z: 'evidence',
  color: 'evidence',
  multiCols: [],
  filters: { ...DEFAULT_FILTERS },
  norm: 'percent',
  logEval: true,
  view2d: false,
};

/** Exact 70 columns that can be plotted (type in cat, multi, bool, num). */
export function getPlottableFields(): Field[] {
  return allFields.filter((f) => PLOTTABLE_TYPES.has(f.type));
}

export function getFieldByKey(key: string | null | undefined): Field | undefined {
  if (!key) return undefined;
  return fieldMap.get(key);
}

export function getChartType(id: string): ChartTypeDef | undefined {
  return chartMap.get(id);
}

export function getGroupedPlottableFields(): { group: string; fields: Field[] }[] {
  const groups = new Map<string, Field[]>();
  for (const field of getPlottableFields()) {
    const list = groups.get(field.group) ?? [];
    list.push(field);
    groups.set(field.group, list);
  }
  return [...groups.entries()].map(([group, fields]) => ({ group, fields }));
}

export function getChartTypesByFamily(): { family: string; charts: ChartTypeDef[] }[] {
  const byFamily = new Map<string, ChartTypeDef[]>();
  for (const fam of CHART_FAMILIES) byFamily.set(fam, []);
  for (const chart of chartTypes) {
    const list = byFamily.get(chart.family) ?? [];
    list.push(chart);
    byFamily.set(chart.family, list);
  }
  return [...byFamily.entries()]
    .filter(([, charts]) => charts.length > 0)
    .map(([family, charts]) => ({ family, charts }));
}

export function getFieldDisplayLabel(field: Field | null | undefined, mode: Mode = 'concise'): string {
  if (!field) return '';
  return mode === 'verbose' ? field.label : field.simple;
}

export function isCategoryLike(field: Field | null | undefined): boolean {
  if (!field) return false;
  return field.type === 'cat' || field.type === 'bool' || field.type === 'multi';
}

export function isSingleCategory(field: Field | null | undefined): boolean {
  if (!field) return false;
  return field.type === 'cat' || field.type === 'bool';
}

export function isNumeric(field: Field | null | undefined): boolean {
  if (!field) return false;
  return field.type === 'num';
}

export function isBool(field: Field | null | undefined): boolean {
  if (!field) return false;
  return field.type === 'bool';
}

export function getFilterOptions(allStudies: Study[]): {
  tasks: string[];
  years: string[];
  designs: string[];
} {
  const tasks = [...new Set(allStudies.map((s) => s.task).filter(Boolean))].sort();
  const years = [...new Set(allStudies.map((s) => String(s.year)).filter(Boolean))].sort();
  const designs = [...new Set(allStudies.map((s) => s.design).filter(Boolean))].sort();
  return { tasks, years, designs };
}

export function filterStudies(allStudies: Study[], filters: BuilderFilters): Study[] {
  const only = filters.ids?.length ? new Set(filters.ids) : null;
  return allStudies.filter((s) => {
    if (only && !only.has(s.id)) return false;
    if (filters.task && s.task !== filters.task) return false;
    if (filters.year && String(s.year) !== filters.year) return false;
    if (filters.design && s.design !== filters.design) return false;
    return true;
  });
}

function paletteFor(isDark: boolean): string[] {
  return isDark ? DARK_PALETTE : LIGHT_PALETTE;
}

function themeColors(isDark: boolean) {
  return {
    text: isDark ? '#EDF3FA' : '#0E1A2B',
    muted: isDark ? '#9FB2C9' : '#3D5068',
    grid: isDark ? '#22344D' : '#CFD9E4',
    paper: isDark ? '#121E30' : '#FFFFFF',
    plot: isDark ? '#121E30' : '#FFFFFF',
    well: isDark ? '#080E18' : '#E9EFF5',
    canDo: isDark ? '#5CA0FF' : '#1858B8',
    tested: isDark ? '#35C9B0' : '#0B7A68',
    safe: isDark ? '#F29B58' : '#B45714',
    land: isDark ? '#1B2B42' : '#E6EDF5',
    border: isDark ? '#375175' : '#B9C7D8',
  };
}

function showVal(v: unknown): string {
  return formatCellValue(v);
}

function isMissingRaw(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'string') return v.trim() === '';
  if (typeof v === 'number') return Number.isNaN(v);
  return false;
}

function getStringValues(study: Study, key: string | null): string[] {
  if (!key) return ['All'];
  const raw = study[key];
  if (Array.isArray(raw)) {
    return raw.length > 0 ? raw.map(showVal) : ['Not stated'];
  }
  return [showVal(raw)];
}

function getNumericValue(study: Study, key: string | null): number | null {
  if (!key) return null;
  const raw = study[key];
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function uniqueSorted(arr: number[]): number[] {
  return [...new Set(arr)].sort((a, b) => a - b);
}

function meanOf(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function roundVal(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function sortCategories(cats: string[], fieldKey: string | null, counts?: Map<string, number>): string[] {
  if (fieldKey === 'year') {
    return [...cats].sort((a, b) => Number(a) - Number(b));
  }
  if (fieldKey === 'autonomy') {
    const order = ['Only advises', 'Acts after approval', 'Bounded action', 'Full autonomy'];
    return [...cats].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
  }
  if (fieldKey === 'evidence') {
    const order = [
      'No real-world data',
      'Real-world data, retrospective',
      'Prospective data',
      'Pilot test',
    ];
    return [...cats].sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
  }
  if (counts) {
    return [...cats].sort((a, b) => {
      if (a === 'Not stated') return 1;
      if (b === 'Not stated') return -1;
      const diff = (counts.get(b) ?? 0) - (counts.get(a) ?? 0);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }
  return [...cats].sort((a, b) => {
    if (a === 'Not stated') return 1;
    if (b === 'Not stated') return -1;
    return a.localeCompare(b);
  });
}

function colorForGroup(group: string, index: number, isDark: boolean): string {
  const pal = paletteFor(isDark);
  const c = themeColors(isDark);
  const lower = group.toLowerCase();
  if (group === 'Not reported') return isDark ? '#586E87' : '#94A3B8';
  if (group === 'Not stated') return isDark ? '#C3A36B' : '#D9B36C';
  if (lower === 'reported' || lower === 'pilot test') return c.tested;
  if (lower === 'can do') return c.canDo;
  if (lower === 'tested') return c.tested;
  if (lower === 'safe') return c.safe;
  return pal[index % pal.length];
}

function truncateLabel(text: string, max = 32): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Break a long label into lines, so that nothing is cut off */
function wrapLabel(text: string, max = 16): string {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.join('<br>');
}

/** Scores are whole numbers, so many studies share one point. A small fixed shift makes them all visible */
const nudge = (id: number, axis: number, width: number) =>
  ((((id * [73, 151, 283, 59, 197, 109, 241, 31][axis % 8]) % 97) / 96) - 0.5) * width;
const NUDGE_NOTE = 'Points are shifted a little, so that studies with the same scores stay visible.';

/** Columns that hold only small whole numbers, such as scores */
function wholeNumberKeys(rows: Study[], keys: string[]): Set<string> {
  return new Set(
    keys.filter((k) => rows.every((s) => { const v = getNumericValue(s, k); return v === null || (Number.isInteger(v) && Math.abs(v) <= 20); }))
  );
}

function chartNote(text: string, color: string) {
  return {
    text,
    showarrow: false,
    xref: 'paper',
    yref: 'paper',
    x: 0,
    y: 0,
    yshift: -8,
    xanchor: 'left',
    yanchor: 'top',
    font: { size: 11.5, color },
  };
}

/** One look for all 3D graphs. The camera stands far enough back to keep the axis titles in the picture */
function scene3d(axes: Record<'xaxis' | 'yaxis' | 'zaxis', Record<string, any>>, colors: Record<string, string>) {
  const style = (axis: Record<string, any>) => ({
    ...axis,
    title: { text: axis.title, font: { color: colors.text, size: 13 } },
    tickfont: { color: colors.muted, size: 11 },
    gridcolor: colors.grid,
    zeroline: false,
    showspikes: false,
  });
  return {
    xaxis: style(axes.xaxis),
    yaxis: style(axes.yaxis),
    zaxis: style(axes.zaxis),
    bgcolor: colors.plot,
    aspectmode: 'cube',
    camera: { eye: { x: 1.42, y: 1.42, z: 0.86 }, center: { x: 0, y: 0, z: -0.16 } },
  };
}

function defaultMultiColsFor(chartId: string): string[] {
  switch (chartId) {
    case 'funnel':
      return ['realData', 'expertReview', 'prospective', 'pilot'];
    case 'parcats':
      return ['task', 'design', 'autonomy', 'evidence'];
    case 'sankey':
      return ['task', 'autonomy', 'evidence'];
    case 'upset':
      return ['planning', 'memory', 'reflection', 'tools', 'externalCalls'];
    case 'radar':
      return ['planning', 'memory', 'reflection', 'tools', 'realData', 'expertReview', 'pathToHuman'];
    case 'splom':
      return ['capabilityScore', 'assuranceScore', 'nineParts', 'blueprintParts'];
    case 'parcoords':
      return ['capabilityScore', 'assuranceScore', 'nineParts', 'blueprintParts', 'rulesCount'];
    default:
      return [];
  }
}

/** Suggest clean, working columns for any of the 42 chart types. */
export function suggestDefaultColumns(chartId: string): Partial<BuilderState> {
  switch (chartId) {
    case 'bar':
      return { chart: 'bar', x: 'task', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'barh':
      return { chart: 'barh', x: 'domain', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'grouped':
      return { chart: 'grouped', x: 'autonomy', y: null, z: 'pathToHuman', color: 'pathToHuman', multiCols: [], norm: 'count', view2d: false };
    case 'stacked':
      return { chart: 'stacked', x: 'year', y: null, z: 'design', color: 'design', multiCols: [], norm: 'count', view2d: false };
    case 'stacked100':
      return { chart: 'stacked100', x: 'task', y: null, z: 'evidence', color: 'evidence', multiCols: [], norm: 'percent', view2d: false };
    case 'lollipop':
      return { chart: 'lollipop', x: 'task', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'dot':
      return { chart: 'dot', x: 'task', y: 'assuranceScore', z: 'design', color: 'design', multiCols: [], norm: 'count', view2d: false };
    case 'polarbar':
      return { chart: 'polarbar', x: 'task', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'waffle':
      return { chart: 'waffle', x: 'evidence', y: null, z: null, color: 'evidence', multiCols: [], norm: 'count', view2d: false };
    case 'line':
      return { chart: 'line', x: 'year', y: null, z: 'design', color: 'design', multiCols: [], norm: 'count', view2d: false };
    case 'area':
      return { chart: 'area', x: 'year', y: null, z: 'evidence', color: 'evidence', multiCols: [], norm: 'count', view2d: false };
    case 'slope':
      return { chart: 'slope', x: 'year', y: null, z: 'task', color: 'task', multiCols: [], norm: 'count', view2d: false };
    case 'pie':
      return { chart: 'pie', x: 'design', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'donut':
      return { chart: 'donut', x: 'evidence', y: null, z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'treemap':
      return { chart: 'treemap', x: 'task', y: null, z: 'evidence', color: 'evidence', multiCols: [], norm: 'count', view2d: false };
    case 'sunburst':
      return { chart: 'sunburst', x: 'design', y: null, z: 'evidence', color: 'evidence', multiCols: [], norm: 'count', view2d: false };
    case 'icicle':
      return { chart: 'icicle', x: 'use', y: null, z: 'evidence', color: 'evidence', multiCols: [], norm: 'count', view2d: false };
    case 'funnel':
      return { chart: 'funnel', x: null, y: null, z: null, color: null, multiCols: defaultMultiColsFor('funnel'), norm: 'count', view2d: false };
    case 'heatmap':
      return { chart: 'heatmap', x: 'task', y: 'evidence', z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'bubblematrix':
      return { chart: 'bubblematrix', x: 'task', y: 'autonomy', z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'parcats':
      return { chart: 'parcats', x: null, y: null, z: null, color: 'evidence', multiCols: defaultMultiColsFor('parcats'), norm: 'count', view2d: false };
    case 'sankey':
      return { chart: 'sankey', x: null, y: null, z: null, color: null, multiCols: defaultMultiColsFor('sankey'), norm: 'count', view2d: false };
    case 'upset':
      return { chart: 'upset', x: null, y: null, z: null, color: null, multiCols: defaultMultiColsFor('upset'), norm: 'count', view2d: false };
    case 'radar':
      return { chart: 'radar', x: null, y: null, z: 'design', color: 'design', multiCols: defaultMultiColsFor('radar'), norm: 'percent', view2d: false };
    case 'histogram':
      return { chart: 'histogram', x: 'blueprintParts', y: null, z: 'design', color: 'design', multiCols: [], norm: 'count', view2d: false };
    case 'box':
      return { chart: 'box', x: 'task', y: 'blueprintParts', z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'violin':
      return { chart: 'violin', x: 'design', y: 'capabilityScore', z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'strip':
      return { chart: 'strip', x: 'evalUnit', y: 'evalSize', z: 'design', color: 'design', multiCols: [], logEval: true, view2d: false };
    case 'ridge':
      return { chart: 'ridge', x: 'capabilityScore', y: 'design', z: null, color: null, multiCols: [], norm: 'count', view2d: false };
    case 'ecdf':
      return { chart: 'ecdf', x: 'blueprintParts', y: null, z: 'design', color: 'design', multiCols: [], norm: 'percent', view2d: false };
    case 'scatter':
      return { chart: 'scatter', x: 'capabilityScore', y: 'assuranceScore', z: 'task', color: 'task', multiCols: [], view2d: false };
    case 'bubble':
      return { chart: 'bubble', x: 'capabilityScore', y: 'assuranceScore', z: 'blueprintParts', color: 'task', multiCols: [], view2d: false };
    case 'hist2d':
      return { chart: 'hist2d', x: 'capabilityScore', y: 'assuranceScore', z: null, color: null, multiCols: [], view2d: false };
    case 'contour':
      return { chart: 'contour', x: 'capabilityScore', y: 'assuranceScore', z: null, color: null, multiCols: [], view2d: false };
    case 'splom':
      return { chart: 'splom', x: null, y: null, z: 'design', color: 'design', multiCols: defaultMultiColsFor('splom'), view2d: false };
    case 'parcoords':
      return { chart: 'parcoords', x: null, y: null, z: 'blueprintParts', color: 'blueprintParts', multiCols: defaultMultiColsFor('parcoords'), view2d: false };
    case 'scatter3d':
      return { chart: 'scatter3d', x: 'capabilityScore', y: 'assuranceScore', z: 'blueprintParts', color: 'task', multiCols: [], view2d: false };
    case 'bubble3d':
      return { chart: 'bubble3d', x: 'capabilityScore', y: 'assuranceScore', z: 'blueprintParts', color: 'nineParts', multiCols: [], view2d: false };
    case 'bar3d':
      return { chart: 'bar3d', x: 'task', y: 'evidence', z: null, color: null, multiCols: [], view2d: false };
    case 'surface':
      return { chart: 'surface', x: 'capabilityScore', y: 'assuranceScore', z: null, color: null, multiCols: [], view2d: false };
    case 'ternary':
      return { chart: 'ternary', x: 'canDoShare', y: 'testedShare', z: 'safeShare', color: 'design', multiCols: [], view2d: false };
    case 'map':
      return { chart: 'map', x: 'countries', y: null, z: null, color: null, multiCols: [], view2d: false };
    default:
      return { chart: 'bar', x: 'task', y: null, z: null, color: null, multiCols: [], view2d: false };
  }
}

/** Validate whether current column selections satisfy a chart type. Always returns a short 1-sentence reason when ok is false. */
export function checkChartFit(
  chartOrId: ChartTypeDef | string,
  xField: Field | null,
  yField: Field | null,
  zField: Field | null,
  multiCols: string[] = []
): ChartFitResult {
  const chart = typeof chartOrId === 'string' ? getChartType(chartOrId) : chartOrId;
  if (!chart) {
    return { ok: false, reason: 'Choose a known chart type.' };
  }

  const validMulti = multiCols.map((k) => getFieldByKey(k)).filter((f): f is Field => Boolean(f));
  const boolCount = validMulti.filter((f) => f.type === 'bool').length;
  const catCount = validMulti.filter((f) => f.type === 'cat' || f.type === 'bool').length;
  const numCount = validMulti.filter((f) => f.type === 'num').length;

  switch (chart.id) {
    case 'bar':
    case 'barh':
    case 'lollipop':
    case 'polarbar':
    case 'pie':
    case 'donut':
    case 'waffle':
      if (!xField || !isCategoryLike(xField)) {
        return { ok: false, reason: 'Pick a category, list, or yes or no column for X.' };
      }
      if (yField && !isNumeric(yField) && chart.id !== 'pie' && chart.id !== 'donut' && chart.id !== 'waffle') {
        return { ok: false, reason: 'Y must be a number column or left blank for counts.' };
      }
      return { ok: true, reason: '' };

    case 'grouped':
    case 'stacked':
    case 'stacked100':
      if (!xField || !isCategoryLike(xField)) {
        return { ok: false, reason: 'Pick a category, list, or yes or no column for X.' };
      }
      if (!zField || !isCategoryLike(zField)) {
        return { ok: false, reason: 'Pick a grouping column in Color or Z.' };
      }
      return { ok: true, reason: '' };

    case 'dot':
    case 'treemap':
    case 'sunburst':
    case 'icicle':
      if (!xField || !isCategoryLike(xField)) {
        return { ok: false, reason: 'Pick a category, list, or yes or no column for X.' };
      }
      return { ok: true, reason: '' };

    case 'line':
    case 'area':
    case 'slope':
      if (!xField || (xField.key !== 'year' && xField.type !== 'num')) {
        return { ok: false, reason: 'Pick Year on X for a change over time chart.' };
      }
      return { ok: true, reason: '' };

    case 'funnel':
      if (boolCount < 2) {
        return { ok: false, reason: 'Pick at least two yes or no columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'heatmap':
    case 'bubblematrix':
    case 'bar3d':
      if (!xField || !isCategoryLike(xField) || !yField || !isCategoryLike(yField)) {
        return { ok: false, reason: 'Pick category columns for both X and Y.' };
      }
      if (zField && !isNumeric(zField)) {
        return { ok: false, reason: 'Z must be a number column or left blank for counts.' };
      }
      return { ok: true, reason: '' };

    case 'parcats':
      if (catCount < 2 || catCount > 5) {
        return { ok: false, reason: 'Pick two to five category columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'sankey':
      if (catCount < 2 || catCount > 4) {
        return { ok: false, reason: 'Pick two to four category columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'upset':
      if (boolCount < 3 || boolCount > 8) {
        return { ok: false, reason: 'Pick three to eight yes or no columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'radar':
      if (boolCount < 4 || boolCount > 9) {
        return { ok: false, reason: 'Pick four to nine yes or no columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'histogram':
    case 'ecdf':
      if (!xField || !isNumeric(xField)) {
        return { ok: false, reason: 'Pick a number column for X.' };
      }
      return { ok: true, reason: '' };

    case 'box':
    case 'violin':
    case 'strip':
      if (!xField || !isCategoryLike(xField)) {
        return { ok: false, reason: 'Pick a category column for X.' };
      }
      if (!yField || !isNumeric(yField)) {
        return { ok: false, reason: 'Pick a number column for Y.' };
      }
      return { ok: true, reason: '' };

    case 'ridge':
      if (!xField || !isNumeric(xField)) {
        return { ok: false, reason: 'Pick a number column for X.' };
      }
      if (!yField || !isCategoryLike(yField)) {
        return { ok: false, reason: 'Pick a category column for Y.' };
      }
      return { ok: true, reason: '' };

    case 'scatter':
    case 'hist2d':
    case 'contour':
    case 'surface':
      if (!xField || !isNumeric(xField) || !yField || !isNumeric(yField)) {
        return { ok: false, reason: 'Pick number columns for both X and Y.' };
      }
      return { ok: true, reason: '' };

    case 'bubble':
    case 'scatter3d':
    case 'bubble3d':
    case 'ternary':
      if (!xField || !isNumeric(xField) || !yField || !isNumeric(yField) || !zField || !isNumeric(zField)) {
        return { ok: false, reason: 'Pick number columns for X, Y, and Z.' };
      }
      return { ok: true, reason: '' };

    case 'splom':
      if (numCount < 3 || numCount > 5) {
        return { ok: false, reason: 'Pick three to five number columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'parcoords':
      if (numCount < 3 || numCount > 8) {
        return { ok: false, reason: 'Pick three to eight number columns in the list.' };
      }
      return { ok: true, reason: '' };

    case 'map':
      if (!xField || xField.key !== 'countries') {
        return { ok: false, reason: 'Pick Countries on X to draw the world map.' };
      }
      return { ok: true, reason: '' };

    default:
      return { ok: true, reason: '' };
  }
}

/** Check if a study matches a specific string value on a column. */
export function studyMatchesSelection(study: Study, key: string, value: string): boolean {
  const vals = getStringValues(study, key);
  return vals.includes(value);
}

/** Compute 3D mesh prism vertices and faces for bar3d (mesh3d). */
function addBarPrism(
  verts: { x: number[]; y: number[]; z: number[] },
  faces: { i: number[]; j: number[]; k: number[] },
  cx: number,
  cy: number,
  height: number,
  halfW: number
) {
  if (height <= 0) return;
  const base = verts.x.length;
  const xs = [cx - halfW, cx + halfW, cx + halfW, cx - halfW, cx - halfW, cx + halfW, cx + halfW, cx - halfW];
  const ys = [cy - halfW, cy - halfW, cy + halfW, cy + halfW, cy - halfW, cy - halfW, cy + halfW, cy + halfW];
  const zs = [0, 0, 0, 0, height, height, height, height];
  verts.x.push(...xs);
  verts.y.push(...ys);
  verts.z.push(...zs);

  const tris: [number, number, number][] = [
    [0, 1, 2], [0, 2, 3], // bottom
    [4, 5, 6], [4, 6, 7], // top
    [0, 1, 5], [0, 5, 4], // front
    [1, 2, 6], [1, 6, 5], // right
    [2, 3, 7], [2, 7, 6], // back
    [3, 0, 4], [3, 4, 7], // left
  ];
  for (const [a, b, c] of tris) {
    faces.i.push(base + a);
    faces.j.push(base + b);
    faces.k.push(base + c);
  }
}

function baseLayout(title: string, isDark: boolean): PlotlyLayout {
  const c = themeColors(isDark);
  return {
    autosize: true,
    margin: { t: 48, r: 24, b: 64, l: 64 },
    paper_bgcolor: c.paper,
    plot_bgcolor: c.plot,
    font: {
      family: "'Public Sans Variable', 'Public Sans', system-ui, sans-serif",
      color: c.text,
      size: 12,
    },
    title: {
      text: title,
      font: {
        family: "'Bricolage Grotesque Variable', 'Bricolage Grotesque', system-ui, sans-serif",
        size: 16,
        color: c.text,
      },
      x: 0.01,
      xanchor: 'left',
    },
    legend: {
      orientation: 'h',
      y: -0.22,
      x: 0,
      font: { color: c.text, size: 11 },
    },
    hoverlabel: hoverLabelStyle(isDark),
  };
}

function buildTitleAndSubtitle(
  chart: ChartTypeDef,
  xField: Field | null,
  yField: Field | null,
  zField: Field | null,
  effectiveColor: string | null,
  mode: Mode
): { title: string; subtitle: string } {
  const xl = getFieldDisplayLabel(xField, mode);
  const yl = getFieldDisplayLabel(yField, mode);
  const zl = getFieldDisplayLabel(zField, mode);
  const cl = getFieldDisplayLabel(getFieldByKey(effectiveColor), mode);

  let title = chart.name;
  if (xl && yl && zl && ['scatter3d', 'bubble3d'].includes(chart.id)) title = `${xl}, ${yl}, and ${zl}`;
  else if (xl && yl) title = `${xl} and ${yl}`;
  else if (chart.id === 'splom' || chart.id === 'parcoords') title = cl ? `${chart.name}, color shows ${cl}` : chart.name;
  else if (xl && cl && cl !== xl) title = `${xl} by ${cl}`;
  else if (xl) title = `${xl} (${chart.name})`;
  else if (zl) title = `${chart.name} by ${zl}`;

  const parts: string[] = [chart.name];
  if (yl) parts.push(`Y: ${yl}`);
  if (cl && !yl) parts.push(`Color: ${cl}`);
  return { title, subtitle: parts.join(' | ') };
}

/** On a phone, the notes and titles of the 3D and many-column graphs break into lines and the 3D camera steps back */
export function fitNarrow(spec: { traces: PlotlyTrace[]; layout: PlotlyLayout }, width: number) {
  const type = String(spec.traces[0]?.type);
  if (width >= 640 || !['splom', 'parcoords', 'scatter3d', 'mesh3d', 'surface'].includes(type)) return spec;
  const layout = structuredClone(spec.layout) as Record<string, any>;
  const traces = structuredClone(spec.traces) as Record<string, any>[];
  const is3d = Boolean(layout.scene);

  layout.title.text = wrapLabel(layout.title.text, 40);
  layout.margin = { ...layout.margin, t: 72, b: type === 'scatter3d' && layout.showlegend ? 250 : 130 };
  for (const note of layout.annotations ?? []) {
    note.text = wrapLabel(note.text, 46);
    note.align = 'left';
    note.yshift = is3d ? -(layout.margin.b - 62) : note.yshift;
  }
  if (is3d) {
    layout.height = layout.margin.b + 470;
    layout.scene.camera.eye = { x: 2, y: 2, z: 1.25 };
    for (const axis of ['xaxis', 'yaxis', 'zaxis']) {
      layout.scene[axis].tickfont.size = 9;
      layout.scene[axis].title.font.size = 11;
    }
    for (const trace of traces) {
      const bar = trace.colorbar ?? trace.marker?.colorbar;
      if (bar) Object.assign(bar, { orientation: 'h', x: 0.5, xanchor: 'center', y: 0, yanchor: 'top', len: 0.9, thickness: 10 });
    }
  }
  if (type === 'splom') {
    layout.margin.l = 64;
    layout.annotations.forEach((note: any) => (note.yshift = -84));
    for (const trace of traces) for (const d of trace.dimensions) d.label = wrapLabel(d.label.replaceAll('<br>', ' '), 12);
  }
  if (type === 'parcoords') {
    layout.height = 660;
    layout.margin = { ...layout.margin, t: 170, r: 78, b: 170, l: 34 };
    Object.assign(layout.title, { y: 0.97, yanchor: 'top' });
    traces[0].labelangle = -35;
    traces[0].labelfont.size = 11;
    Object.assign(traces[0].line.colorbar, { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.06, yanchor: 'top', len: 1, thickness: 10, tickangle: 0 });
    traces[0].line.colorbar.title.side = 'top';
    if (traces[0].line.colorbar.ticktext) traces[0].line.colorbar.ticktext = traces[0].line.colorbar.ticktext.map((t: string) => wrapLabel(t.replaceAll('-', ' '), 8));
    layout.annotations.forEach((note: any) => (note.yshift = -118));
  }
  return { traces: traces as PlotlyTrace[], layout: layout as PlotlyLayout };
}

/** Build a complete Plotly or custom SVG chart specification for all 42 chart types. */
export function buildChartSpec(
  allStudies: Study[],
  state: BuilderState,
  isDark = false,
  mode: Mode = 'concise'
): BuiltChartSpec {
  const result = buildChartSpecInner(allStudies, state, isDark, mode);
  if (result.engine === 'plotly' && result.traces) {
    return {
      ...result,
      traces: withReadableHoverLabels(result.traces, isDark),
    };
  }
  return result;
}

function buildChartSpecInner(
  allStudies: Study[],
  state: BuilderState,
  isDark = false,
  mode: Mode = 'concise'
): BuiltChartSpec {
  const chart = getChartType(state.chart) ?? getChartType('bar')!;
  const filtered = filterStudies(allStudies, state.filters);
  const colors = themeColors(isDark);
  const palette = paletteFor(isDark);

  const fallback = suggestDefaultColumns(chart.id);
  const effectiveXKey = MULTI_COLUMN_CHARTS.has(chart.id) ? null : (state.x ?? fallback.x ?? null);
  const effectiveYKey = state.y ?? null;
  const effectiveZKey = state.z ?? null;

  const xField = getFieldByKey(effectiveXKey) ?? null;
  const yField = getFieldByKey(effectiveYKey) ?? null;
  const zField = getFieldByKey(effectiveZKey) ?? null;

  // Determine effective color/grouping field, enforcing the evalSize / evalUnit rule
  let effectiveColor = state.color ?? (['grouped', 'stacked', 'stacked100', 'dot', 'line', 'area', 'slope', 'treemap', 'sunburst', 'icicle', 'histogram', 'ecdf', 'strip', 'scatter', 'radar', 'splom'].includes(chart.id) ? state.z : null);

  const multiCols = (state.multiCols.length > 0 ? state.multiCols : (fallback.multiCols ?? []))
    .filter((k) => Boolean(getFieldByKey(k)));

  const plottedKeys = [
    effectiveXKey,
    effectiveYKey,
    effectiveZKey,
    effectiveColor,
    ...(MULTI_COLUMN_CHARTS.has(chart.id) ? multiCols : []),
  ].filter((k): k is string => Boolean(k));

  const usesEvalSize = plottedKeys.includes('evalSize');
  const hasEvalUnit =
    effectiveXKey === 'evalUnit' ||
    effectiveYKey === 'evalUnit' ||
    effectiveZKey === 'evalUnit' ||
    effectiveColor === 'evalUnit' ||
    (MULTI_COLUMN_CHARTS.has(chart.id) && multiCols.includes('evalUnit'));

  let evalUnitAutoColor = false;
  if (usesEvalSize && !hasEvalUnit) {
    effectiveColor = 'evalUnit';
    evalUnitAutoColor = true;
  }

  const colorField = getFieldByKey(effectiveColor) ?? null;
  const multiNote = plottedKeys.some((k) => getFieldByKey(k)?.type === 'multi') || chart.id === 'map';

  // Unique included & missing counts based on plotted required columns
  const checkKeys = MULTI_COLUMN_CHARTS.has(chart.id)
    ? multiCols
    : [effectiveXKey, effectiveYKey, ...(THREE_D_CHARTS.has(chart.id) && effectiveZKey ? [effectiveZKey] : [])].filter(
        (k): k is string => Boolean(k)
      );

  const missingIds = new Set<number>();
  const includedIdsSet = new Set<number>();
  for (const s of filtered) {
    const anyMissing = checkKeys.some((k) => isMissingRaw(s[k]));
    if (anyMissing) missingIds.add(s.id);
    else includedIdsSet.add(s.id);
  }
  const includedIds = uniqueSorted([...includedIdsSet]);
  const missingCount = missingIds.size;

  const { title, subtitle } = buildTitleAndSubtitle(chart, xField, yField, zField, effectiveColor, mode);
  const commonMeta = {
    includedIds,
    missingCount,
    multiNote,
    evalUnitAutoColor,
    effectiveColor,
    isMap: chart.id === 'map',
    is3d: THREE_D_CHARTS.has(chart.id),
    usesEvalSize,
    supportsNorm: COUNT_PERCENT_CHARTS.has(chart.id),
    usesMultiCols: MULTI_COLUMN_CHARTS.has(chart.id),
    title,
    subtitle,
  };

  const xLabel = getFieldDisplayLabel(xField, mode) || 'Value';
  const yLabel = getFieldDisplayLabel(yField, mode) || 'Studies';
  const zLabel = getFieldDisplayLabel(zField, mode) || 'Group';
  const cLabel = getFieldDisplayLabel(colorField, mode) || 'Group';

  const useLogY = state.logEval && effectiveYKey === 'evalSize';
  const useLogX = state.logEval && effectiveXKey === 'evalSize';
  const useLogZ = state.logEval && effectiveZKey === 'evalSize';

  const makeAxisTitle = (label: string, isLog: boolean) => (isLog ? `${label} (log scale)` : label);

  // ---------- 1. Custom SVG: WAFFLE ----------
  if (chart.id === 'waffle') {
    const groupKey = effectiveXKey ?? effectiveColor ?? 'evidence';
    const counts = new Map<string, number>();
    const groupIds = new Map<string, number[]>();
    const rows: { study: Study; group: string }[] = [];

    for (const s of filtered) {
      const vals = getStringValues(s, groupKey);
      // For waffle, show each study once (first value if multi, and set multiNote)
      const g = vals[0];
      counts.set(g, (counts.get(g) ?? 0) + 1);
      const list = groupIds.get(g) ?? [];
      list.push(s.id);
      groupIds.set(g, list);
      rows.push({ study: s, group: g });
    }

    const orderedGroups = sortCategories([...counts.keys()], groupKey, counts);
    const colorMap = new Map<string, string>();
    orderedGroups.forEach((g, idx) => colorMap.set(g, colorForGroup(g, idx, isDark)));

    rows.sort((a, b) => orderedGroups.indexOf(a.group) - orderedGroups.indexOf(b.group) || a.study.id - b.study.id);

    const squares: WaffleSquare[] = rows.map((r) => ({
      studyId: r.study.id,
      cite: r.study.cite,
      group: r.group,
      color: colorMap.get(r.group) ?? palette[0],
      valueLabel: showVal(r.study[groupKey]),
    }));

    const groups: WaffleGroup[] = orderedGroups.map((g) => ({
      label: g,
      color: colorMap.get(g) ?? palette[0],
      count: counts.get(g) ?? 0,
      ids: groupIds.get(g) ?? [],
    }));

    const csvRows = groups.map((g) => ({
      [xLabel]: g.label,
      studies: g.count,
      percent: filtered.length ? roundVal((100 * g.count) / filtered.length, 1) : 0,
      study_ids: g.ids.join(' '),
    }));

    return {
      engine: 'waffle',
      waffle: { title, squares, groups, multiNote: getFieldByKey(groupKey)?.type === 'multi' },
      csvRows,
      ...commonMeta,
      includedIds: uniqueSorted(filtered.map((s) => s.id)),
      missingCount: filtered.filter((s) => isMissingRaw(s[groupKey])).length,
    };
  }

  // ---------- 2. Custom SVG: UPSET ----------
  if (chart.id === 'upset') {
    const activeSetKeys = multiCols.filter((k) => getFieldByKey(k)?.type === 'bool').slice(0, 8);
    const usedKeys = activeSetKeys.length >= 3 ? activeSetKeys : defaultMultiColsFor('upset');

    const sets: UpsetSetRow[] = usedKeys.map((k) => {
      const ids = filtered.filter((s) => s[k] === true).map((s) => s.id);
      return {
        key: k,
        label: getFieldDisplayLabel(getFieldByKey(k), mode) || k,
        count: ids.length,
        ids,
      };
    });

    const comboMap = new Map<string, { activeKeys: string[]; ids: number[] }>();
    for (const s of filtered) {
      const active = usedKeys.filter((k) => s[k] === true);
      const comboKey = active.length > 0 ? active.join('|') : '__none__';
      const entry = comboMap.get(comboKey) ?? { activeKeys: active, ids: [] };
      entry.ids.push(s.id);
      comboMap.set(comboKey, entry);
    }

    const combos: UpsetCombo[] = [...comboMap.entries()]
      .map(([key, entry]) => ({
        key,
        activeKeys: entry.activeKeys,
        label:
          entry.activeKeys.length > 0
            ? entry.activeKeys.map((k) => getFieldDisplayLabel(getFieldByKey(k), mode) || k).join(' + ')
            : 'None reported',
        count: entry.ids.length,
        ids: entry.ids,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 20);

    const csvRows = combos.map((c) => ({
      combination: c.label,
      studies: c.count,
      study_ids: c.ids.join(' '),
    }));

    return {
      engine: 'upset',
      upset: { title, sets, combos, totalStudies: filtered.length },
      csvRows,
      ...commonMeta,
      includedIds: uniqueSorted(filtered.map((s) => s.id)),
      missingCount: 0,
    };
  }

  // ---------- 3. Places: WORLD MAP ----------
  if (chart.id === 'map') {
    const mapBuckets = new Map<string, Set<number>>();
    for (const s of filtered) {
      for (const country of s.countries ?? []) {
        if (!country) continue;
        const set = mapBuckets.get(country) ?? new Set<number>();
        set.add(s.id);
        mapBuckets.set(country, set);
      }
    }

    const countriesList: CountrySummary[] = [...mapBuckets.entries()]
      .map(([country, idsSet]) => {
        const iso3 = countryIso3[country] ?? '';
        return {
          country,
          iso3,
          count: idsSet.size,
          ids: uniqueSorted([...idsSet]),
          noPolygon: country === 'Singapore' || country === 'Hong Kong',
        };
      })
      .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));

    const choroplethItems = countriesList.filter((c) => !c.noPolygon && c.iso3);
    const smallItems = countriesList.filter((c) => c.noPolygon && SMALL_PLACE_COORDS[c.country]);

    const traces: PlotlyTrace[] = [
      {
        type: 'choropleth',
        locationmode: 'ISO-3',
        locations: choroplethItems.map((c) => c.iso3),
        z: choroplethItems.map((c) => c.count),
        text: choroplethItems.map((c) => c.country),
        hoverinfo: 'text+z',
        customdata: choroplethItems.map((c) => c.ids),
        colorscale: isDark
          ? [
              [0, '#1B2B42'],
              [0.35, '#265E9F'],
              [1, '#5CA0FF'],
            ]
          : [
              [0, '#DCE8F7'],
              [0.4, '#4C84D3'],
              [1, '#123F87'],
            ],
        colorbar: {
          title: { text: 'Studies', font: { color: colors.text } },
          tickfont: { color: colors.muted },
          thickness: 12,
        },
        marker: { line: { color: colors.paper, width: 0.7 } },
        hovertemplate: '<b>%{text}</b><br>%{z} studies<extra></extra>',
      },
    ];

    if (smallItems.length > 0) {
      traces.push({
        type: 'scattergeo',
        mode: 'markers',
        lat: smallItems.map((c) => SMALL_PLACE_COORDS[c.country].lat),
        lon: smallItems.map((c) => SMALL_PLACE_COORDS[c.country].lon),
        text: smallItems.map((c) => `${c.country}: ${c.count} studies`),
        hoverinfo: 'text',
        customdata: smallItems.map((c) => c.ids),
        marker: {
          size: smallItems.map((c) => Math.max(9, Math.min(20, 7 + Math.sqrt(c.count) * 2.5))),
          color: isDark ? '#F29B58' : '#D96B1F',
          line: { color: '#FFFFFF', width: 1.5 },
        },
        name: 'Small regions',
        hovertemplate: '<b>%{text}</b><extra></extra>',
      });
    }

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 16, b: 16, l: 16 },
      geo: {
        projection: { type: 'natural earth' },
        showframe: false,
        showcoastlines: true,
        coastlinecolor: colors.border,
        showland: true,
        landcolor: colors.land,
        showcountries: true,
        countrycolor: colors.border,
        bgcolor: colors.paper,
      },
      showlegend: false,
    };

    const csvRows = countriesList.map((c) => ({
      country: c.country,
      iso3: c.iso3,
      studies: c.count,
      study_ids: c.ids.join(' '),
    }));

    return {
      engine: 'plotly',
      traces,
      layout,
      countries: countriesList,
      csvRows,
      ...commonMeta,
      multiNote: true,
    };
  }

  // ---------- 4. Compare / Change over time / Parts helpers ----------
  const xKey = effectiveXKey ?? 'task';

  // Helper to aggregate rows by x and optional group
  const aggregate = (targetStudies: Study[], xCol: string, yCol: string | null, gCol: string | null) => {
    const cells = new Map<string, { x: string; g: string; ids: Set<number>; nums: number[] }>();
    const xCounts = new Map<string, number>();
    for (const s of targetStudies) {
      const xs = getStringValues(s, xCol);
      const gs = gCol ? getStringValues(s, gCol) : ['Studies'];
      const numVal = yCol && isNumeric(getFieldByKey(yCol)) ? getNumericValue(s, yCol) : null;
      for (const a of xs) {
        xCounts.set(a, (xCounts.get(a) ?? 0) + 1);
        for (const b of gs) {
          const k = JSON.stringify([a, b]);
          const cell = cells.get(k) ?? { x: a, g: b, ids: new Set<number>(), nums: [] };
          cell.ids.add(s.id);
          if (numVal !== null) cell.nums.push(numVal);
          cells.set(k, cell);
        }
      }
    }
    const xOrder = sortCategories([...xCounts.keys()], xCol, xCounts);
    const gCounts = new Map<string, number>();
    for (const c of cells.values()) gCounts.set(c.g, (gCounts.get(c.g) ?? 0) + c.ids.size);
    const gOrder = sortCategories([...gCounts.keys()], gCol, gCounts);
    return { cells, xOrder, gOrder };
  };

  // BAR, BARH, GROUPED, STACKED, STACKED100
  if (['bar', 'barh', 'grouped', 'stacked', 'stacked100'].includes(chart.id)) {
    const hasNumericY = Boolean(yField && isNumeric(yField));
    const activeGroup = chart.id === 'bar' || chart.id === 'barh' ? effectiveColor : (effectiveColor ?? effectiveZKey ?? 'design');
    const { cells, xOrder, gOrder } = aggregate(filtered, xKey, hasNumericY ? effectiveYKey : null, activeGroup);

    const isHorizontal = chart.id === 'barh';
    const isStacked =
      chart.id === 'stacked' ||
      chart.id === 'stacked100' ||
      (Boolean(activeGroup) && (chart.id === 'bar' || chart.id === 'barh'));
    const isPercent = !hasNumericY && (chart.id === 'stacked100' || state.norm === 'percent');
    const useBarNorm = !hasNumericY && isPercent && Boolean(activeGroup) && isStacked;
    const barmode = chart.id === 'grouped' ? 'group' : isStacked ? 'stack' : 'group';

    const totalsByX = new Map<string, number>();
    for (const x of xOrder) {
      let sum = 0;
      for (const g of gOrder) {
        const c = cells.get(JSON.stringify([x, g]));
        if (c) sum += c.ids.size;
      }
      totalsByX.set(x, sum);
    }

    const traces: PlotlyTrace[] = gOrder.map((g, gi) => {
      const vals = xOrder.map((x) => {
        const c = cells.get(JSON.stringify([x, g]));
        if (!c) return 0;
        if (hasNumericY) {
          const m = meanOf(c.nums);
          return m !== null ? roundVal(m, 2) : 0;
        }
        if (isPercent) {
          if (useBarNorm) {
            return c.ids.size; // Plotly barnorm: 'percent' handles 100% stacked cleanly
          }
          const denom = activeGroup ? (totalsByX.get(x) ?? filtered.length) : filtered.length;
          return denom ? roundVal((100 * c.ids.size) / denom, 1) : 0;
        }
        return c.ids.size;
      });
      const idsList = xOrder.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, g]))?.ids ?? [])]));
      const textLabels = isPercent && activeGroup
        ? xOrder.map((x) => {
            const c = cells.get(JSON.stringify([x, g]));
            const cnt = c?.ids.size ?? 0;
            const tot = totalsByX.get(x) ?? 0;
            return tot ? `${cnt} (${Math.round((100 * cnt) / tot)}%)` : '0';
          })
        : vals.map((v, idx) => (hasNumericY ? `${v}` : isPercent ? `${v}%` : `${idsList[idx].length}`));

      const displayX = isHorizontal ? [...xOrder].reverse().map((v) => truncateLabel(v, 36)) : xOrder.map((v) => truncateLabel(v, 28));
      const displayVals = isHorizontal ? [...vals].reverse() : vals;
      const displayIds = isHorizontal ? [...idsList].reverse() : idsList;
      const displayText = isHorizontal ? [...textLabels].reverse() : textLabels;

      return {
        type: 'bar',
        name: g,
        orientation: isHorizontal ? 'h' : 'v',
        x: isHorizontal ? displayVals : displayX,
        y: isHorizontal ? displayX : displayVals,
        customdata: displayIds,
        text: displayText,
        textposition: 'none',
        marker: { color: colorForGroup(g, gi, isDark) },
        hovertemplate: isHorizontal
          ? `<b>%{y}</b><br>${g}: %{text}<extra></extra>`
          : `<b>%{x}</b><br>${g}: %{text}<extra></extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      barmode,
      ...(useBarNorm ? { barnorm: 'percent' } : {}),
      margin: isHorizontal ? { t: 48, r: 28, b: 64, l: 170 } : { t: 48, r: 24, b: 92, l: 64 },
      xaxis: {
        title: { text: isHorizontal ? (hasNumericY ? `Mean ${yLabel}` : isPercent ? 'Share (%)' : 'Studies') : xLabel, font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        automargin: true,
        ...(isHorizontal && useLogY ? { type: 'log' } : {}),
      },
      yaxis: {
        title: { text: isHorizontal ? xLabel : (hasNumericY ? `Mean ${yLabel}` : isPercent ? 'Share (%)' : 'Studies'), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        automargin: true,
        ...(!isHorizontal && useLogY ? { type: 'log' } : {}),
      },
      showlegend: Boolean(activeGroup) || gOrder.length > 1,
    };

    const csvRows = xOrder.flatMap((x) =>
      gOrder.map((g) => {
        const c = cells.get(JSON.stringify([x, g]));
        const cnt = c?.ids.size ?? 0;
        const tot = totalsByX.get(x) ?? 0;
        return {
          [xLabel]: x,
          ...(activeGroup ? { [cLabel]: g } : {}),
          studies: cnt,
          ...(hasNumericY ? { [`mean_${yLabel}`]: c ? roundVal(meanOf(c.nums) ?? 0, 2) : '' } : {}),
          percent_in_group: tot ? roundVal((100 * cnt) / tot, 1) : 0,
        };
      })
    );

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // LOLLIPOP
  if (chart.id === 'lollipop') {
    const hasNumericY = Boolean(yField && isNumeric(yField));
    const { cells, xOrder } = aggregate(filtered, xKey, hasNumericY ? effectiveYKey : null, null);
    const vals = xOrder.map((x) => {
      const c = cells.get(JSON.stringify([x, 'Studies']));
      if (!c) return 0;
      if (hasNumericY) return roundVal(meanOf(c.nums) ?? 0, 2);
      return state.norm === 'percent' && filtered.length
        ? roundVal((100 * c.ids.size) / filtered.length, 1)
        : c.ids.size;
    });
    const idsList = xOrder.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, 'Studies']))?.ids ?? [])]));
    const revX = [...xOrder].reverse().map((v) => truncateLabel(v, 36));
    const revVals = [...vals].reverse();
    const revIds = [...idsList].reverse();

    const shapes = revX.map((label, i) => ({
      type: 'line',
      x0: 0,
      x1: revVals[i],
      y0: label,
      y1: label,
      line: { color: colors.canDo, width: 2.5 },
    }));

    const traces: PlotlyTrace[] = [
      {
        type: 'scatter',
        mode: 'markers',
        x: revVals,
        y: revX,
        customdata: revIds,
        marker: { size: 12, color: colors.canDo, line: { color: colors.paper, width: 1.5 } },
        hovertemplate: hasNumericY
          ? `<b>%{y}</b><br>Mean ${yLabel}: %{x}<extra></extra>`
          : `<b>%{y}</b><br>%{x} ${state.norm === 'percent' ? '%' : 'studies'}<extra></extra>`,
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      shapes,
      margin: { t: 48, r: 32, b: 64, l: 170 },
      xaxis: {
        title: { text: hasNumericY ? `Mean ${yLabel}` : state.norm === 'percent' ? 'Share (%)' : 'Studies', font: { color: colors.muted } },
        gridcolor: colors.grid,
        tickfont: { color: colors.muted },
        zeroline: true,
        zerolinecolor: colors.border,
      },
      yaxis: { tickfont: { color: colors.muted }, automargin: true },
      showlegend: false,
    };

    const csvRows = xOrder.map((x, i) => ({
      [xLabel]: x,
      value: vals[i],
      studies: idsList[i].length,
    }));

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // DOT PLOT
  if (chart.id === 'dot') {
    const hasNumericY = Boolean(yField && isNumeric(yField));
    const activeGroup = effectiveColor ?? effectiveZKey ?? null;
    const { cells, xOrder, gOrder } = aggregate(filtered, xKey, hasNumericY ? effectiveYKey : null, activeGroup);

    const traces: PlotlyTrace[] = gOrder.map((g, gi) => {
      const xs: string[] = [];
      const ys: number[] = [];
      const cds: number[][] = [];
      for (const x of xOrder) {
        const c = cells.get(JSON.stringify([x, g]));
        if (!c) continue;
        const val = hasNumericY ? meanOf(c.nums) : c.ids.size;
        if (val === null) continue;
        xs.push(truncateLabel(x, 28));
        ys.push(roundVal(val, 2));
        cds.push(uniqueSorted([...c.ids]));
      }
      return {
        type: 'scatter',
        mode: 'markers',
        name: g,
        x: xs,
        y: ys,
        customdata: cds,
        marker: { size: 11, color: colorForGroup(g, gi, isDark), line: { color: colors.paper, width: 1.2 } },
        hovertemplate: `<b>%{x}</b><br>${g}: %{y}<extra></extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 92, l: 64 },
      xaxis: { title: { text: xLabel, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, automargin: true },
      yaxis: {
        title: { text: makeAxisTitle(hasNumericY ? `Mean ${yLabel}` : 'Studies', useLogY), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogY ? { type: 'log' } : {}),
      },
      showlegend: Boolean(activeGroup),
    };

    const csvRows = xOrder.flatMap((x) =>
      gOrder.map((g) => {
        const c = cells.get(JSON.stringify([x, g]));
        return {
          [xLabel]: x,
          ...(activeGroup ? { [cLabel]: g } : {}),
          value: c ? (hasNumericY ? roundVal(meanOf(c.nums) ?? 0, 2) : c.ids.size) : 0,
          studies: c?.ids.size ?? 0,
        };
      })
    );

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // POLAR BAR
  if (chart.id === 'polarbar') {
    const hasNumericY = Boolean(yField && isNumeric(yField));
    const { cells, xOrder } = aggregate(filtered, xKey, hasNumericY ? effectiveYKey : null, null);
    const vals = xOrder.map((x) => {
      const c = cells.get(JSON.stringify([x, 'Studies']));
      if (!c) return 0;
      return hasNumericY ? roundVal(meanOf(c.nums) ?? 0, 2) : c.ids.size;
    });
    const idsList = xOrder.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, 'Studies']))?.ids ?? [])]));

    const traces: PlotlyTrace[] = [
      {
        type: 'barpolar',
        r: vals,
        theta: xOrder.map((v) => truncateLabel(v, 22)),
        customdata: idsList,
        marker: {
          color: xOrder.map((_, i) => palette[i % palette.length]),
          line: { color: colors.paper, width: 1 },
        },
        hovertemplate: '<b>%{theta}</b><br>%{r}<extra></extra>',
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 56, r: 48, b: 48, l: 48 },
      polar: {
        bgcolor: colors.plot,
        radialaxis: { tickfont: { color: colors.muted }, gridcolor: colors.grid, linecolor: colors.border },
        angularaxis: { tickfont: { color: colors.text, size: 11 }, gridcolor: colors.grid, linecolor: colors.border },
      },
      showlegend: false,
    };

    const csvRows = xOrder.map((x, i) => ({ [xLabel]: x, value: vals[i], studies: idsList[i].length }));
    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // LINE, AREA, SLOPE
  if (['line', 'area', 'slope'].includes(chart.id)) {
    const timeKey = effectiveXKey ?? 'year';
    const hasNumericY = Boolean(yField && isNumeric(yField));
    const activeGroup = effectiveColor ?? effectiveZKey ?? null;
    const { cells, xOrder, gOrder } = aggregate(filtered, timeKey, hasNumericY ? effectiveYKey : null, activeGroup);

    const usedX =
      chart.id === 'slope' && xOrder.length > 2 ? [xOrder[0], xOrder[xOrder.length - 1]] : xOrder;

    const traces: PlotlyTrace[] = gOrder.map((g, gi) => {
      const vals = usedX.map((x) => {
        const c = cells.get(JSON.stringify([x, g]));
        if (!c) return 0;
        return hasNumericY ? roundVal(meanOf(c.nums) ?? 0, 2) : c.ids.size;
      });
      const cds = usedX.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, g]))?.ids ?? [])]));
      const trace: PlotlyTrace = {
        type: 'scatter',
        mode: chart.id === 'slope' ? 'lines+markers+text' : 'lines+markers',
        name: g,
        x: usedX,
        y: vals,
        customdata: cds,
        line: { color: colorForGroup(g, gi, isDark), width: 2.5 },
        marker: { size: chart.id === 'slope' ? 9 : 7, color: colorForGroup(g, gi, isDark) },
        hovertemplate: `<b>${g}</b><br>%{x}: %{y}<extra></extra>`,
      };
      if (chart.id === 'area') {
        trace.stackgroup = activeGroup ? 'one' : undefined;
        trace.fill = activeGroup ? 'tonexty' : 'tozeroy';
      }
      if (chart.id === 'slope') {
        trace.text = vals.map((v, i) => (i === usedX.length - 1 ? `${v}` : `${v}`));
        trace.textposition = usedX.map((_, i) => (i === 0 ? 'middle left' : 'middle right'));
      }
      return trace;
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      xaxis: {
        title: { text: getFieldDisplayLabel(getFieldByKey(timeKey), mode) || 'Year', font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        type: timeKey === 'year' ? 'category' : undefined,
      },
      yaxis: {
        title: { text: makeAxisTitle(hasNumericY ? `Mean ${yLabel}` : 'Studies', useLogY), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogY ? { type: 'log' } : {}),
      },
      showlegend: Boolean(activeGroup),
    };

    const csvRows = usedX.flatMap((x) =>
      gOrder.map((g) => {
        const c = cells.get(JSON.stringify([x, g]));
        return {
          [timeKey]: x,
          ...(activeGroup ? { [cLabel]: g } : {}),
          value: c ? (hasNumericY ? roundVal(meanOf(c.nums) ?? 0, 2) : c.ids.size) : 0,
        };
      })
    );

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // PIE & DONUT
  if (chart.id === 'pie' || chart.id === 'donut') {
    const { cells, xOrder } = aggregate(filtered, xKey, null, null);
    const vals = xOrder.map((x) => cells.get(JSON.stringify([x, 'Studies']))?.ids.size ?? 0);
    const cds = xOrder.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, 'Studies']))?.ids ?? [])]));

    const traces: PlotlyTrace[] = [
      {
        type: 'pie',
        labels: xOrder,
        values: vals,
        customdata: cds,
        hole: chart.id === 'donut' ? 0.55 : 0,
        marker: {
          colors: xOrder.map((lbl, i) => colorForGroup(lbl, i, isDark)),
          line: { color: colors.paper, width: 1.5 },
        },
        textinfo: 'percent+label',
        textposition: 'inside',
        insidetextorientation: 'radial',
        hovertemplate: '<b>%{label}</b><br>%{value} studies (%{percent})<extra></extra>',
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 36, l: 24 },
      showlegend: true,
      legend: { orientation: 'h', y: -0.06, font: { color: colors.text, size: 11 } },
    };

    const csvRows = xOrder.map((x, i) => ({
      [xLabel]: x,
      studies: vals[i],
      percent: filtered.length ? roundVal((100 * vals[i]) / filtered.length, 1) : 0,
    }));

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // TREEMAP, SUNBURST, ICICLE
  if (['treemap', 'sunburst', 'icicle'].includes(chart.id)) {
    const subKey = effectiveColor ?? effectiveZKey ?? null;
    const labels: string[] = ['All studies'];
    const parents: string[] = [''];
    const values: number[] = [0];
    const idsArr: string[] = ['__root__'];
    const customdata: number[][] = [uniqueSorted(filtered.map((s) => s.id))];
    const nodeColors: string[] = [colors.well];

    const { cells, xOrder, gOrder } = aggregate(filtered, xKey, null, subKey);
    const csvRows: Record<string, unknown>[] = [];

    xOrder.forEach((x, xi) => {
      const parentId = `x::${x}`;
      const xIds = new Set<number>();
      let xTotal = 0;
      for (const g of gOrder) {
        const c = cells.get(JSON.stringify([x, g]));
        if (c) {
          c.ids.forEach((id) => xIds.add(id));
          xTotal += c.ids.size;
        }
      }
      labels.push(truncateLabel(x, 30));
      parents.push('__root__');
      idsArr.push(parentId);
      values.push(xTotal);
      customdata.push(uniqueSorted([...xIds]));
      nodeColors.push(colorForGroup(x, xi, isDark));

      if (subKey && subKey !== xKey) {
        for (const g of gOrder) {
          const c = cells.get(JSON.stringify([x, g]));
          if (!c || c.ids.size === 0) continue;
          labels.push(truncateLabel(g, 26));
          parents.push(parentId);
          idsArr.push(`x::${x}::g::${g}`);
          values.push(c.ids.size);
          customdata.push(uniqueSorted([...c.ids]));
          nodeColors.push(colorForGroup(g, gOrder.indexOf(g), isDark));
          csvRows.push({ [xLabel]: x, [cLabel]: g, studies: c.ids.size });
        }
      } else {
        csvRows.push({ [xLabel]: x, studies: xTotal });
      }
    });

    values[0] = filtered.length;

    const traces: PlotlyTrace[] = [
      {
        type: chart.id,
        ids: idsArr,
        labels,
        parents,
        values,
        customdata,
        branchvalues: multiNote ? 'remainder' : 'total',
        marker: { colors: nodeColors, line: { color: colors.paper, width: 1.5 } },
        hovertemplate: '<b>%{label}</b><br>%{value} studies<extra></extra>',
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 16, b: 16, l: 16 },
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // FUNNEL
  if (chart.id === 'funnel') {
    const usedKeys = multiCols.filter((k) => getFieldByKey(k)?.type === 'bool');
    const finalKeys = usedKeys.length >= 2 ? usedKeys : defaultMultiColsFor('funnel');
    const labels = finalKeys.map((k) => getFieldDisplayLabel(getFieldByKey(k), mode) || k);
    const counts = finalKeys.map((k) => filtered.filter((s) => s[k] === true).length);
    const cds = finalKeys.map((k) => filtered.filter((s) => s[k] === true).map((s) => s.id));

    const traces: PlotlyTrace[] = [
      {
        type: 'funnel',
        y: labels,
        x: counts,
        customdata: cds,
        textinfo: 'value+percent initial',
        marker: { color: finalKeys.map((_, i) => palette[i % palette.length]) },
        hovertemplate: '<b>%{y}</b><br>%{x} studies<extra></extra>',
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 32, b: 36, l: 170 },
      yaxis: { automargin: true, tickfont: { color: colors.text } },
      xaxis: { tickfont: { color: colors.muted } },
    };

    const csvRows = finalKeys.map((k, i) => ({
      stage: labels[i],
      studies: counts[i],
      percent_of_filtered: filtered.length ? roundVal((100 * counts[i]) / filtered.length, 1) : 0,
    }));

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta, includedIds: uniqueSorted(filtered.map((s) => s.id)), missingCount: 0 };
  }

  // HEATMAP, BUBBLE MATRIX, BAR3D
  if (['heatmap', 'bubblematrix', 'bar3d'].includes(chart.id)) {
    const colX = effectiveXKey ?? 'task';
    const colY = effectiveYKey && !isNumeric(yField) ? effectiveYKey : 'evidence';
    const valKey = effectiveZKey && isNumeric(zField) ? effectiveZKey : null;
    const xLabelLocal = getFieldDisplayLabel(getFieldByKey(colX), mode) || colX;
    const yLabelLocal = getFieldDisplayLabel(getFieldByKey(colY), mode) || colY;

    const xSet = new Map<string, number>();
    const ySet = new Map<string, number>();
    const cellMap = new Map<string, { ids: Set<number>; nums: number[] }>();

    for (const s of filtered) {
      const xs = getStringValues(s, colX);
      const ys = getStringValues(s, colY);
      const nv = valKey ? getNumericValue(s, valKey) : null;
      for (const a of xs) {
        xSet.set(a, (xSet.get(a) ?? 0) + 1);
        for (const b of ys) {
          ySet.set(b, (ySet.get(b) ?? 0) + 1);
          const ck = JSON.stringify([a, b]);
          const cell = cellMap.get(ck) ?? { ids: new Set<number>(), nums: [] };
          cell.ids.add(s.id);
          if (nv !== null) cell.nums.push(nv);
          cellMap.set(ck, cell);
        }
      }
    }

    const xs = sortCategories([...xSet.keys()], colX, xSet);
    const ys = sortCategories([...ySet.keys()], colY, ySet);
    const zMatrix = ys.map((y) =>
      xs.map((x) => {
        const c = cellMap.get(JSON.stringify([x, y]));
        if (!c) return 0;
        return valKey ? roundVal(meanOf(c.nums) ?? 0, 2) : c.ids.size;
      })
    );
    const cds = ys.map((y) =>
      xs.map((x) => uniqueSorted([...(cellMap.get(JSON.stringify([x, y]))?.ids ?? [])]))
    );

    const csvRows: Record<string, unknown>[] = [];
    ys.forEach((y, yi) =>
      xs.forEach((x, xi) => {
        csvRows.push({
          [xLabelLocal]: x,
          [yLabelLocal]: y,
          value: zMatrix[yi][xi],
          studies: cds[yi][xi].length,
        });
      })
    );

    if (chart.id === 'bubblematrix') {
      const px: string[] = [];
      const py: string[] = [];
      const sizes: number[] = [];
      const vals: number[] = [];
      const pcds: number[][] = [];
      const maxVal = Math.max(1, ...zMatrix.flat());
      ys.forEach((y, yi) =>
        xs.forEach((x, xi) => {
          const v = zMatrix[yi][xi];
          if (v <= 0) return;
          px.push(truncateLabel(x, 24));
          py.push(truncateLabel(y, 26));
          vals.push(v);
          sizes.push(10 + (34 * Math.sqrt(v)) / Math.sqrt(maxVal));
          pcds.push(cds[yi][xi]);
        })
      );

      const traces: PlotlyTrace[] = [
        {
          type: 'scatter',
          mode: 'markers+text',
          x: px,
          y: py,
          customdata: pcds,
          text: vals.map((v) => String(v)),
          textfont: { size: 10, color: colors.text },
          marker: {
            size: sizes,
            color: vals,
            colorscale: isDark ? DARK_BLUES : LIGHT_BLUES,
            showscale: true,
            line: { color: colors.paper, width: 1 },
          },
          hovertemplate: '<b>%{x} × %{y}</b><br>%{text}<extra></extra>',
        },
      ];

      const layout: PlotlyLayout = {
        ...baseLayout(title, isDark),
        margin: { t: 48, r: 24, b: 96, l: 150 },
        xaxis: { title: { text: xLabelLocal, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, automargin: true },
        yaxis: { title: { text: yLabelLocal, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, automargin: true },
      };

      return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
    }

    if (chart.id === 'bar3d' && !state.view2d) {
      const verts = { x: [] as number[], y: [] as number[], z: [] as number[] };
      const faces = { i: [] as number[], j: [] as number[], k: [] as number[] };
      const faceValues: number[] = [];
      const faceTexts: string[] = [];
      const measure = valKey ? `Mean ${zLabel}` : 'Studies';

      ys.forEach((yName, yi) => {
        xs.forEach((xName, xi) => {
          const v = zMatrix[yi][xi];
          const before = faces.i.length;
          addBarPrism(verts, faces, xi, yi, v, 0.36);
          for (let f = before; f < faces.i.length; f++) {
            faceValues.push(v);
            faceTexts.push(`<b>${xName}</b><br>${yName}<br>${measure}: ${v}`);
          }
        });
      });

      const traces: PlotlyTrace[] = [
        {
          type: 'mesh3d',
          x: verts.x,
          y: verts.y,
          z: verts.z,
          i: faces.i,
          j: faces.j,
          k: faces.k,
          intensity: faceValues,
          intensitymode: 'cell',
          colorscale: isDark ? DARK_BLUES : LIGHT_BLUES,
          cmin: 0,
          colorbar: { title: { text: measure, font: { color: colors.text } }, tickfont: { color: colors.muted }, thickness: 14, len: 0.7 },
          flatshading: true,
          lighting: { ambient: 0.72, diffuse: 0.55, specular: 0.04, roughness: 0.9 },
          text: faceTexts,
          hovertemplate: '%{text}<extra></extra>',
        },
      ];

      const layout: PlotlyLayout = {
        ...baseLayout(title, isDark),
        height: 640,
        margin: { t: 48, r: 16, b: 40, l: 16 },
        scene: scene3d(
          {
            xaxis: { title: '', tickvals: xs.map((_, i) => i), ticktext: xs.map((v) => wrapLabel(String(v), xs.length > 5 ? 30 : 16)) },
            yaxis: { title: '', tickvals: ys.map((_, i) => i), ticktext: ys.map((v) => wrapLabel(String(v), ys.length > 5 ? 30 : 16)) },
            zaxis: { title: measure },
          },
          colors
        ),
        annotations: [chartNote(`Floor: ${xLabelLocal} and ${yLabelLocal}. Height and color: ${measure}.`, colors.muted)],
      };
      return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
    }

    // Standard heatmap (and 2D fallback for bar3d)
    const traces: PlotlyTrace[] = [
      {
        type: 'heatmap',
        x: xs.map((v) => truncateLabel(v, 24)),
        y: ys.map((v) => truncateLabel(v, 26)),
        z: zMatrix,
        customdata: cds,
        text: zMatrix.map((row) => row.map((v) => (v > 0 ? String(v) : ''))),
        texttemplate: '%{text}',
        textfont: { size: 11 },
        colorscale: isDark
          ? [
              [0, '#121E30'],
              [0.35, '#1D4E7A'],
              [1, '#5CA0FF'],
            ]
          : [
              [0, '#F1F5FA'],
              [0.35, '#9EC2F0'],
              [1, '#1858B8'],
            ],
        colorbar: {
          title: { text: valKey ? `Mean ${zLabel}` : 'Studies', font: { color: colors.text } },
          tickfont: { color: colors.muted },
        },
        hovertemplate: '<b>%{x} × %{y}</b><br>%{z}<extra></extra>',
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 96, l: 150 },
      xaxis: { title: { text: xLabelLocal, font: { color: colors.muted } }, tickfont: { color: colors.muted }, automargin: true },
      yaxis: { title: { text: yLabelLocal, font: { color: colors.muted } }, tickfont: { color: colors.muted }, automargin: true },
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // PARCATS
  if (chart.id === 'parcats') {
    const usedKeys = multiCols.filter((k) => isSingleCategory(getFieldByKey(k))).slice(0, 5);
    const finalKeys = usedKeys.length >= 2 ? usedKeys : defaultMultiColsFor('parcats');
    const colorKey = effectiveColor && isSingleCategory(getFieldByKey(effectiveColor)) ? effectiveColor : finalKeys[finalKeys.length - 1];
    const colorVals = sortCategories([...new Set(filtered.map((s) => showVal(s[colorKey])))], colorKey);
    const colorIndices = filtered.map((s) => Math.max(0, colorVals.indexOf(showVal(s[colorKey]))));

    const dimensions = finalKeys.map((k) => ({
      label: getFieldDisplayLabel(getFieldByKey(k), mode) || k,
      values: filtered.map((s) => truncateLabel(showVal(s[k]), 24)),
    }));

    const scaleStep = Math.max(1, colorVals.length - 1);
    const colorscale = colorVals.map((v, i) => [i / scaleStep, colorForGroup(v, i, isDark)]);

    const traces: PlotlyTrace[] = [
      {
        type: 'parcats',
        dimensions,
        line: {
          color: colorIndices,
          colorscale: colorVals.length > 1 ? colorscale : [[0, colors.canDo], [1, colors.canDo]],
          shape: 'hspline',
        },
        labelfont: { color: colors.text, size: 12 },
        tickfont: { color: colors.muted, size: 11 },
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 32, b: 32, l: 32 },
    };

    const csvRows = filtered.map((s) => {
      const row: Record<string, unknown> = { id: s.id };
      for (const k of finalKeys) row[getFieldDisplayLabel(getFieldByKey(k), mode) || k] = showVal(s[k]);
      return row;
    });

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // SANKEY
  if (chart.id === 'sankey') {
    const usedKeys = multiCols.filter((k) => isSingleCategory(getFieldByKey(k))).slice(0, 4);
    const finalKeys = usedKeys.length >= 2 ? usedKeys : defaultMultiColsFor('sankey');

    const nodeIndex = new Map<string, number>();
    const nodeLabels: string[] = [];
    const nodeColors: string[] = [];
    const getNode = (stageIdx: number, val: string) => {
      const key = `${stageIdx}::${val}`;
      if (nodeIndex.has(key)) return nodeIndex.get(key)!;
      const idx = nodeLabels.length;
      nodeIndex.set(key, idx);
      nodeLabels.push(truncateLabel(val, 26));
      nodeColors.push(colorForGroup(val, stageIdx * 3 + idx, isDark));
      return idx;
    };

    const linkBuckets = new Map<string, { src: number; tgt: number; ids: number[]; sName: string; tName: string }>();
    for (let si = 0; si < finalKeys.length - 1; si++) {
      const ka = finalKeys[si];
      const kb = finalKeys[si + 1];
      for (const s of filtered) {
        const va = showVal(s[ka]);
        const vb = showVal(s[kb]);
        const src = getNode(si, va);
        const tgt = getNode(si + 1, vb);
        const lk = `${src}->${tgt}`;
        const bucket = linkBuckets.get(lk) ?? { src, tgt, ids: [], sName: va, tName: vb };
        bucket.ids.push(s.id);
        linkBuckets.set(lk, bucket);
      }
    }

    const links = [...linkBuckets.values()];
    const traces: PlotlyTrace[] = [
      {
        type: 'sankey',
        orientation: 'h',
        node: {
          pad: 14,
          thickness: 16,
          line: { color: colors.paper, width: 0.8 },
          label: nodeLabels,
          color: nodeColors,
        },
        link: {
          source: links.map((l) => l.src),
          target: links.map((l) => l.tgt),
          value: links.map((l) => l.ids.length),
          customdata: links.map((l) => l.ids),
          color: isDark ? 'rgba(92,160,255,0.22)' : 'rgba(24,88,184,0.18)',
          hovertemplate: '%{source.label} → %{target.label}: %{value} studies<extra></extra>',
        },
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 24, l: 24 },
      font: { color: colors.text, size: 11 },
    };

    const csvRows = links.map((l) => ({
      from: l.sName,
      to: l.tName,
      studies: l.ids.length,
    }));

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // RADAR
  if (chart.id === 'radar') {
    const usedKeys = multiCols.filter((k) => getFieldByKey(k)?.type === 'bool').slice(0, 9);
    const finalKeys = usedKeys.length >= 4 ? usedKeys : defaultMultiColsFor('radar');
    const groupCol = effectiveColor ?? effectiveZKey ?? 'design';
    const groups = sortCategories([...new Set(filtered.map((s) => showVal(s[groupCol])))], groupCol).slice(0, 6);
    const axisLabels = finalKeys.map((k) => truncateLabel(getFieldDisplayLabel(getFieldByKey(k), mode) || k, 20));
    const closedLabels = [...axisLabels, axisLabels[0]];

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const sub = filtered.filter((s) => showVal(s[groupCol]) === g);
      const pcts = finalKeys.map((k) => {
        const pct = sub.length ? roundVal((100 * sub.filter((s) => s[k] === true).length) / sub.length, 1) : 0;
        csvRows.push({ group: g, metric: getFieldDisplayLabel(getFieldByKey(k), mode) || k, percent: pct, studies: sub.length });
        return pct;
      });
      const col = colorForGroup(g, gi, isDark);
      return {
        type: 'scatterpolar',
        mode: 'lines+markers',
        fill: 'toself',
        name: `${g} (n=${sub.length})`,
        r: [...pcts, pcts[0]],
        theta: closedLabels,
        line: { color: col, width: 2 },
        marker: { size: 5, color: col },
        hovertemplate: `<b>${g}</b><br>%{theta}: %{r}%<extra></extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 56, r: 48, b: 64, l: 48 },
      polar: {
        bgcolor: colors.plot,
        radialaxis: { visible: true, range: [0, 100], ticksuffix: '%', tickfont: { color: colors.muted }, gridcolor: colors.grid },
        angularaxis: { tickfont: { color: colors.text, size: 11 }, gridcolor: colors.grid },
      },
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // HISTOGRAM
  if (chart.id === 'histogram') {
    const colX = effectiveXKey ?? 'blueprintParts';
    const activeGroup = effectiveColor ?? effectiveZKey ?? null;
    const groups = activeGroup ? sortCategories([...new Set(filtered.map((s) => showVal(s[activeGroup])))], activeGroup) : ['Studies'];

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const sub = activeGroup ? filtered.filter((s) => showVal(s[activeGroup]) === g) : filtered;
      const xs: number[] = [];
      const cds: number[] = [];
      for (const s of sub) {
        const v = getNumericValue(s, colX);
        if (v === null) continue;
        xs.push(v);
        cds.push(s.id);
        csvRows.push({ id: s.id, [xLabel]: v, ...(activeGroup ? { [cLabel]: g } : {}) });
      }
      return {
        type: 'histogram',
        name: g,
        x: xs,
        customdata: cds,
        opacity: groups.length > 1 ? 0.7 : 0.92,
        marker: { color: colorForGroup(g, gi, isDark), line: { color: colors.paper, width: 0.6 } },
        hovertemplate: `<b>${g}</b><br>${xLabel}: %{x}<br>Count: %{y}<extra></extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      barmode: groups.length > 1 ? 'overlay' : 'relative',
      xaxis: {
        title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogX ? { type: 'log' } : {}),
      },
      yaxis: { title: { text: 'Studies', font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid },
      showlegend: Boolean(activeGroup),
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // BOX, VIOLIN, STRIP
  if (['box', 'violin', 'strip'].includes(chart.id)) {
    const colX = effectiveXKey ?? (chart.id === 'strip' ? 'evalUnit' : 'task');
    const colY = effectiveYKey && isNumeric(yField) ? effectiveYKey : (chart.id === 'strip' ? 'evalSize' : 'blueprintParts');
    const activeGroup = chart.id === 'strip' ? (effectiveColor ?? effectiveZKey ?? null) : effectiveColor;

    const groups = activeGroup
      ? sortCategories([...new Set(filtered.map((s) => showVal(s[activeGroup])))], activeGroup)
      : ['Studies'];

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const xs: string[] = [];
      const ys: number[] = [];
      const cds: number[] = [];
      const texts: string[] = [];

      for (const s of filtered) {
        if (activeGroup && showVal(s[activeGroup]) !== g) continue;
        const nv = getNumericValue(s, colY);
        if (nv === null) continue;
        for (const xv of getStringValues(s, colX)) {
          xs.push(truncateLabel(xv, 24));
          ys.push(nv);
          cds.push(s.id);
          texts.push(s.cite);
          csvRows.push({ id: s.id, cite: s.cite, [xLabel]: xv, [yLabel]: nv, ...(activeGroup ? { [cLabel]: g } : {}) });
        }
      }

      const color = colorForGroup(g, gi, isDark);
      if (chart.id === 'violin') {
        return {
          type: 'violin',
          name: g,
          x: xs,
          y: ys,
          text: texts,
          customdata: cds,
          box: { visible: true },
          meanline: { visible: true },
          line: { color },
          fillcolor: isDark ? 'rgba(92,160,255,0.22)' : 'rgba(24,88,184,0.18)',
          hovertemplate: '<b>%{text}</b><br>%{x}: %{y}<extra></extra>',
        };
      }
      if (chart.id === 'strip') {
        return {
          type: 'box',
          name: g,
          x: xs,
          y: ys,
          text: texts,
          customdata: cds,
          boxpoints: 'all',
          jitter: 0.45,
          pointpos: 0,
          line: { color: 'rgba(0,0,0,0)' },
          fillcolor: 'rgba(0,0,0,0)',
          marker: { color, size: 7, opacity: 0.85, line: { color: colors.paper, width: 0.6 } },
          hovertemplate: `<b>%{text}</b><br>${xLabel}: %{x}<br>${yLabel}: %{y}<extra>${g}</extra>`,
        };
      }
      return {
        type: 'box',
        name: g,
        x: xs,
        y: ys,
        text: texts,
        customdata: cds,
        boxpoints: 'outliers',
        marker: { color, size: 6 },
        line: { color },
        hovertemplate: '<b>%{text}</b><br>%{x}: %{y}<extra></extra>',
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 96, l: 72 },
      ...(chart.id === 'strip' && groups.length > 1 ? { boxmode: 'group' } : {}),
      xaxis: { title: { text: xLabel, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, automargin: true },
      yaxis: {
        title: { text: makeAxisTitle(yLabel, state.logEval && colY === 'evalSize'), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(state.logEval && colY === 'evalSize' ? { type: 'log' } : {}),
      },
      showlegend: Boolean(activeGroup),
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // RIDGE
  if (chart.id === 'ridge') {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'capabilityScore';
    const colY = effectiveYKey && !isNumeric(yField) ? effectiveYKey : 'design';
    const groups = sortCategories([...new Set(filtered.flatMap((s) => getStringValues(s, colY)))], colY);

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const xs: number[] = [];
      const cds: number[] = [];
      for (const s of filtered) {
        if (!getStringValues(s, colY).includes(g)) continue;
        const nv = getNumericValue(s, colX);
        if (nv === null) continue;
        xs.push(nv);
        cds.push(s.id);
        csvRows.push({ id: s.id, [yLabel]: g, [xLabel]: nv });
      }
      return {
        type: 'violin',
        orientation: 'h',
        side: 'positive',
        name: truncateLabel(g, 26),
        x: xs,
        customdata: cds,
        width: 1.8,
        points: false,
        line: { color: colorForGroup(g, gi, isDark), width: 1.5 },
        hovertemplate: `<b>${g}</b><br>${xLabel}: %{x}<extra></extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      margin: { t: 48, r: 24, b: 64, l: 150 },
      xaxis: {
        title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogX ? { type: 'log' } : {}),
      },
      yaxis: { tickfont: { color: colors.text }, automargin: true },
      showlegend: false,
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // ECDF (climbing line)
  if (chart.id === 'ecdf') {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'blueprintParts';
    const activeGroup = effectiveColor ?? effectiveZKey ?? null;
    const groups = activeGroup ? sortCategories([...new Set(filtered.map((s) => showVal(s[activeGroup])))], activeGroup) : ['All studies'];

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const pairs = filtered
        .filter((s) => !activeGroup || showVal(s[activeGroup]) === g)
        .map((s) => ({ id: s.id, v: getNumericValue(s, colX), cite: s.cite }))
        .filter((p): p is { id: number; v: number; cite: string } => p.v !== null)
        .sort((a, b) => a.v - b.v);

      const xs = pairs.map((p) => p.v);
      const ys = pairs.map((_, i) => roundVal(((i + 1) / pairs.length) * 100, 1));
      const cds = pairs.map((p) => p.id);
      pairs.forEach((p, i) => csvRows.push({ id: p.id, [xLabel]: p.v, share_percent: ys[i], ...(activeGroup ? { [cLabel]: g } : {}) }));

      return {
        type: 'scatter',
        mode: 'lines',
        line: { shape: 'hv', color: colorForGroup(g, gi, isDark), width: 2.5 },
        name: g,
        x: xs,
        y: ys,
        customdata: cds,
        text: pairs.map((p) => p.cite),
        hovertemplate: `<b>%{text}</b><br>${xLabel}: %{x}<br>Share: %{y}%<extra>${g}</extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      xaxis: {
        title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogX ? { type: 'log' } : {}),
      },
      yaxis: {
        title: { text: 'Share of studies (%)', font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        range: [0, 105],
      },
      showlegend: Boolean(activeGroup),
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // SCATTER & BUBBLE
  if (chart.id === 'scatter' || chart.id === 'bubble') {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'capabilityScore';
    const colY = effectiveYKey && isNumeric(yField) ? effectiveYKey : 'assuranceScore';
    const sizeKey = chart.id === 'bubble' && effectiveZKey && isNumeric(zField) ? effectiveZKey : null;
    const activeGroup = chart.id === 'bubble' ? effectiveColor : (effectiveColor ?? effectiveZKey ?? null);

    const groups = activeGroup
      ? sortCategories([...new Set(filtered.map((s) => showVal(s[activeGroup])))], activeGroup)
      : ['Studies'];

    const maxSizeVal = sizeKey
      ? Math.max(1, ...filtered.map((s) => getNumericValue(s, sizeKey) ?? 0))
      : 1;

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const xs: number[] = [];
      const ys: number[] = [];
      const sizes: number[] = [];
      const texts: string[] = [];
      const cds: number[] = [];
      for (const s of filtered) {
        if (activeGroup && showVal(s[activeGroup]) !== g) continue;
        const vx = getNumericValue(s, colX);
        const vy = getNumericValue(s, colY);
        if (vx === null || vy === null) continue;
        xs.push(vx);
        ys.push(vy);
        texts.push(s.cite);
        cds.push(s.id);
        const vz = sizeKey ? (getNumericValue(s, sizeKey) ?? 0) : 1;
        sizes.push(sizeKey ? 7 + 26 * Math.sqrt(Math.max(0, vz) / maxSizeVal) : 9);
        csvRows.push({
          id: s.id,
          cite: s.cite,
          [xLabel]: vx,
          [yLabel]: vy,
          ...(sizeKey ? { [zLabel]: vz } : {}),
          ...(activeGroup ? { [cLabel]: g } : {}),
        });
      }

      return {
        type: 'scatter',
        mode: 'markers',
        name: g,
        x: xs,
        y: ys,
        text: texts,
        customdata: cds,
        marker: {
          size: sizes,
          color: colorForGroup(g, gi, isDark),
          opacity: 0.82,
          line: { color: colors.paper, width: 1 },
        },
        hovertemplate: `<b>%{text}</b><br>${xLabel}: %{x}<br>${yLabel}: %{y}<extra>${g}</extra>`,
      };
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      xaxis: {
        title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogX ? { type: 'log' } : {}),
      },
      yaxis: {
        title: { text: makeAxisTitle(yLabel, useLogY), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogY ? { type: 'log' } : {}),
      },
      showlegend: Boolean(activeGroup),
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // HIST2D & CONTOUR (and 2D fallback for surface)
  if (['hist2d', 'contour'].includes(chart.id) || (chart.id === 'surface' && state.view2d)) {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'capabilityScore';
    const colY = effectiveYKey && isNumeric(yField) ? effectiveYKey : 'assuranceScore';
    const xs: number[] = [];
    const ys: number[] = [];
    const cds: number[] = [];
    const csvRows: Record<string, unknown>[] = [];
    for (const s of filtered) {
      const vx = getNumericValue(s, colX);
      const vy = getNumericValue(s, colY);
      if (vx === null || vy === null) continue;
      xs.push(vx);
      ys.push(vy);
      cds.push(s.id);
      csvRows.push({ id: s.id, [xLabel]: vx, [yLabel]: vy });
    }

    const traces: PlotlyTrace[] = [
      {
        type: chart.id === 'hist2d' ? 'histogram2d' : 'histogram2dcontour',
        x: xs,
        y: ys,
        customdata: cds,
        colorscale: isDark ? DARK_BLUES : LIGHT_BLUES,
        contours: chart.id === 'hist2d' ? undefined : { coloring: 'heatmap' },
        colorbar: { title: { text: 'Studies', font: { color: colors.text } }, tickfont: { color: colors.muted } },
        hovertemplate: `${xLabel}: %{x}<br>${yLabel}: %{y}<br>Studies: %{z}<extra></extra>`,
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      xaxis: {
        title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogX ? { type: 'log' } : {}),
      },
      yaxis: {
        title: { text: makeAxisTitle(yLabel, useLogY), font: { color: colors.muted } },
        tickfont: { color: colors.muted },
        gridcolor: colors.grid,
        ...(useLogY ? { type: 'log' } : {}),
      },
    };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // SPLOM
  if (chart.id === 'splom') {
    const usedKeys = multiCols.filter((k) => isNumeric(getFieldByKey(k))).slice(0, 5);
    const finalKeys = usedKeys.length >= 3 ? usedKeys : defaultMultiColsFor('splom');
    const activeGroup = effectiveColor ?? effectiveZKey ?? null;
    const whole = wholeNumberKeys(filtered, finalKeys);
    const groups = activeGroup ? sortCategories([...new Set(filtered.map((s) => showVal(s[activeGroup])))], activeGroup) : ['Studies'];

    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const sub = activeGroup ? filtered.filter((s) => showVal(s[activeGroup]) === g) : filtered;
      return {
        type: 'splom',
        name: g,
        dimensions: finalKeys.map((k) => ({
          label: wrapLabel(getFieldDisplayLabel(getFieldByKey(k), mode) || k, 20),
          values: sub.map((s) => {
            const v = getNumericValue(s, k);
            return v !== null && whole.has(k) ? v + nudge(s.id, finalKeys.indexOf(k), 0.5) : v;
          }),
        })),
        text: sub.map((s) =>
          [`<b>${s.cite}</b>`, ...finalKeys.map((k) => `${getFieldDisplayLabel(getFieldByKey(k), mode) || k}: ${getNumericValue(s, k) ?? 'Not stated'}`)].join('<br>')
        ),
        hovertemplate: '%{text}<extra>%{fullData.name}</extra>',
        customdata: sub.map((s) => s.id),
        diagonal: { visible: false },
        showupperhalf: false,
        marker: { color: colorForGroup(g, gi, isDark), size: 6, opacity: 0.68, line: { color: colors.paper, width: 0.5 } },
      };
    });

    const axes: Record<string, any> = {};
    finalKeys.forEach((_k, i) => {
      const n = i === 0 ? '' : String(i + 1);
      const axis = { zeroline: false, gridcolor: colors.grid, tickfont: { color: colors.muted, size: 11 } };
      axes[`xaxis${n}`] = axis;
      axes[`yaxis${n}`] = axis;
    });

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      ...axes,
      height: 680,
      margin: { t: 56, r: 24, b: 92, l: 84 },
      showlegend: Boolean(activeGroup),
      // The upper right half would repeat the same pairs, so the legend stands there
      legend: { x: 1, xanchor: 'right', y: 1, yanchor: 'top', font: { color: colors.text, size: 13 }, title: { text: cLabel || '', font: { color: colors.text, size: 13 } } },
      annotations: whole.size > 0 ? [{ ...chartNote(NUDGE_NOTE, colors.muted), yshift: -62 }] : [],
    };

    const csvRows = filtered.map((s) => {
      const row: Record<string, unknown> = { id: s.id, cite: s.cite };
      for (const k of finalKeys) row[getFieldDisplayLabel(getFieldByKey(k), mode) || k] = getNumericValue(s, k) ?? '';
      return row;
    });

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // PARCOORDS
  if (chart.id === 'parcoords') {
    const usedKeys = multiCols.filter((k) => isNumeric(getFieldByKey(k))).slice(0, 8);
    const finalKeys = usedKeys.length >= 3 ? usedKeys : defaultMultiColsFor('parcoords');
    const whole = wholeNumberKeys(filtered, finalKeys);
    const colorKey = effectiveColor ?? finalKeys[0];
    const byGroup = !isNumeric(getFieldByKey(colorKey));
    const groups = byGroup ? sortCategories([...new Set(filtered.map((s) => showVal(s[colorKey])))], colorKey) : [];
    const steps = Math.max(1, groups.length);

    const traces: PlotlyTrace[] = [
      {
        type: 'parcoords',
        domain: { x: [0, 0.97], y: [0, 1] },
        line: {
          color: filtered.map((s) => (byGroup ? groups.indexOf(showVal(s[colorKey])) : getNumericValue(s, colorKey) ?? 0)),
          colorscale: byGroup
            ? groups.flatMap((g, gi) => [
                [gi / steps, colorForGroup(g, gi, isDark)],
                [(gi + 1) / steps, colorForGroup(g, gi, isDark)],
              ])
            : isDark ? DARK_BLUES : LIGHT_BLUES,
          ...(byGroup ? { cmin: -0.5, cmax: groups.length - 0.5 } : {}),
          showscale: true,
          colorbar: {
            title: { text: wrapLabel(getFieldDisplayLabel(getFieldByKey(colorKey), mode) || colorKey), font: { color: colors.text } },
            tickfont: { color: colors.muted },
            thickness: 14,
            ...(byGroup ? { tickvals: groups.map((_g, gi) => gi), ticktext: groups.map((g) => wrapLabel(g)) } : {}),
          },
        },
        dimensions: finalKeys.map((k, ki) => {
          const raw = filtered.map((s) => getNumericValue(s, k) ?? 0);
          const label = wrapLabel(getFieldDisplayLabel(getFieldByKey(k), mode) || k, 26).replaceAll('<br>', ' ');
          if (!whole.has(k)) return { label, values: raw };
          const top = Math.max(...raw);
          const low = Math.min(...raw);
          return {
            label,
            values: raw.map((v, i) => v + nudge(filtered[i].id, ki, 0.3)),
            range: [low - 0.25, top + 0.25],
            tickvals: Array.from({ length: top - low + 1 }, (_, i) => low + i),
          };
        }),
        labelfont: { color: colors.text, size: 13 },
        tickfont: { color: colors.text, size: 12 },
        // The end values repeat the last tick
        rangefont: { color: 'rgba(0,0,0,0)', size: 1 },
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      height: 560,
      margin: { t: 108, r: 40, b: 48, l: 72 },
      annotations: whole.size > 0 ? [chartNote(NUDGE_NOTE.replace('Points', 'Lines'), colors.muted)] : [],
    };

    const csvRows = filtered.map((s) => {
      const row: Record<string, unknown> = { id: s.id, cite: s.cite };
      for (const k of finalKeys) row[getFieldDisplayLabel(getFieldByKey(k), mode) || k] = getNumericValue(s, k) ?? '';
      return row;
    });

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // 3D SCATTER & 3D BUBBLE (with 2D fallback!)
  if (chart.id === 'scatter3d' || chart.id === 'bubble3d') {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'capabilityScore';
    const colY = effectiveYKey && isNumeric(yField) ? effectiveYKey : 'assuranceScore';
    const colZ = effectiveZKey && isNumeric(zField) ? effectiveZKey : 'blueprintParts';
    const isBubble = chart.id === 'bubble3d';
    const sizeKey = isBubble && effectiveColor && isNumeric(getFieldByKey(effectiveColor)) ? effectiveColor : (isBubble ? 'nineParts' : null);
    const groupKey3d = !isBubble && effectiveColor && !isNumeric(getFieldByKey(effectiveColor)) ? effectiveColor : null;
    const maxSizeVal = sizeKey ? Math.max(1, ...filtered.map((s) => getNumericValue(s, sizeKey) ?? 0)) : 1;

    const groups = groupKey3d
      ? sortCategories([...new Set(filtered.map((s) => showVal(s[groupKey3d])))], groupKey3d)
      : ['Studies'];

    const whole = wholeNumberKeys(filtered, [colX, colY, colZ]);
    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const xs: number[] = [];
      const ys: number[] = [];
      const zs: number[] = [];
      const sizes: number[] = [];
      const texts: string[] = [];
      const cds: number[] = [];
      for (const s of filtered) {
        if (groupKey3d && showVal(s[groupKey3d]) !== g) continue;
        const vx = getNumericValue(s, colX);
        const vy = getNumericValue(s, colY);
        const vz = getNumericValue(s, colZ);
        if (vx === null || vy === null || vz === null) continue;
        const spread = isBubble ? 0.34 : 0.26;
        xs.push(whole.has(colX) ? vx + nudge(s.id, 0, spread) : vx);
        ys.push(whole.has(colY) ? vy + nudge(s.id, 1, spread) : vy);
        zs.push(whole.has(colZ) ? vz + nudge(s.id, 2, spread) : vz);
        texts.push(`<b>${s.cite}</b><br>${xLabel}: ${vx}<br>${yLabel}: ${vy}<br>${zLabel}: ${vz}`);
        cds.push(s.id);
        const vs = sizeKey ? (getNumericValue(s, sizeKey) ?? 0) : 1;
        sizes.push(sizeKey ? 5 + 18 * Math.sqrt(Math.max(0, vs) / maxSizeVal) : state.view2d ? 9 : 8);
        csvRows.push({ id: s.id, cite: s.cite, [xLabel]: vx, [yLabel]: vy, [zLabel]: vz, ...(groupKey3d ? { [cLabel]: g } : {}) });
      }

      if (state.view2d) {
        return {
          type: 'scatter',
          mode: 'markers',
          name: g,
          x: xs,
          y: ys,
          text: texts,
          customdata: cds,
          marker: {
            size: sizes,
            color: groupKey3d ? colorForGroup(g, gi, isDark) : zs,
            colorscale: groupKey3d ? undefined : isDark ? DARK_BLUES : LIGHT_BLUES,
            showscale: !groupKey3d,
            colorbar: { title: { text: wrapLabel(zLabel), font: { color: colors.text } }, tickfont: { color: colors.muted }, thickness: 14, len: 0.7 },
            opacity: 0.85,
            line: { color: colors.paper, width: 1 },
          },
          hovertemplate: `%{text}<extra>${g}</extra>`,
        };
      }

      return {
        type: 'scatter3d',
        mode: 'markers',
        name: g,
        x: xs,
        y: ys,
        z: zs,
        text: texts,
        customdata: cds,
        marker: {
          size: sizes,
          color: groupKey3d ? colorForGroup(g, gi, isDark) : zs,
          colorscale: groupKey3d ? undefined : isDark ? DARK_BLUES : LIGHT_BLUES,
          showscale: !groupKey3d,
            colorbar: { title: { text: wrapLabel(zLabel), font: { color: colors.text } }, tickfont: { color: colors.muted }, thickness: 14, len: 0.7 },
          opacity: 0.86,
          line: { color: colors.paper, width: 0.4 },
        },
        hovertemplate: `%{text}<extra>${g}</extra>`,
      };
    });

    const layout: PlotlyLayout = state.view2d
      ? {
          ...baseLayout(`${title} (2D view)`, isDark),
          xaxis: { title: { text: makeAxisTitle(xLabel, useLogX), font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, ...(useLogX ? { type: 'log' } : {}) },
          yaxis: { title: { text: makeAxisTitle(yLabel, useLogY), font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, ...(useLogY ? { type: 'log' } : {}) },
          showlegend: Boolean(groupKey3d),
        }
      : {
          ...baseLayout(title, isDark),
          height: 680,
          margin: { t: 48, r: 16, b: 84, l: 16 },
          scene: scene3d(
            {
              xaxis: { title: makeAxisTitle(xLabel, useLogX), ...(useLogX ? { type: 'log' } : {}) },
              yaxis: { title: makeAxisTitle(yLabel, useLogY), ...(useLogY ? { type: 'log' } : {}) },
              zaxis: { title: makeAxisTitle(zLabel, useLogZ), ...(useLogZ ? { type: 'log' } : {}) },
            },
            colors
          ),
          legend: { orientation: 'h', x: 0, y: -0.02, yanchor: 'top', font: { color: colors.text, size: 12 }, itemsizing: 'constant' },
          annotations: [
            {
              ...chartNote(
                [
                  isBubble && sizeKey ? `Size shows ${getFieldDisplayLabel(getFieldByKey(sizeKey), mode)}.` : '',
                  whole.size > 0 ? NUDGE_NOTE : '',
                  'Drag to turn.',
                ].filter(Boolean).join(' '),
                colors.muted
              ),
              yshift: -56,
            },
          ],
          showlegend: Boolean(groupKey3d),
        };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // 3D SURFACE
  if (chart.id === 'surface') {
    const colX = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'capabilityScore';
    const colY = effectiveYKey && isNumeric(yField) ? effectiveYKey : 'assuranceScore';
    const pairs = filtered
      .map((s) => ({ x: getNumericValue(s, colX), y: getNumericValue(s, colY) }))
      .filter((p): p is { x: number; y: number } => p.x !== null && p.y !== null);

    const uniqueX = [...new Set(pairs.map((p) => p.x))].sort((a, b) => a - b);
    const uniqueY = [...new Set(pairs.map((p) => p.y))].sort((a, b) => a - b);
    const gridX = uniqueX.length <= 16 ? uniqueX : Array.from({ length: 10 }, (_, i) => roundVal(uniqueX[0] + (i * (uniqueX[uniqueX.length - 1] - uniqueX[0])) / 9, 1));
    const gridY = uniqueY.length <= 16 ? uniqueY : Array.from({ length: 10 }, (_, i) => roundVal(uniqueY[0] + (i * (uniqueY[uniqueY.length - 1] - uniqueY[0])) / 9, 1));

    const nearestIdx = (arr: number[], val: number) => {
      let best = 0;
      let dist = Math.abs(arr[0] - val);
      for (let i = 1; i < arr.length; i++) {
        const d = Math.abs(arr[i] - val);
        if (d < dist) {
          dist = d;
          best = i;
        }
      }
      return best;
    };

    const zGrid = gridY.map(() => gridX.map(() => 0));
    for (const p of pairs) {
      const xi = nearestIdx(gridX, p.x);
      const yi = nearestIdx(gridY, p.y);
      zGrid[yi][xi] += 1;
    }

    const traces: PlotlyTrace[] = [
      {
        type: 'surface',
        x: gridX,
        y: gridY,
        z: zGrid,
        colorscale: isDark ? DARK_BLUES : LIGHT_BLUES,
        colorbar: { title: { text: 'Studies', font: { color: colors.text } }, tickfont: { color: colors.muted } },
        hovertemplate: `${xLabel}: %{x}<br>${yLabel}: %{y}<br>Studies: %{z}<extra></extra>`,
      },
    ];

    const layout: PlotlyLayout = {
      ...baseLayout(title, isDark),
      height: 640,
      margin: { t: 48, r: 16, b: 40, l: 16 },
      scene: scene3d({ xaxis: { title: xLabel }, yaxis: { title: yLabel }, zaxis: { title: 'Studies' } }, colors),
      annotations: [chartNote('Height shows how many studies share two scores. The slopes between whole numbers only connect the points.', colors.muted)],
    };

    const csvRows: Record<string, unknown>[] = [];
    gridY.forEach((y, yi) => gridX.forEach((x, xi) => csvRows.push({ [xLabel]: x, [yLabel]: y, studies: zGrid[yi][xi] })));

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // TERNARY (with 2D fallback!)
  if (chart.id === 'ternary') {
    const colA = effectiveXKey && isNumeric(xField) ? effectiveXKey : 'canDoShare';
    const colB = effectiveYKey && isNumeric(yField) ? effectiveYKey : 'testedShare';
    const colC = effectiveZKey && isNumeric(zField) ? effectiveZKey : 'safeShare';
    const groupKeyTernary = effectiveColor && !isNumeric(getFieldByKey(effectiveColor)) ? effectiveColor : null;
    const groups = groupKeyTernary
      ? sortCategories([...new Set(filtered.map((s) => showVal(s[groupKeyTernary])))], groupKeyTernary)
      : ['Studies'];

    const csvRows: Record<string, unknown>[] = [];
    const traces: PlotlyTrace[] = groups.map((g, gi) => {
      const aArr: number[] = [];
      const bArr: number[] = [];
      const cArr: number[] = [];
      const texts: string[] = [];
      const cds: number[] = [];
      for (const s of filtered) {
        if (groupKeyTernary && showVal(s[groupKeyTernary]) !== g) continue;
        const va = getNumericValue(s, colA) ?? 0;
        const vb = getNumericValue(s, colB) ?? 0;
        const vc = getNumericValue(s, colC) ?? 0;
        const sum = va + vb + vc;
        // Avoid plotting zero-sum invisible point on ternary by placing near small epsilon if all zero
        aArr.push(sum === 0 ? 0.33 : va);
        bArr.push(sum === 0 ? 0.33 : vb);
        cArr.push(sum === 0 ? 0.34 : vc);
        texts.push(s.cite);
        cds.push(s.id);
        csvRows.push({
          id: s.id,
          cite: s.cite,
          [xLabel]: roundVal(va, 3),
          [yLabel]: roundVal(vb, 3),
          [zLabel]: roundVal(vc, 3),
        });
      }

      if (state.view2d) {
        return {
          type: 'scatter',
          mode: 'markers',
          name: g,
          x: aArr,
          y: bArr,
          text: texts,
          customdata: cds,
          marker: {
            size: 9,
            color: groupKeyTernary ? colorForGroup(g, gi, isDark) : cArr,
            colorscale: groupKeyTernary ? undefined : isDark ? DARK_BLUES : LIGHT_BLUES,
            showscale: !groupKeyTernary,
            opacity: 0.85,
            line: { color: colors.paper, width: 1 },
          },
          hovertemplate: `<b>%{text}</b><br>${xLabel}: %{x:.2f}<br>${yLabel}: %{y:.2f}<extra>${g}</extra>`,
        };
      }

      return {
        type: 'scatterternary',
        mode: 'markers',
        name: g,
        a: aArr,
        b: bArr,
        c: cArr,
        text: texts,
        customdata: cds,
        marker: {
          size: 8,
          color: colorForGroup(g, gi, isDark),
          opacity: 0.78,
          line: { color: colors.paper, width: 0.8 },
        },
        hovertemplate: `<b>%{text}</b><br>${xLabel}: %{a:.2f}<br>${yLabel}: %{b:.2f}<br>${zLabel}: %{c:.2f}<extra>${g}</extra>`,
      };
    });

    const layout: PlotlyLayout = state.view2d
      ? {
          ...baseLayout(`${title} (2D view)`, isDark),
          xaxis: { title: { text: xLabel, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid },
          yaxis: { title: { text: yLabel, font: { color: colors.muted } }, tickfont: { color: colors.muted }, gridcolor: colors.grid },
          showlegend: Boolean(groupKeyTernary),
        }
      : {
          ...baseLayout(title, isDark),
          margin: { t: 56, r: 32, b: 48, l: 32 },
          ternary: {
            sum: 1,
            bgcolor: colors.plot,
            aaxis: { title: { text: xLabel, font: { color: colors.canDo } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, min: 0 },
            baxis: { title: { text: yLabel, font: { color: colors.tested } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, min: 0 },
            caxis: { title: { text: zLabel, font: { color: colors.safe } }, tickfont: { color: colors.muted }, gridcolor: colors.grid, min: 0 },
          },
          showlegend: Boolean(groupKeyTernary),
        };

    return { engine: 'plotly', traces, layout, csvRows, ...commonMeta };
  }

  // Fallback simple bar chart if any unexpected id appears
  const { cells, xOrder } = aggregate(filtered, xKey, null, null);
  return {
    engine: 'plotly',
    traces: [
      {
        type: 'bar',
        x: xOrder,
        y: xOrder.map((x) => cells.get(JSON.stringify([x, 'Studies']))?.ids.size ?? 0),
        customdata: xOrder.map((x) => uniqueSorted([...(cells.get(JSON.stringify([x, 'Studies']))?.ids ?? [])])),
        marker: { color: colors.canDo },
      },
    ],
    layout: baseLayout(title, isDark),
    csvRows: xOrder.map((x) => ({ [xLabel]: x, studies: cells.get(JSON.stringify([x, 'Studies']))?.ids.size ?? 0 })),
    ...commonMeta,
  };
}

/** Serialize BuilderState into URL query string parameters for Copy Link. */
export function encodeBuilderParams(state: BuilderState): string {
  const params = new URLSearchParams();
  params.set('bchart', state.chart);
  if (state.x) params.set('bx', state.x);
  if (state.y) params.set('by', state.y);
  if (state.z) params.set('bz', state.z);
  if (state.color) params.set('bc', state.color);
  if (state.multiCols.length > 0) params.set('bm', state.multiCols.join(','));
  if (state.filters.task) params.set('btask', state.filters.task);
  if (state.filters.year) params.set('byear', state.filters.year);
  if (state.filters.design) params.set('bdesign', state.filters.design);
  if (state.filters.ids?.length) params.set('ids', state.filters.ids.join(','));
  if (state.norm !== 'count') params.set('bnorm', state.norm);
  if (!state.logEval) params.set('blog', '0');
  if (state.view2d) params.set('b2d', '1');
  return params.toString();
}

/** Decode BuilderState from window.location.search or hash query string. Returns null when absent. */
export function decodeBuilderParams(search: string, hash = ''): BuilderState | null {
  let raw = '';
  if (search && search.includes('bchart=')) {
    raw = search.startsWith('?') ? search.slice(1) : search;
  } else if (hash && hash.includes('?')) {
    raw = hash.slice(hash.indexOf('?') + 1);
  }
  if (!raw) return null;

  const params = new URLSearchParams(raw);
  const chart = params.get('bchart');
  if (!chart || !getChartType(chart)) return null;

  const { ids } = parseStudyIds(raw);
  const validFieldOrNull = (v: string | null) => (v && getFieldByKey(v) ? v : null);
  const multiRaw = params.get('bm');
  const multiCols = multiRaw
    ? multiRaw.split(',').map((k) => k.trim()).filter((k) => Boolean(getFieldByKey(k)))
    : [];

  return {
    chart,
    x: validFieldOrNull(params.get('bx')),
    y: validFieldOrNull(params.get('by')),
    z: validFieldOrNull(params.get('bz')),
    color: validFieldOrNull(params.get('bc')),
    multiCols,
    filters: {
      task: params.get('btask') ?? '',
      year: params.get('byear') ?? '',
      design: params.get('bdesign') ?? '',
      ...(ids.length > 0 && { ids }),
    },
    norm: params.get('bnorm') === 'percent' ? 'percent' : 'count',
    logEval: params.get('blog') !== '0',
    view2d: params.get('b2d') === '1',
  };
}

/** Build a CSV string from an array of flat records. */
export function csvFromRows(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [
    headers.map(esc).join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(',')),
  ].join('\n');
}
