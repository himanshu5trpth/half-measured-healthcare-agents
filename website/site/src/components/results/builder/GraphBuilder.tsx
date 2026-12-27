import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Link2,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import studiesRaw from '../../../data/studies.json';
import starterQuestionsRaw from '../../../content-in/starter_questions.json';
import resultsContent from '../../../content-in/results.json';
import { withBase } from '../../../lib/base';
import { useMode } from '../../../lib/mode';
import { basePlotlyConfig, loadPlotly, useThemeState, withReadableHoverLabels } from '../../../lib/plotly';
import { attachHtmlTooltip } from '../../../lib/plotlyTooltip';
import { openStudyCard, type Study } from '../../../lib/studies';
import {
  buildChartSpec,
  checkChartFit,
  csvFromRows,
  decodeBuilderParams,
  DEFAULT_BUILDER_STATE,
  encodeBuilderParams,
  fitNarrow,
  getChartType,
  getChartTypesByFamily,
  getFieldByKey,
  getFieldDisplayLabel,
  getFilterOptions,
  getGroupedPlottableFields,
  MULTI_COLUMN_CHARTS,
  suggestDefaultColumns,
  THREE_D_CHARTS,
  type BuilderState,
} from '../../../lib/builder';
import { ChartThumb } from './ChartThumbs';
import { MatchedStudiesDrawer } from './MatchedStudiesDrawer';
import { SearchableSelect } from './SearchableSelect';
import { UpsetChart } from './UpsetChart';
import { WaffleChart } from './WaffleChart';
import ModeSwitch from '../../ModeSwitch';
import './builder.css';

interface StarterQuestion {
  question: string;
  chart: string;
  x: string | null;
  y: string | null;
  z: string | null;
}

const studies = studiesRaw as Study[];
const starterQuestions = starterQuestionsRaw as StarterQuestion[];

