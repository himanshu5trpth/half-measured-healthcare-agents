import { describe, expect, it } from 'vitest';
import studiesRaw from '../data/studies.json';
import starterQuestionsRaw from '../content-in/starter_questions.json';
import type { Study } from './studies';
import {
  buildChartSpec,
  chartTypes,
  checkChartFit,
  csvFromRows,
  decodeBuilderParams,
  DEFAULT_BUILDER_STATE,
  encodeBuilderParams,
  fitNarrow,
  getFieldByKey,
  getPlottableFields,
  suggestDefaultColumns,
  type BuilderState,
} from './builder';

const studies = studiesRaw as Study[];
const starterQuestions = starterQuestionsRaw as {
  question: string;
  chart: string;
  x: string | null;
  y: string | null;
  z: string | null;
}[];

describe('builder engine', () => {
  it('exposes exact 70 plottable fields and 42 chart types', () => {
    const plottable = getPlottableFields();
    expect(plottable).toHaveLength(70);
    expect(plottable.every((f) => ['cat', 'multi', 'bool', 'num'].includes(f.type))).toBe(true);
    expect(chartTypes).toHaveLength(42);
  });

  it('builds valid non-empty specs for all 10 starter questions', () => {
    expect(starterQuestions).toHaveLength(10);
    for (const q of starterQuestions) {
      const state: BuilderState = {
        ...DEFAULT_BUILDER_STATE,
        chart: q.chart,
        x: q.x,
        y: q.y,
        z: q.z,
        color: q.z && q.chart !== 'ternary' && q.chart !== 'scatter3d' ? q.z : null,
        multiCols: [],
        norm: q.chart === 'stacked100' ? 'percent' : 'count',
        logEval: true,
        view2d: false,
      };
      const spec = buildChartSpec(studies, state, false, 'concise');
      expect(spec.engine).toBe('plotly');
      expect(spec.traces && spec.traces.length > 0).toBe(true);
      expect(spec.csvRows.length).toBeGreaterThan(0);
    }
  });

  it('builds valid non-empty specs for all 42 chart types using suggested columns', () => {
    for (const ct of chartTypes) {
      const patch = suggestDefaultColumns(ct.id);
      const state: BuilderState = {
        ...DEFAULT_BUILDER_STATE,
        ...patch,
        chart: ct.id,
        filters: { task: '', year: '', design: '' },
      };
      const spec = buildChartSpec(studies, state, false, 'concise');
      if (spec.engine === 'plotly') {
        expect(spec.traces && spec.traces.length > 0, `${ct.id} traces`).toBe(true);
      } else if (spec.engine === 'waffle') {
        expect(spec.waffle?.squares.length, 'waffle squares').toBe(147);
      } else if (spec.engine === 'upset') {
        expect(spec.upset?.sets.length, 'upset sets').toBeGreaterThanOrEqual(3);
        expect(spec.upset?.combos.length, 'upset combos').toBeGreaterThan(0);
      }
      expect(spec.csvRows.length, `${ct.id} csvRows`).toBeGreaterThan(0);
    }
  });

  it('supports 2D fallback for all five 3D chart types', () => {
    for (const id of ['scatter3d', 'bubble3d', 'bar3d', 'surface', 'ternary']) {
      const patch = suggestDefaultColumns(id);
      const state: BuilderState = {
        ...DEFAULT_BUILDER_STATE,
        ...patch,
        chart: id,
        view2d: true,
      };
      const spec = buildChartSpec(studies, state, true, 'verbose');
      expect(spec.is3d).toBe(true);
      expect(spec.traces && spec.traces.length > 0).toBe(true);
      const firstType = String(spec.traces![0].type);
      expect(['scatter3d', 'mesh3d', 'surface', 'scatterternary']).not.toContain(firstType);
    }
  });

  it('auto-colors by evalUnit when evalSize is plotted without evalUnit', () => {
    const state: BuilderState = {
      ...DEFAULT_BUILDER_STATE,
      chart: 'strip',
      x: 'task',
      y: 'evalSize',
      z: 'design',
      color: 'design',
    };
    const spec = buildChartSpec(studies, state, false, 'concise');
    expect(spec.evalUnitAutoColor).toBe(true);
    expect(spec.effectiveColor).toBe('evalUnit');

    const withUnit: BuilderState = { ...state, x: 'evalUnit' };
    const specWithUnit = buildChartSpec(studies, withUnit, false, 'concise');
    expect(specWithUnit.evalUnitAutoColor).toBe(false);
  });

  it('flags multi-column charts so UI warns sums can exceed 147', () => {
    const state: BuilderState = {
      ...DEFAULT_BUILDER_STATE,
      chart: 'barh',
      x: 'inputs',
      y: null,
      z: null,
      color: null,
    };
    const spec = buildChartSpec(studies, state, false, 'concise');
    expect(spec.multiNote).toBe(true);
  });

  it('round-trips builder state identically via URL parameters', () => {
    const original: BuilderState = {
      chart: 'scatter3d',
      x: 'capabilityScore',
      y: 'assuranceScore',
      z: 'blueprintParts',
      color: 'task',
      multiCols: ['planning', 'memory', 'tools'],
      filters: { task: 'Diagnosis', year: '2025', design: 'Multi-agent' },
      norm: 'percent',
      logEval: false,
      view2d: true,
    };
    const qs = encodeBuilderParams(original);
    const decoded = decodeBuilderParams(`?${qs}`, '#builder');
    expect(decoded).toEqual(original);
  });

  it('returns ok: false with a one-sentence reason for incompatible chart types', () => {
    const res = checkChartFit(
      'scatter',
      getFieldByKey('task') ?? null,
      getFieldByKey('design') ?? null,
      null,
      []
    );
    expect(res.ok).toBe(false);
    expect(res.reason.length).toBeGreaterThan(8);

    const mapRes = checkChartFit('map', getFieldByKey('task') ?? null, null, null, []);
    expect(mapRes.ok).toBe(false);
    expect(mapRes.reason).toContain('Countries');
  });

  it('generates RFC-4180 CSV output', () => {
    const csv = csvFromRows([
      { name: 'Alpha, Beta', count: 10 },
      { name: 'Gamma', count: 5 },
    ]);
    expect(csv).toBe('name,count\n"Alpha, Beta",10\nGamma,5');
  });

  it('draws only the studies of a link with ?ids=, and ignores numbers outside the review', () => {
    const state = decodeBuilderParams('?bchart=barh&bx=task&ids=30,82,149,144,abc')!;
    expect(state.filters.ids).toEqual([30, 82, 149]);
    expect(buildChartSpec(studies, state, false, 'concise').includedIds.length).toBe(3);
    expect(decodeBuilderParams(`?${encodeBuilderParams(state)}`)).toEqual(state);
  });

  it('includes Hong Kong and Singapore in map country summaries', () => {
    const spec = buildChartSpec(
      studies,
      { ...DEFAULT_BUILDER_STATE, chart: 'map', x: 'countries', y: null, z: null, color: null },
      false,
      'concise'
    );
    expect(spec.countries?.length).toBe(35);
    const hk = spec.countries?.find((c) => c.country === 'Hong Kong');
    const sg = spec.countries?.find((c) => c.country === 'Singapore');
    expect(hk?.noPolygon).toBe(true);
    expect(sg?.noPolygon).toBe(true);
  });
});

describe('3D and many-column graphs', () => {
  const base = { ...DEFAULT_BUILDER_STATE, x: 'capabilityScore', y: 'assuranceScore', z: 'blueprintParts', multiCols: [] };

  it('shifts points by less than half a score and keeps the true values in the text', () => {
    const spec = buildChartSpec(studies, { ...base, chart: 'scatter3d', color: 'task' }, false, 'verbose');
    const xs = (spec.traces as any[]).flatMap((t) => t.x);
    expect(xs.length).toBe(147);
    for (const t of spec.traces as any[]) {
      t.x.forEach((x: number, i: number) => {
        expect(t.text[i]).toContain(`Capability score: ${Math.round(x)}<br>`);
      });
    }
  });

  it('breaks notes for a phone and leaves a wide screen alone', () => {
    const spec = buildChartSpec(studies, { ...base, chart: 'surface' }, false, 'concise') as any;
    expect(fitNarrow(spec, 1200)).toBe(spec);
    expect((fitNarrow(spec, 340).layout as any).annotations[0].text).toContain('<br>');
  });
});
