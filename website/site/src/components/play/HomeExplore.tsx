import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BarChart3, RotateCcw, X } from 'lucide-react';
import starterQuestionsRaw from '../../content-in/starter_questions.json';
import fieldsRaw from '../../data/fields.json';
import { withBase } from '../../lib/base';
import { useMode, type Mode } from '../../lib/mode';
import type { BuilderState, BuiltChartSpec, PlotlyTrace } from '../../lib/builder';
import type { Field, Study } from '../../lib/studies';
import ModeSwitch from '../ModeSwitch';

interface StarterQuestion {
  question: string;
  chart: string;
  x: string | null;
  y: string | null;
  z: string | null;
}

interface ChartOption {
  id: string;
  label: string;
}

const starterQuestions = starterQuestionsRaw as StarterQuestion[];
const PLOTTABLE_TYPES = new Set(['cat', 'multi', 'bool', 'num']);
const plottableFields: Field[] = (fieldsRaw as Field[]).filter((f) => PLOTTABLE_TYPES.has(f.type));
const fieldByKey = new Map<string, Field>(plottableFields.map((f) => [f.key, f]));

const POPULAR_CHARTS: ChartOption[] = [
  { id: 'stacked100', label: 'Stacked bars to 100%' },
  { id: 'grouped', label: 'Grouped bars' },
  { id: 'stacked', label: 'Stacked bars' },
  { id: 'bar', label: 'Bar chart' },
  { id: 'barh', label: 'Horizontal bars' },
  { id: 'heatmap', label: 'Heatmap' },
  { id: 'map', label: 'World map' },
  { id: 'scatter', label: 'Scatter' },
  { id: 'box', label: 'Box plot' },
  { id: 'violin', label: 'Violin' },
  { id: 'strip', label: 'One dot for each study' },
  { id: 'sunburst', label: 'Sunburst' },
  { id: 'treemap', label: 'Treemap' },
  { id: 'donut', label: 'Donut' },
  { id: 'sankey', label: 'Flow' },
  { id: 'ternary', label: 'Triangle' },
  { id: 'scatter3d', label: '3D scatter' },
];

const TASKS: Array<{ name: string; count: number }> = [
  { name: 'Diagnosis', count: 41 },
  { name: 'Documentation', count: 14 },
  { name: 'Patient engagement', count: 22 },
  { name: 'Question answering', count: 16 },
  { name: 'Research', count: 10 },
  { name: 'Risk prediction', count: 15 },
  { name: 'Treatment planning', count: 13 },
  { name: 'Workflow', count: 16 },
];

const NORM_CAPABLE_CHARTS = new Set([
  'bar',
  'barh',
  'grouped',
  'stacked',
  'stacked100',
]);

function isCatField(field: Field | undefined | null): boolean {
  if (!field) return false;
  return field.type === 'cat' || field.type === 'bool' || field.type === 'multi';
}

function isSingleCatField(field: Field | undefined | null): boolean {
  if (!field) return false;
  return field.type === 'cat' || field.type === 'bool';
}

function isNumField(field: Field | undefined | null): boolean {
  if (!field) return false;
  return field.type === 'num';
}

function fieldLabel(field: Field | undefined | null, mode: Mode): string {
  if (!field) return '';
  return mode === 'verbose' ? field.label : field.simple;
}

function questionToBuilderState(q: StarterQuestion, taskFilter = ''): BuilderState {
  const usesColor =
    q.z !== null &&
    q.chart !== 'ternary' &&
    q.chart !== 'scatter3d';
  return {
    chart: q.chart,
    x: q.x,
    y: q.y,
    z: q.z,
    color: usesColor ? q.z : q.chart === 'scatter3d' ? 'task' : q.chart === 'ternary' ? 'design' : null,
    multiCols: q.chart === 'sankey' ? ['task', 'autonomy', 'evidence'] : [],
    filters: { task: taskFilter, year: '', design: '' },
    norm: q.chart === 'stacked100' ? 'percent' : 'count',
    logEval: true,
    view2d: false,
  };
}

