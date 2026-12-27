import { useEffect, useRef, useState } from 'react';
import {
  basePlotlyConfig,
  basePlotlyLayout,
  loadPlotly,
  useThemeState,
  withReadableHoverLabels,
} from '../../lib/plotly';
import { attachHtmlTooltip } from '../../lib/plotlyTooltip';

export interface GraphProps {
  traces: any[];
  layout?: Record<string, any>;
  config?: Record<string, any>;
  label: string;
  height?: number;
  onPick?: (ids: number[]) => void;
  build?: (isDark: boolean) => { traces: any[]; layout?: Record<string, any> };
}

export default function Graph({
  traces,
  layout,
  config,
  label,
  height = 360,
  onPick,
  build,
}: GraphProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const { isDark, themeReady } = useThemeState();
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const lastThemeRef = useRef<boolean | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !themeReady) return;
    const el = boxRef.current;
    if (!el) return;
    let alive = true;
    let P: any = null;
    let detachTooltip: (() => void) | null = null;

    const render = async () => {
      P = await loadPlotly();
      if (!alive || !boxRef.current) return;
      if (lastThemeRef.current !== null && lastThemeRef.current !== isDark) {
        try {
          P.purge(el);
        } catch {
          // Safe cleanup before theme rebuild
        }
      }
      lastThemeRef.current = isDark;
      const built = build ? build(isDark) : { traces, layout };
      const finalTraces = withReadableHoverLabels(built.traces, isDark);
      const finalLayout = basePlotlyLayout(isDark, built.layout);
      const finalConfig = basePlotlyConfig(config);
      await P.react(el, finalTraces, finalLayout, finalConfig);
      if (!alive) return;
      setReady(true);

      const gd = el as any;
      if (typeof gd.removeAllListeners === 'function') {
        gd.removeAllListeners('plotly_click');
      }
      if (detachTooltip) detachTooltip();
      detachTooltip = attachHtmlTooltip(el);
      if (typeof gd.on === 'function') {
        gd.on('plotly_click', (ev: any) => {
          if (!pickRef.current || !ev?.points) return;
          const ids: number[] = [];
          for (const pt of ev.points) {
            const cd = pt.customdata;
            if (Array.isArray(cd)) {
              for (const item of cd) {
                const num = Number(item);
                if (Number.isFinite(num)) ids.push(num);
              }
            } else if (cd !== undefined && cd !== null && Number.isFinite(Number(cd))) {
              ids.push(Number(cd));
            }
          }
          const unique = [...new Set(ids)];
          if (unique.length) pickRef.current(unique);
        });
      }
    };

    render();

    return () => {
      alive = false;
      if (detachTooltip) {
        detachTooltip();
        detachTooltip = null;
      }
      if (P && el) {
        try {
          P.purge(el);
        } catch {
          // Safe cleanup on rapid unmount
        }
      }
    };
  }, [visible, themeReady, isDark, traces, layout, config, build]);

  const minH = Math.max(320, height);

  return (
    <div className="res-plot-box" style={{ minHeight: minH }}>
      {!ready && (
        <div
          className="res-plot-skeleton"
          style={{ minHeight: minH, position: 'absolute', inset: 0, pointerEvents: 'none' }}
          aria-hidden="true"
        >
          <span>Loading interactive chart...</span>
        </div>
      )}
      <div
        ref={boxRef}
        role="img"
        aria-label={label}
        style={{ width: '100%', minHeight: minH, height }}
      />
    </div>
  );
}