function questionToState(q: StarterQuestion): BuilderState {
  const usesColor =
    q.z !== null &&
    q.chart !== 'ternary' &&
    q.chart !== 'scatter3d' &&
    q.chart !== 'bubble3d' &&
    q.chart !== 'bubble';
  return {
    ...DEFAULT_BUILDER_STATE,
    chart: q.chart,
    x: q.x,
    y: q.y,
    z: q.z,
    color: usesColor ? q.z : q.chart === 'scatter3d' ? 'task' : q.chart === 'ternary' ? 'design' : null,
    multiCols: [],
    filters: { task: '', year: '', design: '' },
    norm: q.chart === 'stacked100' ? 'percent' : 'count',
    logEval: true,
    view2d: false,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractIdsFromClick(ev: any): number[] {
  const pt = ev?.points?.[0];
  if (!pt) return [];
  const cd = pt.customdata;
  if (Array.isArray(cd)) {
    return cd.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  }
  if (typeof cd === 'number' && Number.isFinite(cd)) {
    return [cd];
  }
  return [];
}

function extractLabelFromClick(ev: any): string {
  const pt = ev?.points?.[0];
  if (!pt) return 'Selected studies';
  const parts = [pt.label, pt.text, pt.x, pt.y].filter(
    (v) => typeof v === 'string' && v.trim().length > 0
  );
  return parts.length > 0 ? String(parts[0]) : 'Selected studies';
}

export default function GraphBuilder() {
  const [mode] = useMode();
  const { isDark, themeReady } = useThemeState();
  const lastThemeRef = useRef<boolean | null>(null);
  const [state, setState] = useState<BuilderState>(() => questionToState(starterQuestions[0]));
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number | null>(0);
  const [galleryQuery, setGalleryQuery] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [plotlyReady, setPlotlyReady] = useState(false);
  const [plotlyError, setPlotlyError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [drawer, setDrawer] = useState<{ title: string; ids: number[] } | null>(null);

  const rootRef = useRef<HTMLElement>(null);
  const plotDivRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const plotlyModRef = useRef<any>(null);

  const filterOptions = useMemo(() => getFilterOptions(studies), []);
  const chartFamilies = useMemo(() => getChartTypesByFamily(), []);
  const groupedFields = useMemo(() => getGroupedPlottableFields(), []);

  // Restore state from URL parameters on client mount
  useEffect(() => {
    const decoded = decodeBuilderParams(window.location.search, window.location.hash);
    if (decoded) {
      setState(decoded);
      setActiveQuestionIdx(null);
    }
  }, []);

  // Observe visibility so Plotly loads only when scrolled into view
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const currentChart = useMemo(() => getChartType(state.chart) ?? getChartType('bar')!, [state.chart]);
  const xField = useMemo(() => getFieldByKey(state.x) ?? null, [state.x]);
  const yField = useMemo(() => getFieldByKey(state.y) ?? null, [state.y]);
  const zField = useMemo(() => getFieldByKey(state.z) ?? null, [state.z]);

  const currentFit = useMemo(
    () => checkChartFit(currentChart, xField, yField, zField, state.multiCols),
    [currentChart, xField, yField, zField, state.multiCols]
  );

  const spec = useMemo(
    () => buildChartSpec(studies, state, isDark, mode),
    [state, isDark, mode]
  );

  // Lazy-load Plotly module once visible and needed
  useEffect(() => {
    if (!isVisible || spec.engine !== 'plotly') return;
    let cancelled = false;
    loadPlotly()
      .then((P) => {
        if (cancelled) return;
        plotlyModRef.current = P;
        setPlotlyReady(true);
        setPlotlyError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setPlotlyError('Could not load the chart library. Use Save CSV or try again.');
      });
    return () => {
      cancelled = true;
    };
  }, [isVisible, spec.engine]);

  // Render Plotly graph and bind click handler
  useEffect(() => {
    const el = plotDivRef.current;
    const P = plotlyModRef.current;
    if (!themeReady || !plotlyReady || !P || !el || spec.engine !== 'plotly' || !spec.traces || !spec.layout) {
      return;
    }

    if (lastThemeRef.current !== null && lastThemeRef.current !== isDark) {
      try {
        P.purge(el);
      } catch {
        // Ignore safe purge errors on rapid toggle
      }
    }
    lastThemeRef.current = isDark;

    const config = basePlotlyConfig({
      displayModeBar: 'hover',
      topojsonURL: withBase('geo/'),
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'sendDataToCloud', 'toImage'],
    });

    const fitted = fitNarrow({ traces: spec.traces, layout: spec.layout }, el.clientWidth);
    P.react(el, withReadableHoverLabels(fitted.traces, isDark), fitted.layout, config);
    const detachTooltip = attachHtmlTooltip(el);

    const handleClick = (ev: any) => {
      const ids = extractIdsFromClick(ev);
      if (ids.length === 1) {
        openStudyCard(ids[0]);
      } else if (ids.length > 1) {
        const label = extractLabelFromClick(ev);
        setDrawer({ title: label, ids });
      }
    };

    if (typeof (el as any).on === 'function') {
      (el as any).on('plotly_click', handleClick);
    }

    return () => {
      detachTooltip();
      if (typeof (el as any).removeAllListeners === 'function') {
        (el as any).removeAllListeners('plotly_click');
      }
    };
  }, [themeReady, plotlyReady, spec, isDark]);

  // Dispose Plotly element on unmount
  useEffect(() => {
    const el = plotDivRef.current;
    return () => {
      if (el && plotlyModRef.current?.purge) {
        plotlyModRef.current.purge(el);
      }
    };
  }, []);

  const applyStarter = (idx: number) => {
    setActiveQuestionIdx(idx);
    setState(questionToState(starterQuestions[idx]));
  };

  const handleSelectChart = (chartId: string) => {
    setActiveQuestionIdx(null);
    const nextChart = getChartType(chartId);
    if (!nextChart) return;
    const fit = checkChartFit(nextChart, xField, yField, zField, state.multiCols);
    if (fit.ok) {
      setState((prev) => ({
        ...prev,
        chart: chartId,
        view2d: THREE_D_CHARTS.has(chartId) ? prev.view2d : false,
      }));
    } else {
      const suggested = suggestDefaultColumns(chartId);
      setState((prev) => ({
        ...prev,
        ...suggested,
        chart: chartId,
        filters: prev.filters,
      }));
    }
  };

  const handleUseSuggested = () => {
    const suggested = suggestDefaultColumns(state.chart);
    setState((prev) => ({ ...prev, ...suggested, chart: prev.chart, filters: prev.filters }));
  };

  const handleResetFilters = () => {
    setState((prev) => ({ ...prev, filters: { task: '', year: '', design: '' } }));
  };

  const handleToggleMultiCol = (key: string) => {
    setActiveQuestionIdx(null);
    setState((prev) => {
      const exists = prev.multiCols.includes(key);
      const next = exists ? prev.multiCols.filter((k) => k !== key) : [...prev.multiCols, key];
      return { ...prev, multiCols: next };
    });
  };

  const handleCopyLink = useCallback(async () => {
    const qs = encodeBuilderParams(state);
    const url = new URL(window.location.href);
    url.search = `?${qs}`;
    url.hash = '#builder';
    const finalHref = url.toString();
    try {
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore restricted history APIs
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(finalHref);
      } else {
        const ta = document.createElement('textarea');
        ta.value = finalHref;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      setExportStatus('Link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setExportStatus('URL updated in the address bar.');
    }
  }, [state]);

  const handleSaveCsv = () => {
    const csv = csvFromRows(spec.csvRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, `half-measured-${state.chart}.csv`);
    setExportStatus('CSV file downloaded.');
  };

  const handleSaveSvg = async () => {
    try {
      if (spec.engine === 'plotly' && plotDivRef.current && plotlyModRef.current) {
        const dataUrl: string = await plotlyModRef.current.toImage(plotDivRef.current, {
          format: 'svg',
          width: 960,
          height: 540,
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        triggerDownload(blob, `half-measured-${state.chart}.svg`);
        setExportStatus('SVG file downloaded.');
        return;
      }
      if (svgRef.current) {
        const serialized = new XMLSerializer().serializeToString(svgRef.current);
        const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
        triggerDownload(blob, `half-measured-${state.chart}.svg`);
        setExportStatus('SVG file downloaded.');
      }
    } catch {
      setExportStatus('Could not export SVG for this graph.');
    }
  };

  const handleSavePng = async () => {
    try {
      if (spec.engine === 'plotly' && plotDivRef.current && plotlyModRef.current) {
        const dataUrl: string = await plotlyModRef.current.toImage(plotDivRef.current, {
          format: 'png',
          width: 1200,
          height: 675,
          scale: 2,
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        triggerDownload(blob, `half-measured-${state.chart}.png`);
        setExportStatus('PNG image downloaded.');
        return;
      }
      if (svgRef.current) {
        const svgEl = svgRef.current;
        const vb = svgEl.viewBox.baseVal;
        const w = vb?.width || 720;
        const h = vb?.height || 420;
        const serialized = new XMLSerializer().serializeToString(svgEl);
        const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new window.Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = w * 2;
          canvas.height = h * 2;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = isDark ? '#121E30' : '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => {
              if (blob) triggerDownload(blob, `half-measured-${state.chart}.png`);
              URL.revokeObjectURL(url);
            }, 'image/png');
            setExportStatus('PNG image downloaded.');
          }
        };
        img.src = url;
      }
    } catch {
      setExportStatus('Could not export PNG for this graph.');
    }
  };

  // Multi-column candidate options tailored to chart type
  const multiCandidates = useMemo(() => {
    const needBool = ['funnel', 'upset', 'radar'].includes(state.chart);
    const needNum = ['splom', 'parcoords'].includes(state.chart);
    return groupedFields
      .map((g) => ({
        group: g.group,
        fields: g.fields.filter((f) => {
          if (needBool) return f.type === 'bool';
          if (needNum) return f.type === 'num';
          return f.type === 'cat' || f.type === 'bool';
        }),
      }))
      .filter((g) => g.fields.length > 0);
  }, [groupedFields, state.chart]);

  const filteredFamilies = useMemo(() => {
    const q = galleryQuery.trim().toLowerCase();
    return chartFamilies
      .map((fam) => ({
        family: fam.family,
        charts: q
          ? fam.charts.filter(
              (c) =>
                c.name.toLowerCase().includes(q) ||
                c.id.toLowerCase().includes(q) ||
                fam.family.toLowerCase().includes(q)
            )
          : fam.charts,
      }))
      .filter((fam) => fam.charts.length > 0);
  }, [chartFamilies, galleryQuery]);

  const activeFilterCount =
    (state.filters.task ? 1 : 0) + (state.filters.year ? 1 : 0) + (state.filters.design ? 1 : 0) +
    (state.filters.ids?.length ? 1 : 0);

  const usesMultiPicker = MULTI_COLUMN_CHARTS.has(state.chart);
  const maxCountryCount = spec.countries ? Math.max(1, ...spec.countries.map((c) => c.count)) : 1;

  return (
    <section
      ref={rootRef}
      className="hmb-root"
      aria-labelledby="builder-heading"
      data-testid="graph-builder"
    >
      <div className="hmb-header">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h2 id="builder-heading" className="hmb-title">
            {resultsContent.builder.title}
          </h2>
          <ModeSwitch place="names" />
        </div>
        <p className="hmb-intro">{resultsContent.builder.intro}</p>
      </div>

      {/* 10 ready starter questions */}
      <div className="hmb-starters" role="group" aria-label="Starter questions">
        {starterQuestions.map((q, idx) => (
          <button
            key={q.question}
            type="button"
            className={`hmb-starter-chip ${activeQuestionIdx === idx ? 'is-active' : ''}`}
            aria-pressed={activeQuestionIdx === idx}
            onClick={() => applyStarter(idx)}
          >
            {q.question}
          </button>
        ))}
      </div>

      <div className="hmb-shell">
        {/* Column selectors & filters */}
        <div className="hmb-panel">
          {!usesMultiPicker ? (
            <div className="hmb-controls-grid">
              <SearchableSelect
                label="X column"
                value={state.x}
                onChange={(k) => {
                  setActiveQuestionIdx(null);
                  setState((prev) => ({ ...prev, x: k }));
                }}
                mode={mode}
                allowClear={false}
                placeholder="Choose column"
              />
              <SearchableSelect
                label="Y column"
                value={state.y}
                onChange={(k) => {
                  setActiveQuestionIdx(null);
                  setState((prev) => ({ ...prev, y: k }));
                }}
                mode={mode}
                placeholder="Count of studies"
              />
              <SearchableSelect
                label="Z column"
                value={state.z}
                onChange={(k) => {
                  setActiveQuestionIdx(null);
                  setState((prev) => ({ ...prev, z: k }));
                }}
                mode={mode}
                placeholder="Optional"
              />
              <SearchableSelect
                label="Color by"
                value={state.color}
                onChange={(k) => {
                  setActiveQuestionIdx(null);
                  setState((prev) => ({ ...prev, color: k }));
                }}
                mode={mode}
                placeholder="Single color"
              />
            </div>
          ) : (
            <div className="hmb-multi-box">
              <div className="hmb-multi-head">
                <span className="hmb-field-label">
                  Columns for {currentChart.name} ({state.multiCols.length} chosen)
                </span>
                <button
                  type="button"
                  className="hm-btn hm-btn-sm"
                  onClick={handleUseSuggested}
                >
                  <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                  Use suggested columns
                </button>
              </div>
              <div className="hmb-multi-grid">
                {multiCandidates.flatMap((g) =>
                  g.fields.map((f) => {
                    const isOn = state.multiCols.includes(f.key);
                    return (
                      <button
                        key={f.key}
                        type="button"
                        className={`hmb-multi-chip ${isOn ? 'is-on' : ''}`}
                        aria-pressed={isOn}
                        onClick={() => handleToggleMultiCol(f.key)}
                      >
                        {isOn && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                        <span>{getFieldDisplayLabel(f, mode)}</span>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="hmb-controls-grid">
                <SearchableSelect
                  label="Color by"
                  value={state.color}
                  onChange={(k) => {
                    setActiveQuestionIdx(null);
                    setState((prev) => ({ ...prev, color: k }));
                  }}
                  mode={mode}
                  placeholder="Default grouping"
                />
              </div>
            </div>
          )}

          {/* Filters and display toggles */}
          <div className="hmb-filters-row">
            <label className="hmb-filter-group">
              <span className="hmb-field-label">Task</span>
              <select
                className="hmb-native-select"
                value={state.filters.task}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    filters: { ...prev.filters, task: e.target.value },
                  }))
                }
              >
                <option value="">All tasks</option>
                {filterOptions.tasks.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="hmb-filter-group">
              <span className="hmb-field-label">Year</span>
              <select
                className="hmb-native-select"
                value={state.filters.year}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    filters: { ...prev.filters, year: e.target.value },
                  }))
                }
              >
                <option value="">All years</option>
                {filterOptions.years.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>

            <label className="hmb-filter-group">
              <span className="hmb-field-label">Design</span>
              <select
                className="hmb-native-select"
                value={state.filters.design}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    filters: { ...prev.filters, design: e.target.value },
                  }))
                }
              >
                <option value="">All designs</option>
                {filterOptions.designs.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            {Boolean(state.filters.ids?.length) && (
              <p className="hmb-note-warn" data-testid="builder-ids-note">
                Only the {state.filters.ids!.length} studies of your link: {state.filters.ids!.join(', ')}
              </p>
            )}

            {activeFilterCount > 0 && (
              <button type="button" className="hm-btn hm-btn-sm" onClick={handleResetFilters}>
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                Reset filters
              </button>
            )}

            <div className="hmb-toggle-pills">
              {spec.supportsNorm && (
                <div className="hmb-seg" role="group" aria-label="Count or percent scale">
                  <button
                    type="button"
                    className="hmb-seg-btn"
                    aria-pressed={state.norm === 'count'}
                    onClick={() => setState((prev) => ({ ...prev, norm: 'count' }))}
                  >
                    Count
                  </button>
                  <button
                    type="button"
                    className="hmb-seg-btn"
                    aria-pressed={state.norm === 'percent'}
                    onClick={() => setState((prev) => ({ ...prev, norm: 'percent' }))}
                  >
                    Percent
                  </button>
                </div>
              )}

              {spec.usesEvalSize && (
                <button
                  type="button"
                  className="hmb-toggle-btn"
                  aria-pressed={state.logEval}
                  onClick={() => setState((prev) => ({ ...prev, logEval: !prev.logEval }))}
                >
                  Log scale
                </button>
              )}

              {spec.is3d && (
                <button
                  type="button"
                  className="hmb-toggle-btn"
                  aria-pressed={state.view2d}
                  onClick={() => setState((prev) => ({ ...prev, view2d: !prev.view2d }))}
                  data-testid="flip-2d-toggle"
                >
                  <Layers size={14} strokeWidth={2} aria-hidden="true" />
                  {state.view2d ? 'Back to 3D' : 'Flip 3D to 2D'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main graph stage */}
        <div className="hmb-stage-card">
          <div className="hmb-status-bar">
            <div className="hmb-counts">
              <span className="hmb-count-pill">
                <strong className="hm-num">{spec.includedIds.length}</strong> studies shown
              </span>
              <span className="hmb-count-pill">
                <strong className="hm-num">{spec.missingCount}</strong> Not stated
              </span>
            </div>

            <div className="hmb-export-bar">
              <button
                type="button"
                className="hm-btn hm-btn-sm"
                onClick={handleCopyLink}
                data-testid="builder-copy-link"
              >
                {copied ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : <Link2 size={14} strokeWidth={2} aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy link'}</span>
              </button>
              <button type="button" className="hm-btn hm-btn-sm" onClick={handleSavePng}>
                <ImageIcon size={14} strokeWidth={2} aria-hidden="true" />
                <span>Save PNG</span>
              </button>
              <button type="button" className="hm-btn hm-btn-sm" onClick={handleSaveSvg}>
                <Download size={14} strokeWidth={2} aria-hidden="true" />
                <span>Save SVG</span>
              </button>
              <button type="button" className="hm-btn hm-btn-sm" onClick={handleSaveCsv}>
                <FileSpreadsheet size={14} strokeWidth={2} aria-hidden="true" />
                <span>Save CSV</span>
              </button>
            </div>
          </div>

          <div className="hmb-notes">
            <span>{resultsContent.builder.caveat}</span>
            {spec.multiNote && (
              <div className="hmb-note-warn">
                <span>
                  A study can appear under more than one entry in this column, so the sum can pass 147.
                </span>
              </div>
            )}
            {spec.evalUnitAutoColor && (
              <div className="hmb-note-warn">
                <span>
                  Test sizes use different units. Color was set to what was counted so studies stay comparable.
                </span>
              </div>
            )}
          </div>

          {!currentFit.ok && (
            <div className="hmb-fit-banner" role="status">
              <span>{currentFit.reason}</span>
              <button type="button" className="hm-btn hm-btn-sm" onClick={handleUseSuggested}>
                Pick fitting columns
              </button>
            </div>
          )}

          <div className="hmb-plot-box">
            {spec.engine === 'waffle' && spec.waffle ? (
              <WaffleChart
                spec={spec.waffle}
                svgRef={svgRef}
                onSelectGroup={(label, ids) => setDrawer({ title: label, ids })}
              />
            ) : spec.engine === 'upset' && spec.upset ? (
              <UpsetChart
                spec={spec.upset}
                svgRef={svgRef}
                onSelectCombo={(label, ids) => setDrawer({ title: label, ids })}
              />
            ) : plotlyError ? (
              <div className="hmb-loading-state">
                <p>{plotlyError}</p>
              </div>
            ) : !plotlyReady ? (
              <div className="hmb-loading-state">
                <p>Loading interactive graph...</p>
              </div>
            ) : (
              <div
                ref={plotDivRef}
                className="hmb-plotly-mount"
                role="img"
                aria-label={`${spec.title}. ${spec.includedIds.length} studies shown.`}
              />
            )}
          </div>

          {/* Complete country bar list under World Map so Hong Kong and Singapore remain visible */}
          {spec.isMap && spec.countries && (
            <div className="hmb-country-list">
              <p className="hmb-country-note">
                All {spec.countries.length} countries and regions shown. Hong Kong and Singapore are too small for the 110m map outline, so they appear as orange markers on the map and in the list below. A study can list several countries, so counts can pass {spec.includedIds.length}.
              </p>
              <div className="hmb-country-grid">
                {spec.countries.map((c) => (
                  <button
                    key={c.country}
                    type="button"
                    className="hmb-country-btn"
                    onClick={() =>
                      c.ids.length === 1
                        ? openStudyCard(c.ids[0])
                        : setDrawer({ title: c.country, ids: c.ids })
                    }
                  >
                    <div className="hmb-country-top">
                      <span>{c.country}</span>
                      <span className="hm-num">{c.count}</span>
                    </div>
                    <div className="hmb-country-bar-track" aria-hidden="true">
                      <div
                        className={`hmb-country-bar-fill ${c.noPolygon ? 'is-small' : ''}`}
                        style={{ width: `${Math.max(4, Math.round((100 * c.count) / maxCountryCount))}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <span className="sr-only" aria-live="polite">
            {exportStatus}
          </span>
        </div>

        {/* Searchable 42-type gallery in 8 families */}
        <div className="hmb-gallery-panel">
          <div className="hmb-gallery-head">
            <div>
              <h3 style={{ fontSize: 'var(--text-lg)' }}>Graph types (42)</h3>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)' }}>
                Pick any card below. Greyed-out cards switch to fitting columns when clicked.
              </p>
            </div>
            <label className="hmb-gallery-search">
              <Search size={14} strokeWidth={2} aria-hidden="true" />
              <input
                type="text"
                value={galleryQuery}
                onChange={(e) => setGalleryQuery(e.target.value)}
                placeholder="Search graph types"
                aria-label="Search graph types"
              />
            </label>
          </div>

          <div
            className="hmb-greyed-note"
            role="note"
            aria-label="Why some graph cards are greyed out"
            data-testid="builder-greyed-note"
          >
            <div className="hmb-greyed-item">
              <div className="hmb-greyed-chip-row">
                <span className="hmb-sample-swatch is-active" aria-hidden="true">
                  <span className="hmb-sample-bar b1" />
                  <span className="hmb-sample-bar b2" />
                  <span className="hmb-sample-bar b3" />
                </span>
                <strong className="hmb-greyed-badge is-active">Active card</strong>
              </div>
              <p className="hmb-greyed-desc">
                Fits your current X, Y, and Z columns right now.
              </p>
            </div>

            <div className="hmb-greyed-item">
              <div className="hmb-greyed-chip-row">
                <span className="hmb-sample-swatch is-greyed" aria-hidden="true">
                  <span className="hmb-sample-bar b1" />
                  <span className="hmb-sample-bar b2" />
                  <span className="hmb-sample-bar b3" />
                </span>
                <strong className="hmb-greyed-badge is-greyed">Greyed-out card</strong>
              </div>
              <p className="hmb-greyed-desc">
                Needs other column types (for instance, a number column or several yes or no columns) than the columns currently chosen above. Each card notes what it needs. Clicking any greyed-out card still works and switches to fitting example columns.
              </p>
            </div>
          </div>

          {filteredFamilies.map((fam) => (
            <div key={fam.family} className="hmb-family-block">
              <h4 className="hmb-family-title">{fam.family}</h4>
              <div className="hmb-thumb-grid">
                {fam.charts.map((ct) => {
                  // Graphs with a list of columns leave X and Y empty. Then no choice speaks against a card
                  const fit =
                    xField || yField ? checkChartFit(ct, xField, yField, zField, state.multiCols) : { ok: true, reason: '' };
                  const isSelected = ct.id === state.chart;
                  return (
                    <button
                      key={ct.id}
                      type="button"
                      className={`hmb-thumb-card ${isSelected ? 'is-selected' : ''} ${!fit.ok ? 'is-incompatible' : ''}`}
                      aria-pressed={isSelected}
                      title={fit.ok ? ct.tip || ct.name : fit.reason}
                      onClick={() => handleSelectChart(ct.id)}
                    >
                      <ChartThumb id={ct.id} />
                      <span className="hmb-thumb-name">{ct.name}</span>
                      {!fit.ok && <span className="hmb-thumb-reason">{fit.reason}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {drawer && (
        <MatchedStudiesDrawer
          title={drawer.title}
          ids={drawer.ids}
          onClose={() => setDrawer(null)}
        />
      )}
    </section>
  );
}