function defaultStateForChart(chartId: string, filters: BuilderState['filters']): BuilderState {
  const base: BuilderState = {
    chart: chartId,
    x: 'task',
    y: null,
    z: null,
    color: null,
    multiCols: [],
    filters,
    norm: chartId === 'stacked100' ? 'percent' : 'count',
    logEval: true,
    view2d: false,
  };

  switch (chartId) {
    case 'bar':
      return { ...base, x: 'task' };
    case 'barh':
      return { ...base, x: 'domain' };
    case 'grouped':
      return { ...base, x: 'autonomy', z: 'pathToHuman', color: 'pathToHuman' };
    case 'stacked':
      return { ...base, x: 'year', z: 'design', color: 'design' };
    case 'stacked100':
      return { ...base, x: 'task', z: 'evidence', color: 'evidence', norm: 'percent' };
    case 'heatmap':
      return { ...base, x: 'task', y: 'evidence' };
    case 'map':
      return { ...base, x: 'countries' };
    case 'scatter':
      return { ...base, x: 'capabilityScore', y: 'assuranceScore', z: 'task', color: 'task' };
    case 'box':
      return { ...base, x: 'task', y: 'blueprintParts' };
    case 'violin':
      return { ...base, x: 'design', y: 'capabilityScore' };
    case 'strip':
      return { ...base, x: 'evalUnit', y: 'evalSize', z: 'design', color: 'design' };
    case 'sunburst':
      return { ...base, x: 'design', z: 'evidence', color: 'evidence' };
    case 'treemap':
      return { ...base, x: 'task', z: 'evidence', color: 'evidence' };
    case 'donut':
      return { ...base, x: 'evidence' };
    case 'sankey':
      return { ...base, x: 'task', z: 'autonomy', multiCols: ['task', 'autonomy', 'evidence'] };
    case 'ternary':
      return { ...base, x: 'canDoShare', y: 'testedShare', z: 'safeShare', color: 'design' };
    case 'scatter3d':
      return { ...base, x: 'capabilityScore', y: 'assuranceScore', z: 'blueprintParts', color: 'task' };
    default:
      return base;
  }
}

function adaptChartSelection(prev: BuilderState, nextChartId: string): BuilderState {
  const xf = prev.x ? fieldByKey.get(prev.x) : null;
  const yf = prev.y ? fieldByKey.get(prev.y) : null;
  const zf = prev.z ? fieldByKey.get(prev.z) : null;

  if (nextChartId === 'map') {
    return defaultStateForChart('map', prev.filters);
  }
  if (nextChartId === 'sankey') {
    const first = isSingleCatField(xf) ? prev.x! : 'task';
    const candidateSecond = isSingleCatField(zf)
      ? prev.z!
      : isSingleCatField(yf)
        ? prev.y!
        : first === 'autonomy'
          ? 'evidence'
          : 'autonomy';
    const third = first !== 'evidence' && candidateSecond !== 'evidence' ? 'evidence' : 'design';
    return {
      ...prev,
      chart: 'sankey',
      x: first,
      y: null,
      z: candidateSecond,
      color: null,
      multiCols: [first, candidateSecond, third],
    };
  }
  if (nextChartId === 'ternary' || nextChartId === 'scatter3d') {
    if (isNumField(xf) && isNumField(yf) && isNumField(zf)) {
      return { ...prev, chart: nextChartId };
    }
    return defaultStateForChart(nextChartId, prev.filters);
  }
  if (nextChartId === 'scatter') {
    if (isNumField(xf) && isNumField(yf)) {
      const catGroup = isCatField(zf) ? prev.z : 'task';
      return { ...prev, chart: 'scatter', z: catGroup, color: catGroup };
    }
    return defaultStateForChart('scatter', prev.filters);
  }
  if (nextChartId === 'box' || nextChartId === 'violin' || nextChartId === 'strip') {
    if (isCatField(xf) && prev.x !== 'countries' && isNumField(yf)) {
      return { ...prev, chart: nextChartId };
    }
    if (isCatField(xf) && prev.x !== 'countries') {
      const def = defaultStateForChart(nextChartId, prev.filters);
      return { ...def, x: prev.x };
    }
    return defaultStateForChart(nextChartId, prev.filters);
  }
  if (nextChartId === 'heatmap') {
    const colX = isCatField(xf) && prev.x !== 'countries' ? prev.x! : 'task';
    const colY = isCatField(yf)
      ? prev.y!
      : isCatField(zf)
        ? prev.z!
        : colX === 'evidence'
          ? 'design'
          : 'evidence';
    return {
      ...prev,
      chart: 'heatmap',
      x: colX,
      y: colY,
      z: null,
      color: null,
      multiCols: [],
    };
  }
  if (nextChartId === 'grouped' || nextChartId === 'stacked' || nextChartId === 'stacked100') {
    const colX = isCatField(xf) && prev.x !== 'countries' ? prev.x! : 'task';
    const colZ = isCatField(zf)
      ? prev.z!
      : isCatField(yf)
        ? prev.y!
        : colX === 'evidence'
          ? 'design'
          : 'evidence';
    return {
      ...prev,
      chart: nextChartId,
      x: colX,
      y: null,
      z: colZ,
      color: colZ,
      multiCols: [],
      norm: nextChartId === 'stacked100' ? 'percent' : prev.norm,
    };
  }
  if (nextChartId === 'sunburst' || nextChartId === 'treemap') {
    const colX = isCatField(xf) && prev.x !== 'countries' ? prev.x! : 'task';
    const colZ = isCatField(zf) ? prev.z : isCatField(yf) ? prev.y : 'evidence';
    return {
      ...prev,
      chart: nextChartId,
      x: colX,
      y: null,
      z: colZ,
      color: colZ,
      multiCols: [],
    };
  }
  if (nextChartId === 'donut') {
    const colX = isCatField(xf) && prev.x !== 'countries' ? prev.x! : 'evidence';
    return {
      ...prev,
      chart: 'donut',
      x: colX,
      y: null,
      z: null,
      color: null,
      multiCols: [],
    };
  }
  if (nextChartId === 'bar' || nextChartId === 'barh') {
    if (isCatField(xf)) {
      const keepNumY = isNumField(yf) ? prev.y : null;
      const keepCatZ = !keepNumY && isCatField(zf) ? prev.z : null;
      return {
        ...prev,
        chart: nextChartId,
        y: keepNumY,
        z: keepCatZ,
        color: keepCatZ,
        multiCols: [],
      };
    }
    return defaultStateForChart(nextChartId, prev.filters);
  }

  return defaultStateForChart(nextChartId, prev.filters);
}

