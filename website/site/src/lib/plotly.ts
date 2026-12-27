import { useEffect, useLayoutEffect, useState } from 'react';
import { withBase } from './base';

let lib: Promise<any> | null = null;

export const loadPlotly = () =>
  (lib ??= import('plotly.js-dist-min').then((m) => (m as any).default ?? m));

export function getThemeIsDark(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.theme === 'dark';
}

export function useThemeState(): { isDark: boolean; themeReady: boolean } {
  const [state, setState] = useState<{ isDark: boolean; themeReady: boolean }>({
    isDark: false,
    themeReady: false,
  });

  const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

  useIsoLayoutEffect(() => {
    const sync = () => setState({ isDark: getThemeIsDark(), themeReady: true });
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    const onThemeEvent = () => sync();
    window.addEventListener('hm-theme-change', onThemeEvent);
    return () => {
      observer.disconnect();
      window.removeEventListener('hm-theme-change', onThemeEvent);
    };
  }, []);

  return state;
}

export function useIsDark(): boolean {
  return useThemeState().isDark;
}

export interface TriPalette {
  canDo: string;
  canDoSoft: string;
  tested: string;
  testedSoft: string;
  safe: string;
  safeSoft: string;
  ink: string;
  muted: string;
  grid: string;
  line: string;
  surface: string;
  well: string;
  neutral: string;
  slate: string;
}

export function triColors(isDark: boolean): TriPalette {
  if (isDark) {
    return {
      canDo: '#5CA0FF',
      canDoSoft: 'rgba(92,160,255,0.28)',
      tested: '#35C9B0',
      testedSoft: 'rgba(53,201,176,0.28)',
      safe: '#F29B58',
      safeSoft: 'rgba(242,155,88,0.28)',
      ink: '#EDF3FA',
      muted: '#9FB2C9',
      grid: 'rgba(159,178,201,0.18)',
      line: '#375175',
      surface: '#121E30',
      well: '#080E18',
      neutral: '#647996',
      slate: '#475D7A',
    };
  }
  return {
    canDo: '#1858B8',
    canDoSoft: 'rgba(24,88,184,0.18)',
    tested: '#0B7A68',
    testedSoft: 'rgba(11,122,104,0.18)',
    safe: '#B45714',
    safeSoft: 'rgba(180,87,20,0.18)',
    ink: '#0E1A2B',
    muted: '#3D5068',
    grid: 'rgba(61,80,104,0.14)',
    line: '#CFD9E4',
    surface: '#FFFFFF',
    well: '#E9EFF5',
    neutral: '#6B7E94',
    slate: '#94A6BA',
  };
}

export function hoverLabelStyle(isDark: boolean) {
  if (isDark) {
    return {
      bgcolor: '#0F1B2D',
      bordercolor: '#EDF3FA',
      font: {
        family: 'Segoe UI, Arial, sans-serif',
        size: 12.5,
        color: '#EDF3FA',
      },
      align: 'left' as const,
    };
  }
  return {
    bgcolor: '#FFFFFF',
    bordercolor: '#0E1A2B',
    font: {
      family: 'Segoe UI, Arial, sans-serif',
      size: 12.5,
      color: '#0E1A2B',
    },
    align: 'left' as const,
  };
}