function useThemeDark(): { isDark: boolean; themeReady: boolean } {
  const [theme, setTheme] = useState<{ isDark: boolean; themeReady: boolean }>({
    isDark: false,
    themeReady: false,
  });

  const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

  useIsoLayoutEffect(() => {
    const sync = () =>
      setTheme({
        isDark: document.documentElement.dataset.theme === 'dark',
        themeReady: true,
      });
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    window.addEventListener('hm-theme-change', sync);
    return () => {
      obs.disconnect();
      window.removeEventListener('hm-theme-change', sync);
    };
  }, []);

  return theme;
}

function extractIdsFromPlotClick(ev: any): number[] {
  const pt = ev?.points?.[0];
  if (!pt) return [];
  const cd = pt.customdata;
  if (Array.isArray(cd)) {
    return cd.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  }
  if (typeof cd === 'number' && Number.isFinite(cd)) {
    return [cd];
  }
  if (Array.isArray(pt.pointNumbers) && Array.isArray(pt.data?.customdata)) {
    return pt.pointNumbers
      .map((idx: number) => Number(pt.data.customdata[idx]))
      .filter((n: number) => Number.isFinite(n));
  }
  return [];
}

function extractLabelFromPlotClick(ev: any): string {
  const pt = ev?.points?.[0];
  if (!pt) return 'Selected studies';
  if (pt.source?.label && pt.target?.label) {
    return `${pt.source.label} to ${pt.target.label}`;
  }
  const parts = [pt.label, pt.text, pt.x, pt.y].filter(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
  if (parts.length >= 2 && pt.data?.type === 'heatmap') {
    return `${pt.x} and ${pt.y}`;
  }
  return parts.length > 0 ? String(parts[0]) : 'Selected studies';
}

interface LoadedRuntime {
  studies: Study[];
  studiesById: Map<number, Study>;
  openStudyCard: (id: number) => void;
  buildChartSpec: (
    allStudies: Study[],
    state: BuilderState,
    isDark?: boolean,
    mode?: Mode
  ) => BuiltChartSpec;
  suggestDefaultColumns: (chartId: string) => Partial<BuilderState>;
  checkChartFit: (
    chartOrId: string,
    xField: Field | null,
    yField: Field | null,
    zField: Field | null,
    multiCols?: string[]
  ) => { ok: boolean; reason: string };
  Plotly: any;
}

export default function HomeExplore() {
  const [mode] = useMode();
  const { isDark, themeReady } = useThemeDark();

  const [hasSelection, setHasSelection] = useState(false);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number | null>(null);
  const [state, setState] = useState<BuilderState>(() =>
    questionToBuilderState(starterQuestions[0])
  );
  const [shouldLoad, setShouldLoad] = useState(false);
  const [runtime, setRuntime] = useState<LoadedRuntime | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<{ title: string; ids: number[] } | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const lastThemeRef = useRef<boolean | null>(null);

  const groupedFields = useMemo(() => {
    const groups = new Map<string, Field[]>();
    for (const field of plottableFields) {
      const list = groups.get(field.group) ?? [];
      list.push(field);
      groups.set(field.group, list);
    }
    return [...groups.entries()].map(([group, fields]) => ({ group, fields }));
  }, []);

  const requestLoad = useCallback(() => {
    setHasSelection(true);
    setShouldLoad(true);
  }, []);

  useEffect(() => {
    if (!shouldLoad || runtime) return;
    let cancelled = false;

    Promise.all([
      import('../../data/studies.json'),
      import('../../lib/builder'),
      import('../../lib/plotly'),
      import('../../lib/studies'),
    ])
      .then(async ([studiesJsonMod, builderMod, plotlyHelperMod, studiesMod]) => {
        const P = await plotlyHelperMod.loadPlotly();
        if (cancelled) return;
        const loadedStudies = ((studiesJsonMod as any).default ?? studiesJsonMod) as Study[];
        setRuntime({
          studies: loadedStudies,
          studiesById: new Map(loadedStudies.map((s) => [s.id, s])),
          openStudyCard: studiesMod.openStudyCard,
          buildChartSpec: builderMod.buildChartSpec,
          suggestDefaultColumns: builderMod.suggestDefaultColumns,
          checkChartFit: builderMod.checkChartFit,
          Plotly: P,
        });
        setLoadError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Could not load the interactive chart module. Open the Results page to explore all graphs.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [shouldLoad, runtime]);

  const spec = useMemo<BuiltChartSpec | null>(() => {
    if (!runtime) return null;
    const xf = state.x ? fieldByKey.get(state.x) ?? null : null;
    const yf = state.y ? fieldByKey.get(state.y) ?? null : null;
    const zf = state.z ? fieldByKey.get(state.z) ?? null : null;
    const fit = runtime.checkChartFit(state.chart, xf, yf, zf, state.multiCols);
    const effectiveState = fit.ok
      ? state
      : {
          ...state,
          ...runtime.suggestDefaultColumns(state.chart),
          chart: state.chart,
          filters: state.filters,
        };
    return runtime.buildChartSpec(runtime.studies, effectiveState, isDark, mode);
  }, [runtime, state, isDark, mode]);

  // Render Plotly with stamped explicit high-contrast hoverlabel on every trace
  useEffect(() => {
    const el = plotRef.current;
    if (!hasSelection || !themeReady || !runtime || !spec || !el || spec.engine !== 'plotly' || !spec.traces || !spec.layout) {
      return;
    }
    const P = runtime.Plotly;
    if (lastThemeRef.current !== null && lastThemeRef.current !== isDark) {
      try {
        P.purge(el);
      } catch {
        // Safe cleanup before theme rebuild
      }
    }
    lastThemeRef.current = isDark;
    const hoverlabel = {
      bgcolor: isDark ? '#0F1B2D' : '#FFFFFF',
      bordercolor: isDark ? '#EDF3FA' : '#0E1A2B',
      font: {
        family: 'Segoe UI, Arial, sans-serif',
        size: 12.5,
        color: isDark ? '#EDF3FA' : '#0E1A2B',
      },
      align: 'left' as const,
    };

    const stampedTraces: PlotlyTrace[] = spec.traces.map((trace) => {
      const copy: Record<string, any> = {
        ...trace,
        hoverlabel,
      };
      if (copy.type === 'sankey') {
        if (copy.node) copy.node = { ...copy.node, hoverlabel };
        if (copy.link) copy.link = { ...copy.link, hoverlabel };
      }
      return copy;
    });

    const stampedLayout: Record<string, unknown> = {
      ...spec.layout,
      hoverlabel,
    };

    const config = {
      responsive: true,
      displaylogo: false,
      displayModeBar: 'hover',
      topojsonURL: withBase('geo/'),
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'sendDataToCloud', 'toImage'],
    };

    P.react(el, stampedTraces, stampedLayout, config);

    let alive = true;
    let detachTooltip: (() => void) | null = null;
    void import('../../lib/plotlyTooltip').then((mod) => {
      if (alive && el) {
        detachTooltip = mod.attachHtmlTooltip(el);
      }
    });

    const handleClick = (ev: any) => {
      const ids = extractIdsFromPlotClick(ev);
      if (ids.length === 1) {
        setSelectedGroup(null);
        runtime.openStudyCard(ids[0]);
      } else if (ids.length > 1) {
        setSelectedGroup({
          title: extractLabelFromPlotClick(ev),
          ids: [...new Set(ids)],
        });
      }
    };

    if (typeof (el as any).on === 'function') {
      (el as any).on('plotly_click', handleClick);
    }

    return () => {
      alive = false;
      if (detachTooltip) {
        detachTooltip();
        detachTooltip = null;
      }
      if (typeof (el as any).removeAllListeners === 'function') {
        (el as any).removeAllListeners('plotly_click');
      }
    };
  }, [hasSelection, themeReady, runtime, spec, isDark]);

  useEffect(() => {
    const el = plotRef.current;
    return () => {
      if (el && runtime?.Plotly?.purge) {
        runtime.Plotly.purge(el);
      }
    };
  }, [runtime]);

  const handleQuestionChange = (val: string) => {
    setSelectedGroup(null);
    if (!val) {
      setHasSelection(false);
      setActiveQuestionIdx(null);
      return;
    }
    requestLoad();
    if (val === 'custom') {
      setActiveQuestionIdx(null);
      return;
    }
    const idx = Number(val);
    if (Number.isFinite(idx) && starterQuestions[idx]) {
      setActiveQuestionIdx(idx);
      setState((prev) => questionToBuilderState(starterQuestions[idx], prev.filters.task));
    }
  };

  const handleChartChange = (nextChartId: string) => {
    if (!nextChartId) {
      setHasSelection(false);
      setActiveQuestionIdx(null);
      setSelectedGroup(null);
      return;
    }
    requestLoad();
    setSelectedGroup(null);
    setActiveQuestionIdx(null);
    setState((prev) => {
      if (runtime) {
        const xf = prev.x ? fieldByKey.get(prev.x) ?? null : null;
        const yf = prev.y ? fieldByKey.get(prev.y) ?? null : null;
        const zf = prev.z ? fieldByKey.get(prev.z) ?? null : null;
        const adapted = adaptChartSelection(prev, nextChartId);
        const axf = adapted.x ? fieldByKey.get(adapted.x) ?? null : null;
        const ayf = adapted.y ? fieldByKey.get(adapted.y) ?? null : null;
        const azf = adapted.z ? fieldByKey.get(adapted.z) ?? null : null;
        const fit = runtime.checkChartFit(nextChartId, axf, ayf, azf, adapted.multiCols);
        if (fit.ok) return adapted;
        if (runtime.checkChartFit(nextChartId, xf, yf, zf, prev.multiCols).ok) {
          return { ...prev, chart: nextChartId };
        }
        return {
          ...prev,
          ...runtime.suggestDefaultColumns(nextChartId),
          chart: nextChartId,
          filters: prev.filters,
        };
      }
      return adaptChartSelection(prev, nextChartId);
    });
  };

  const handleXChange = (nextXKey: string) => {
    requestLoad();
    setSelectedGroup(null);
    setActiveQuestionIdx(null);
    const nextX = fieldByKey.get(nextXKey);
    if (!nextX) return;

    setState((prev) => {
      const prevY = prev.y ? fieldByKey.get(prev.y) : null;
      const prevZ = prev.z ? fieldByKey.get(prev.z) : null;

      if (prev.chart === 'map') {
        if (nextXKey === 'countries') return { ...prev, x: 'countries' };
        return { ...prev, chart: 'barh', x: nextXKey, y: null, z: null, color: null };
      }

      if (prev.chart === 'sankey') {
        if (isSingleCatField(nextX)) {
          const rest = (prev.multiCols.length >= 2 ? prev.multiCols.slice(1) : ['autonomy', 'evidence']).filter(
            (k) => k !== nextXKey
          );
          const second = rest[0] ?? (nextXKey === 'autonomy' ? 'evidence' : 'autonomy');
          const third = rest[1] ?? (nextXKey !== 'evidence' && second !== 'evidence' ? 'evidence' : 'design');
          return {
            ...prev,
            x: nextXKey,
            z: second,
            multiCols: [nextXKey, second, third],
          };
        }
        if (isNumField(nextX)) {
          const otherY = nextXKey === 'assuranceScore' ? 'capabilityScore' : 'assuranceScore';
          return {
            ...prev,
            chart: 'scatter',
            x: nextXKey,
            y: otherY,
            z: 'task',
            color: 'task',
            multiCols: [],
          };
        }
        return {
          ...prev,
          chart: 'barh',
          x: nextXKey,
          y: null,
          z: null,
          color: null,
          multiCols: [],
        };
      }

      if (isNumField(nextX)) {
        if (prev.chart === 'scatter' || prev.chart === 'ternary' || prev.chart === 'scatter3d') {
          return { ...prev, x: nextXKey };
        }
        const numY = isNumField(prevY)
          ? prev.y!
          : nextXKey === 'assuranceScore'
            ? 'capabilityScore'
            : 'assuranceScore';
        const catColor = isCatField(prevZ) ? prev.z : 'task';
        return {
          ...prev,
          chart: 'scatter',
          x: nextXKey,
          y: numY,
          z: catColor,
          color: catColor,
          multiCols: [],
        };
      }

      // nextX is category, multi, or bool
      if (prev.chart === 'scatter' || prev.chart === 'ternary' || prev.chart === 'scatter3d') {
        const numY = isNumField(prevY) ? prev.y! : 'assuranceScore';
        return {
          ...prev,
          chart: 'box',
          x: nextXKey,
          y: numY,
          z: null,
          color: null,
          multiCols: [],
        };
      }

      return { ...prev, x: nextXKey };
    });
  };

  const handleSecondChange = (secondKey: string) => {
    requestLoad();
    setSelectedGroup(null);
    setActiveQuestionIdx(null);

    setState((prev) => {
      const prevX = prev.x ? fieldByKey.get(prev.x) : null;

      if (!secondKey) {
        // Count of studies
        const catX = isCatField(prevX) && prev.chart !== 'map' ? prev.x! : 'task';
        const singleColCharts = new Set(['bar', 'barh', 'donut', 'map']);
        const nextChart = singleColCharts.has(prev.chart) ? prev.chart : 'bar';
        return {
          ...prev,
          chart: nextChart,
          x: nextChart === 'map' ? 'countries' : catX,
          y: null,
          z: null,
          color: null,
          multiCols: [],
        };
      }

      const secondField = fieldByKey.get(secondKey);
      if (!secondField) return prev;

      if (isNumField(secondField)) {
        if (prev.chart === 'scatter' || prev.chart === 'ternary' || prev.chart === 'scatter3d') {
          return { ...prev, y: secondKey };
        }
        if (prev.chart === 'box' || prev.chart === 'violin' || prev.chart === 'strip') {
          return { ...prev, y: secondKey };
        }
        if (prev.chart === 'bar' || prev.chart === 'barh') {
          return { ...prev, y: secondKey, z: null, color: null };
        }
        const catX = isCatField(prevX) && prev.chart !== 'map' ? prev.x! : 'task';
        return {
          ...prev,
          chart: 'box',
          x: catX,
          y: secondKey,
          z: null,
          color: null,
          multiCols: [],
        };
      }

      // secondField is categorical / bool / multi
      if (prev.chart === 'heatmap') {
        return { ...prev, y: secondKey, z: null, color: null };
      }
      if (prev.chart === 'sankey') {
        if (isSingleCatField(secondField)) {
          const first = isSingleCatField(prevX) ? prev.x! : 'task';
          const third = first !== 'evidence' && secondKey !== 'evidence' ? 'evidence' : 'design';
          return {
            ...prev,
            x: first,
            z: secondKey,
            multiCols: [first, secondKey, third],
          };
        }
        const catX = isCatField(prevX) ? prev.x! : 'task';
        return {
          ...prev,
          chart: 'grouped',
          x: catX,
          y: null,
          z: secondKey,
          color: secondKey,
          multiCols: [],
        };
      }
      if (prev.chart === 'scatter' || prev.chart === 'strip') {
        return { ...prev, z: secondKey, color: secondKey };
      }
      if (prev.chart === 'ternary' || prev.chart === 'scatter3d') {
        return { ...prev, color: secondKey };
      }
      if (prev.chart === 'box' || prev.chart === 'violin') {
        const catX = isCatField(prevX) ? prev.x! : 'task';
        return {
          ...prev,
          chart: 'grouped',
          x: catX,
          y: null,
          z: secondKey,
          color: secondKey,
        };
      }
      if (prev.chart === 'donut') {
        return {
          ...prev,
          chart: 'sunburst',
          x: isCatField(prevX) ? prev.x! : 'evidence',
          y: null,
          z: secondKey,
          color: secondKey,
        };
      }
      if (prev.chart === 'map') {
        return {
          ...prev,
          chart: 'grouped',
          x: 'countries',
          y: null,
          z: secondKey,
          color: secondKey,
        };
      }

      return {
        ...prev,
        y: null,
        z: secondKey,
        color: secondKey,
      };
    });
  };

  const handleTaskFilterChange = (taskVal: string) => {
    requestLoad();
    setSelectedGroup(null);
    setState((prev) => ({
      ...prev,
      filters: { ...prev.filters, task: taskVal },
    }));
  };

  const handleNormChange = (nextNorm: 'count' | 'percent') => {
    requestLoad();
    setSelectedGroup(null);
    setState((prev) => {
      if (prev.chart === 'stacked100' && nextNorm === 'count') {
        return { ...prev, chart: 'stacked', norm: 'count' };
      }
      return { ...prev, norm: nextNorm };
    });
  };

  const handleReset = () => {
    setHasSelection(false);
    setSelectedGroup(null);
    setActiveQuestionIdx(null);
    setState(questionToBuilderState(starterQuestions[0]));
  };

  const displayedXValue =
    state.chart === 'sankey'
      ? (state.multiCols[0] ?? state.x ?? 'task')
      : (state.x ?? 'task');

  const displayedSecondValue = useMemo(() => {
    if (state.chart === 'map') return '';
    if (state.chart === 'sankey') return state.multiCols[1] ?? state.z ?? '';
    if (state.chart === 'heatmap') return state.y ?? '';
    if (['box', 'violin', 'strip', 'scatter', 'ternary', 'scatter3d'].includes(state.chart)) {
      return state.y ?? '';
    }
    return state.y ?? state.color ?? state.z ?? '';
  }, [state]);

  const xFieldObj = fieldByKey.get(displayedXValue) ?? null;
  const secondFieldObj = displayedSecondValue ? fieldByKey.get(displayedSecondValue) ?? null : null;
  const supportsNormToggle =
    NORM_CAPABLE_CHARTS.has(state.chart) && !(state.y && isNumField(fieldByKey.get(state.y)));
  const isPercentActive = state.chart === 'stacked100' || state.norm === 'percent';

  const liveResultSentence = useMemo(() => {
    const taskCount = state.filters.task
      ? (TASKS.find((t) => t.name === state.filters.task)?.count ?? 0)
      : 147;
    const count = spec ? spec.includedIds.length : taskCount;
    const xText = fieldLabel(xFieldObj, mode) || 'Job of the agent';
    const secondText = fieldLabel(secondFieldObj, mode);
    const taskClause = state.filters.task ? ` in ${state.filters.task}` : '';
    const missingClause =
      spec && spec.missingCount > 0 ? ` (${spec.missingCount} not stated)` : '';

    if (state.chart === 'sankey') {
      const stages = (state.multiCols.length >= 2 ? state.multiCols : ['task', 'autonomy', 'evidence'])
        .map((k) => fieldLabel(fieldByKey.get(k), mode))
        .filter(Boolean);
      return `Showing ${count} studies${taskClause}${missingClause} across ${stages.join(', ')}. Click any band on the graph to inspect the studies.`;
    }

    if (state.chart === 'ternary' || state.chart === 'scatter3d') {
      const zText = fieldLabel(state.z ? fieldByKey.get(state.z) : null, mode);
      const cols = [xText, secondText, zText].filter(Boolean).join(', ');
      return `Showing ${count} studies${taskClause}${missingClause} across ${cols}. Click any point on the graph to open a study.`;
    }

    if (secondText) {
      return `Showing ${count} studies${taskClause}${missingClause} across ${xText} and ${secondText}. Click any mark on the graph to inspect the studies.`;
    }

    return `Showing ${count} studies${taskClause}${missingClause} across ${xText}. Click any mark on the graph to inspect the studies.`;
  }, [spec, state, xFieldObj, secondFieldObj, mode]);

  const matchedStudies = useMemo<Study[]>(() => {
    if (!selectedGroup || !runtime) return [];
    const list: Study[] = [];
    for (const id of selectedGroup.ids) {
      const st = runtime.studiesById.get(id);
      if (st) list.push(st);
    }
    return list;
  }, [selectedGroup, runtime]);

  const chartSelectOptions = useMemo(() => {
    if (POPULAR_CHARTS.some((c) => c.id === state.chart)) return POPULAR_CHARTS;
    return [...POPULAR_CHARTS, { id: state.chart, label: state.chart }];
  }, [state.chart]);

  return (
    <section
      id="explore"
      ref={sectionRef}
      className="hm-explore-band"
      aria-labelledby="hm-explore-heading"
      data-testid="home-explore"
    >
      <div className="hm-explore-inner">
        <div className="hm-explore-header">
          <div className="hm-explore-title-wrap">
            <span className="hm-explore-eyebrow">
              <BarChart3 size={14} aria-hidden="true" />
              <span>Explore yourself</span>
            </span>
            <h2 id="hm-explore-heading" className="hm-explore-title">
              Test your own question on all 147 studies
            </h2>
            <p className="hm-explore-intro">
              Pick a starter question or combine any two of the 70 coded columns right on the home screen.
            </p>
          </div>

          <div className="hm-explore-header-actions">
            <ModeSwitch place="names" />
            <button
              type="button"
              className="hm-btn hm-btn-sm"
              onClick={handleReset}
              data-testid="home-explore-reset"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset</span>
            </button>
            <a
              className="hm-btn hm-btn-sm"
              href={withBase('results/#builder')}
              data-tab-link="true"
              data-testid="home-explore-full-builder"
            >
              <span>Open full 42-graph builder in Results</span>
              <ArrowRight size={14} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="hm-explore-card">
          <div className="hm-explore-controls">
            <div className="hm-explore-field hm-span-question">
              <label htmlFor="hm-explore-question" className="hm-explore-label">
                Question
              </label>
              <select
                id="hm-explore-question"
                className="hm-explore-select"
                value={hasSelection ? (activeQuestionIdx !== null ? String(activeQuestionIdx) : 'custom') : ''}
                onChange={(e) => handleQuestionChange(e.target.value)}
                data-testid="home-explore-question"
              >
                <option value="">Select a question to draw a graph...</option>
                {starterQuestions.map((q, idx) => (
                  <option key={q.question} value={String(idx)}>
                    {q.question}
                  </option>
                ))}
                {hasSelection && <option value="custom">Custom selection</option>}
              </select>
            </div>

            <div className="hm-explore-field hm-span-chart">
              <label htmlFor="hm-explore-chart" className="hm-explore-label">
                Graph type
              </label>
              <select
                id="hm-explore-chart"
                className="hm-explore-select"
                value={hasSelection ? state.chart : ''}
                onChange={(e) => handleChartChange(e.target.value)}
                data-testid="home-explore-chart"
              >
                <option value="">Select a graph type...</option>
                {chartSelectOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="hm-explore-field hm-span-task">
              <label htmlFor="hm-explore-task" className="hm-explore-label">
                Filter by task
              </label>
              <select
                id="hm-explore-task"
                className="hm-explore-select"
                value={state.filters.task}
                onChange={(e) => handleTaskFilterChange(e.target.value)}
                data-testid="home-explore-task"
              >
                <option value="">All 147 studies</option>
                {TASKS.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="hm-explore-field hm-span-x">
              <label htmlFor="hm-explore-x" className="hm-explore-label">
                First column (X)
              </label>
              <select
                id="hm-explore-x"
                className="hm-explore-select"
                value={displayedXValue}
                onChange={(e) => handleXChange(e.target.value)}
                data-testid="home-explore-x"
              >
                {groupedFields.map((grp) => (
                  <optgroup key={grp.group} label={grp.group}>
                    {grp.fields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {fieldLabel(f, mode)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="hm-explore-field hm-span-second">
              <label htmlFor="hm-explore-second" className="hm-explore-label">
                Compare or second column
              </label>
              <select
                id="hm-explore-second"
                className="hm-explore-select"
                value={displayedSecondValue}
                onChange={(e) => handleSecondChange(e.target.value)}
                data-testid="home-explore-second"
              >
                <option value="">Count of studies</option>
                {groupedFields.map((grp) => (
                  <optgroup key={grp.group} label={grp.group}>
                    {grp.fields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {fieldLabel(f, mode)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {supportsNormToggle && (
              <div className="hm-explore-field hm-span-norm">
                <span className="hm-explore-label" id="hm-explore-scale-label">
                  Scale
                </span>
                <div
                  className="hm-explore-norm-toggle"
                  role="group"
                  aria-labelledby="hm-explore-scale-label"
                >
                  <button
                    type="button"
                    className="hm-explore-norm-btn"
                    aria-pressed={!isPercentActive}
                    onClick={() => handleNormChange('count')}
                    data-testid="home-explore-count"
                  >
                    Count
                  </button>
                  <button
                    type="button"
                    className="hm-explore-norm-btn"
                    aria-pressed={isPercentActive}
                    onClick={() => handleNormChange('percent')}
                    data-testid="home-explore-percent"
                  >
                    Percent
                  </button>
                </div>
              </div>
            )}
          </div>

          <div
            className="hm-explore-result-banner"
            aria-live="polite"
            data-testid="home-explore-result"
          >
            <span>
              {hasSelection
                ? liveResultSentence
                : 'No graph shown yet. Choose a question, graph type, filter, or column above to explore all 147 studies.'}
            </span>
          </div>

          <div className="hm-explore-plot-shell">
            {!hasSelection ? (
              <div className="hm-explore-empty" data-testid="home-explore-empty">
                <div className="hm-explore-empty-icon" aria-hidden="true">
                  <BarChart3 size={24} strokeWidth={1.8} />
                </div>
                <p className="hm-explore-empty-title">Choose a view to generate an interactive graph</p>
                <p className="hm-explore-empty-sub">
                  Pick from the dropdowns above, or tap a starter question below.
                </p>
                <div className="hm-explore-quick-chips" role="group" aria-label="Quick starter questions">
                  {starterQuestions.slice(0, 4).map((q, idx) => (
                    <button
                      key={q.question}
                      type="button"
                      className="hm-explore-quick-btn"
                      onClick={() => handleQuestionChange(String(idx))}
                      data-testid={`home-explore-quick-${idx}`}
                    >
                      {q.question}
                    </button>
                  ))}
                </div>
              </div>
            ) : loadError ? (
              <div className="hm-explore-placeholder">
                <p>{loadError}</p>
              </div>
            ) : !runtime || !spec ? (
              <div className="hm-explore-placeholder" data-testid="home-explore-loading">
                <p>Loading interactive chart for 147 studies...</p>
              </div>
            ) : (
              <div
                ref={plotRef}
                className="hm-explore-plot"
                data-testid="home-explore-plot"
              />
            )}
          </div>

          {selectedGroup && matchedStudies.length > 0 && (
            <div className="hm-explore-matches" data-testid="home-explore-selection">
              <div className="hm-explore-matches-head">
                <div>
                  <h3 className="hm-explore-matches-title">{selectedGroup.title}</h3>
                  <span className="hm-explore-matches-sub hm-num">
                    {matchedStudies.length} matching studies. Click any study to open its full card.
                  </span>
                </div>
                <button
                  type="button"
                  className="hm-btn hm-btn-sm"
                  onClick={() => setSelectedGroup(null)}
                >
                  <X size={14} aria-hidden="true" />
                  <span>Close list</span>
                </button>
              </div>

              <div className="hm-explore-matches-grid">
                {matchedStudies.map((study) => (
                  <button
                    key={study.id}
                    type="button"
                    className="hm-explore-study-btn"
                    onClick={() => runtime?.openStudyCard(study.id)}
                  >
                    <div className="hm-explore-study-top">
                      <span className="hm-explore-study-cite">{study.cite}</span>
                      <span className="hm-num hm-explore-study-id">#{study.id}</span>
                    </div>
                    <span className="hm-explore-study-title">{study.title}</span>
                    <span className="hm-explore-study-meta">
                      {study.task} · {study.evidence}
                    </span>
                  </button>
                ))}
              </div>

              <div className="hm-explore-matches-foot">
                <a
                  className="hm-btn hm-btn-sm"
                  href={withBase('results/#builder')}
                  data-tab-link="true"
                >
                  <span>Open full 42-graph builder in Results</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