export function withReadableHoverLabels<T extends Record<string, any>>(
  traces: T[],
  isDark: boolean
): T[] {
  const base = hoverLabelStyle(isDark);
  const c = triColors(isDark);
  const fontFamily = 'Public Sans Variable, Public Sans, system-ui, sans-serif';
  return traces.map((trace) => {
    if (!trace || typeof trace !== 'object') return trace;
    const existing =
      trace.hoverlabel && typeof trace.hoverlabel === 'object' ? trace.hoverlabel : {};
    const existingFont =
      existing.font && typeof existing.font === 'object' ? existing.font : {};
    const mergedHover = {
      ...base,
      ...existing,
      bgcolor: base.bgcolor,
      bordercolor: base.bordercolor,
      font: {
        ...base.font,
        ...existingFont,
        color: base.font.color,
      },
    };
    const next: Record<string, any> = {
      ...trace,
      hoverlabel: mergedHover,
    };
    if (trace.type === 'sankey') {
      next.textfont = {
        family: fontFamily,
        size: 11.5,
        color: c.ink,
        shadow: 'none',
        ...(trace.textfont && typeof trace.textfont === 'object' ? trace.textfont : {}),
      };
      if (trace.node && typeof trace.node === 'object') {
        next.node = { ...trace.node, hoverlabel: mergedHover };
      }
      if (trace.link && typeof trace.link === 'object') {
        next.link = { ...trace.link, hoverlabel: mergedHover };
      }
    }
    if (trace.type === 'parcats') {
      next.labelfont = {
        family: fontFamily,
        size: 12,
        color: c.ink,
        ...(trace.labelfont && typeof trace.labelfont === 'object' ? trace.labelfont : {}),
      };
      next.tickfont = {
        family: fontFamily,
        size: 11,
        color: c.muted,
        ...(trace.tickfont && typeof trace.tickfont === 'object' ? trace.tickfont : {}),
      };
    }
    if (trace.type === 'parcoords') {
      next.labelfont = {
        family: fontFamily,
        size: 11,
        color: c.ink,
        ...(trace.labelfont && typeof trace.labelfont === 'object' ? trace.labelfont : {}),
      };
      next.tickfont = {
        family: fontFamily,
        size: 10,
        color: c.muted,
        ...(trace.tickfont && typeof trace.tickfont === 'object' ? trace.tickfont : {}),
      };
      next.rangefont = {
        family: fontFamily,
        size: 10,
        color: c.muted,
        ...(trace.rangefont && typeof trace.rangefont === 'object' ? trace.rangefont : {}),
      };
    }
    if (trace.type === 'pie') {
      next.outsidetextfont = {
        family: fontFamily,
        size: 11.5,
        color: c.ink,
        ...(trace.outsidetextfont && typeof trace.outsidetextfont === 'object'
          ? trace.outsidetextfont
          : {}),
      };
      next.textfont = {
        family: fontFamily,
        size: 11.5,
        ...(trace.textfont && typeof trace.textfont === 'object' ? trace.textfont : {}),
      };
    }
    if (trace.type === 'treemap' || trace.type === 'sunburst' || trace.type === 'icicle') {
      next.outsidetextfont = {
        family: fontFamily,
        size: 12,
        color: c.ink,
        ...(trace.outsidetextfont && typeof trace.outsidetextfont === 'object'
          ? trace.outsidetextfont
          : {}),
      };
    }
    if (trace.type === 'funnel') {
      next.textfont = {
        family: fontFamily,
        size: 11.5,
        color: isDark ? '#0B1320' : '#FFFFFF',
        ...(trace.textfont && typeof trace.textfont === 'object' ? trace.textfont : {}),
      };
      next.outsidetextfont = {
        family: fontFamily,
        size: 11.5,
        color: c.ink,
        ...(trace.outsidetextfont && typeof trace.outsidetextfont === 'object'
          ? trace.outsidetextfont
          : {}),
      };
    }
    if (trace.type === 'scatter' || trace.type === 'bar' || trace.type === 'heatmap') {
      if (trace.textfont && typeof trace.textfont === 'object' && !trace.textfont.color && trace.type !== 'heatmap') {
        next.textfont = { ...trace.textfont, color: c.ink };
      }
    }
    if (trace.colorbar && typeof trace.colorbar === 'object') {
      const cb = trace.colorbar;
      const cbTitle =
        typeof cb.title === 'string'
          ? { text: cb.title, font: { family: fontFamily, size: 11, color: c.ink } }
          : cb.title && typeof cb.title === 'object'
            ? {
                ...cb.title,
                font: {
                  family: fontFamily,
                  size: 11,
                  color: c.ink,
                  ...(cb.title.font && typeof cb.title.font === 'object' ? cb.title.font : {}),
                },
              }
            : cb.title;
      next.colorbar = {
        ...cb,
        ...(cbTitle ? { title: cbTitle } : {}),
        tickfont: {
          family: fontFamily,
          size: 11,
          color: c.muted,
          ...(cb.tickfont && typeof cb.tickfont === 'object' ? cb.tickfont : {}),
        },
      };
    }
    return next as T;
  });
}

function mergePlotlyAxis(
  baseAxis: Record<string, any>,
  override: Record<string, any> | undefined,
  c: TriPalette,
  fontFamily: string
): Record<string, any> {
  if (!override || typeof override !== 'object') {
    return { ...baseAxis };
  }
  const mergedTickfont = {
    ...baseAxis.tickfont,
    ...(override.tickfont && typeof override.tickfont === 'object' ? override.tickfont : {}),
    color:
      override.tickfont && typeof override.tickfont === 'object' && override.tickfont.color
        ? override.tickfont.color
        : baseAxis.tickfont.color,
  };
  let mergedTitle = override.title;
  if (typeof override.title === 'string') {
    mergedTitle = {
      text: override.title,
      font: { family: fontFamily, size: 12, color: c.ink },
    };
  } else if (override.title && typeof override.title === 'object') {
    mergedTitle = {
      ...override.title,
      font: {
        family: fontFamily,
        size: 12,
        color: c.ink,
        ...(override.title.font && typeof override.title.font === 'object'
          ? override.title.font
          : {}),
      },
    };
  }
  return {
    ...baseAxis,
    ...override,
    color: override.color ?? baseAxis.color,
    gridcolor: override.gridcolor ?? baseAxis.gridcolor,
    linecolor: override.linecolor ?? baseAxis.linecolor,
    zerolinecolor: override.zerolinecolor ?? baseAxis.zerolinecolor,
    tickfont: mergedTickfont,
    ...(mergedTitle !== undefined ? { title: mergedTitle } : {}),
  };
}

export function basePlotlyLayout(isDark: boolean, extra?: Record<string, any>): Record<string, any> {
  const c = triColors(isDark);
  const fontFamily = 'Public Sans Variable, Public Sans, system-ui, sans-serif';
  const baseAxis = {
    color: c.muted,
    gridcolor: c.grid,
    linecolor: c.line,
    zerolinecolor: c.line,
    tickfont: {
      family: fontFamily,
      size: 12,
      color: c.muted,
    },
  };

  const axisKeys = new Set(['xaxis', 'yaxis', 'xaxis2', 'yaxis2']);
  const mergedAxes: Record<string, any> = {
    xaxis: mergePlotlyAxis(baseAxis, extra?.xaxis, c, fontFamily),
    yaxis: mergePlotlyAxis(baseAxis, extra?.yaxis, c, fontFamily),
  };
  if (extra?.xaxis2) {
    mergedAxes.xaxis2 = mergePlotlyAxis(baseAxis, extra.xaxis2, c, fontFamily);
  }
  if (extra?.yaxis2) {
    mergedAxes.yaxis2 = mergePlotlyAxis(baseAxis, extra.yaxis2, c, fontFamily);
  }

  return {
    autosize: true,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    colorway: [c.canDo, c.tested, c.safe, c.neutral, '#7C6FB0', '#2E7D9B'],
    font: {
      family: fontFamily,
      size: 12,
      color: c.ink,
    },
    hoverlabel: hoverLabelStyle(isDark),
    margin: { t: 28, r: 20, b: 48, l: 56 },
    legend: {
      orientation: 'h',
      yanchor: 'bottom',
      y: 1.02,
      xanchor: 'left',
      x: 0,
      font: { size: 12, color: c.muted },
    },
    ...mergedAxes,
    ...Object.fromEntries(
      Object.entries(extra ?? {}).filter(([k]) => !axisKeys.has(k) && k !== 'hoverlabel')
    ),
  };
}

export function basePlotlyConfig(extra?: Record<string, any>): Record<string, any> {
  return {
    responsive: true,
    displaylogo: false,
    topojsonURL: withBase('geo/'),
    modeBarButtonsToRemove: ['lasso2d', 'select2d', 'sendDataToCloud'],
    ...extra,
  };
}
