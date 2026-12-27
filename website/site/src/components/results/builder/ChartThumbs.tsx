/** Crisp miniature geometric SVG thumbnails for all 42 chart types. */
interface ChartThumbProps {
  id: string;
}

export function ChartThumb({ id }: ChartThumbProps) {
  const c1 = 'var(--can-do)';
  const c2 = 'var(--tested)';
  const c3 = 'var(--safe)';
  const muted = 'var(--border-strong)';

  let body;
  switch (id) {
    case 'bar':
      body = (
        <>
          <rect x="6" y="14" width="7" height="14" rx="1" fill={c1} />
          <rect x="16" y="7" width="7" height="21" rx="1" fill={c1} opacity="0.8" />
          <rect x="26" y="11" width="7" height="17" rx="1" fill={c1} opacity="0.6" />
          <rect x="36" y="18" width="7" height="10" rx="1" fill={c1} opacity="0.45" />
        </>
      );
      break;
    case 'barh':
      body = (
        <>
          <rect x="6" y="5" width="32" height="5" rx="1" fill={c1} />
          <rect x="6" y="12" width="24" height="5" rx="1" fill={c1} opacity="0.8" />
          <rect x="6" y="19" width="18" height="5" rx="1" fill={c1} opacity="0.6" />
          <rect x="6" y="26" width="11" height="4" rx="1" fill={c1} opacity="0.45" />
        </>
      );
      break;
    case 'grouped':
      body = (
        <>
          <rect x="6" y="12" width="5" height="16" rx="1" fill={c1} />
          <rect x="12" y="18" width="5" height="10" rx="1" fill={c2} />
          <rect x="22" y="6" width="5" height="22" rx="1" fill={c1} />
          <rect x="28" y="14" width="5" height="14" rx="1" fill={c2} />
          <rect x="38" y="16" width="5" height="12" rx="1" fill={c1} />
        </>
      );
      break;
    case 'stacked':
      body = (
        <>
          <rect x="7" y="18" width="8" height="10" fill={c1} />
          <rect x="7" y="11" width="8" height="7" fill={c2} />
          <rect x="20" y="14" width="8" height="14" fill={c1} />
          <rect x="20" y="6" width="8" height="8" fill={c2} />
          <rect x="33" y="20" width="8" height="8" fill={c1} />
          <rect x="33" y="14" width="8" height="6" fill={c3} />
        </>
      );
      break;
    case 'stacked100':
      body = (
        <>
          <rect x="7" y="5" width="8" height="23" fill={c3} opacity="0.5" />
          <rect x="7" y="11" width="8" height="9" fill={c2} />
          <rect x="7" y="20" width="8" height="8" fill={c1} />
          <rect x="20" y="5" width="8" height="23" fill={c3} opacity="0.5" />
          <rect x="20" y="9" width="8" height="7" fill={c2} />
          <rect x="20" y="16" width="8" height="12" fill={c1} />
          <rect x="33" y="5" width="8" height="23" fill={c3} opacity="0.5" />
          <rect x="33" y="15" width="8" height="6" fill={c2} />
          <rect x="33" y="21" width="8" height="7" fill={c1} />
        </>
      );
      break;
    case 'lollipop':
      body = (
        <>
          <line x1="6" y1="8" x2="34" y2="8" stroke={c1} strokeWidth="1.8" />
          <circle cx="35" cy="8" r="2.8" fill={c1} />
          <line x1="6" y1="16" x2="26" y2="16" stroke={c1} strokeWidth="1.8" />
          <circle cx="27" cy="16" r="2.8" fill={c1} />
          <line x1="6" y1="24" x2="18" y2="24" stroke={c1} strokeWidth="1.8" />
          <circle cx="19" cy="24" r="2.8" fill={c1} />
        </>
      );
      break;
    case 'dot':
      body = (
        <>
          <line x1="8" y1="10" x2="40" y2="10" stroke={muted} strokeWidth="1" strokeDasharray="2 2" />
          <line x1="8" y1="18" x2="40" y2="18" stroke={muted} strokeWidth="1" strokeDasharray="2 2" />
          <line x1="8" y1="26" x2="40" y2="26" stroke={muted} strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="16" cy="10" r="2.6" fill={c1} />
          <circle cx="32" cy="10" r="2.6" fill={c2} />
          <circle cx="24" cy="18" r="2.6" fill={c1} />
          <circle cx="38" cy="18" r="2.6" fill={c2} />
          <circle cx="12" cy="26" r="2.6" fill={c1} />
          <circle cx="28" cy="26" r="2.6" fill={c2} />
        </>
      );
      break;
    case 'polarbar':
      body = (
        <>
          <circle cx="24" cy="16" r="12" fill="none" stroke={muted} strokeWidth="0.9" />
          <path d="M24 16 L24 4 A12 12 0 0 1 35 12 Z" fill={c1} opacity="0.88" />
          <path d="M24 16 L33 17 A9 9 0 0 1 26 25 Z" fill={c2} opacity="0.85" />
          <path d="M24 16 L22 23 A7 7 0 0 1 17 16 Z" fill={c3} opacity="0.8" />
          <path d="M24 16 L15 14 A10 10 0 0 1 23 6 Z" fill={c1} opacity="0.55" />
        </>
      );
      break;
    case 'waffle':
      body = (
        <>
          {[0, 1, 2, 3, 4].map((r) =>
            [0, 1, 2, 3, 4, 5, 6].map((c) => {
              const idx = r * 7 + c;
              const fill = idx < 15 ? c1 : idx < 27 ? c2 : c3;
              return <rect key={`${r}-${c}`} x={9 + c * 4.5} y={6 + r * 4.5} width="3.5" height="3.5" rx="0.6" fill={fill} />;
            })
          )}
        </>
      );
      break;
    case 'line':
      body = (
        <>
          <polyline points="6,24 16,17 26,19 36,9 42,11" fill="none" stroke={c1} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="6,27 16,23 26,15 36,18 42,14" fill="none" stroke={c2} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    case 'area':
      body = (
        <>
          <path d="M6 27 L6 20 L16 14 L26 16 L36 8 L42 10 L42 27 Z" fill={c1} opacity="0.28" />
          <polyline points="6,20 16,14 26,16 36,8 42,10" fill="none" stroke={c1} strokeWidth="1.6" />
          <path d="M6 27 L6 23 L16 21 L26 19 L36 16 L42 17 L42 27 Z" fill={c2} opacity="0.35" />
        </>
      );
      break;
    case 'slope':
      body = (
        <>
          <line x1="12" y1="22" x2="36" y2="8" stroke={c1} strokeWidth="1.8" />
          <line x1="12" y1="12" x2="36" y2="20" stroke={c3} strokeWidth="1.8" />
          <line x1="12" y1="25" x2="36" y2="15" stroke={c2} strokeWidth="1.8" />
          <circle cx="12" cy="22" r="2.2" fill={c1} />
          <circle cx="36" cy="8" r="2.2" fill={c1} />
          <circle cx="12" cy="12" r="2.2" fill={c3} />
          <circle cx="36" cy="20" r="2.2" fill={c3} />
        </>
      );
      break;
    case 'pie':
      body = (
        <>
          <path d="M24 16 L24 4 A12 12 0 1 1 13 21 Z" fill={c1} />
          <path d="M24 16 L13 21 A12 12 0 0 1 16 7 Z" fill={c2} />
          <path d="M24 16 L16 7 A12 12 0 0 1 24 4 Z" fill={c3} />
        </>
      );
      break;
    case 'donut':
      body = (
        <>
          <circle cx="24" cy="16" r="10" fill="none" stroke={c1} strokeWidth="5" strokeDasharray="36 63" />
          <circle cx="24" cy="16" r="10" fill="none" stroke={c2} strokeWidth="5" strokeDasharray="16 63" strokeDashoffset="-36" />
          <circle cx="24" cy="16" r="10" fill="none" stroke={c3} strokeWidth="5" strokeDasharray="11 63" strokeDashoffset="-52" />
        </>
      );
      break;
    case 'treemap':
      body = (
        <>
          <rect x="6" y="5" width="21" height="22" rx="1" fill={c1} opacity="0.85" />
          <rect x="29" y="5" width="13" height="12" rx="1" fill={c2} opacity="0.85" />
          <rect x="29" y="19" width="7" height="8" rx="1" fill={c3} opacity="0.85" />
          <rect x="38" y="19" width="4" height="8" rx="1" fill={c1} opacity="0.45" />
        </>
      );
      break;
    case 'sunburst':
      body = (
        <>
          <circle cx="24" cy="16" r="12" fill={c1} opacity="0.3" />
          <path d="M24 16 L24 4 A12 12 0 0 1 36 16 Z" fill={c1} opacity="0.7" />
          <path d="M24 16 L36 16 A12 12 0 0 1 18 26 Z" fill={c2} opacity="0.7" />
          <circle cx="24" cy="16" r="6" fill={c3} opacity="0.85" />
          <circle cx="24" cy="16" r="3" fill="var(--surface)" />
        </>
      );
      break;
    case 'icicle':
      body = (
        <>
          <rect x="6" y="4" width="36" height="6" rx="0.8" fill={c1} opacity="0.45" />
          <rect x="6" y="12" width="20" height="7" rx="0.8" fill={c1} opacity="0.85" />
          <rect x="27" y="12" width="15" height="7" rx="0.8" fill={c2} opacity="0.85" />
          <rect x="6" y="21" width="11" height="6" rx="0.8" fill={c3} opacity="0.85" />
          <rect x="18" y="21" width="8" height="6" rx="0.8" fill={c2} opacity="0.55" />
          <rect x="27" y="21" width="15" height="6" rx="0.8" fill={c1} opacity="0.6" />
        </>
      );
      break;
    case 'funnel':
      body = (
        <>
          <polygon points="7,5 41,5 36,11 12,11" fill={c1} />
          <polygon points="12,12 36,12 32,18 16,18" fill={c2} />
          <polygon points="16,19 32,19 28,25 20,25" fill={c3} />
          <polygon points="20,26 28,26 26,30 22,30" fill={c1} opacity="0.6" />
        </>
      );
      break;
    case 'heatmap':
      body = (
        <>
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const op = [0.95, 0.45, 0.7, 0.25, 0.3, 0.85, 0.5, 0.9, 0.6, 0.2, 0.95, 0.4][r * 4 + c];
              return <rect key={`${r}-${c}`} x={8 + c * 8.2} y={5 + r * 7.8} width="7.2" height="6.8" rx="1" fill={c1} opacity={op} />;
            })
          )}
        </>
      );
      break;
    case 'bubblematrix':
      body = (
        <>
          <circle cx="13" cy="9" r="3.6" fill={c1} />
          <circle cx="24" cy="9" r="2.2" fill={c1} opacity="0.6" />
          <circle cx="35" cy="9" r="3" fill={c1} opacity="0.85" />
          <circle cx="13" cy="18" r="2" fill={c2} opacity="0.6" />
          <circle cx="24" cy="18" r="4" fill={c2} />
          <circle cx="35" cy="18" r="2.4" fill={c2} opacity="0.7" />
          <circle cx="13" cy="26" r="2.8" fill={c3} opacity="0.8" />
          <circle cx="24" cy="26" r="2.4" fill={c3} opacity="0.6" />
          <circle cx="35" cy="26" r="3.6" fill={c3} />
        </>
      );
      break;
    case 'parcats':
      body = (
        <>
          <rect x="6" y="5" width="4" height="10" fill={c1} />
          <rect x="6" y="18" width="4" height="9" fill={c2} />
          <rect x="38" y="6" width="4" height="8" fill={c3} />
          <rect x="38" y="17" width="4" height="10" fill={c1} />
          <path d="M10 9 C22 9 26 20 38 20" stroke={c1} strokeWidth="3.5" fill="none" opacity="0.55" />
          <path d="M10 22 C22 22 26 10 38 10" stroke={c2} strokeWidth="3.5" fill="none" opacity="0.55" />
        </>
      );
      break;
    case 'sankey':
      body = (
        <>
          <rect x="5" y="5" width="3.5" height="22" fill={c1} />
          <rect x="22" y="5" width="3.5" height="10" fill={c2} />
          <rect x="22" y="18" width="3.5" height="9" fill={c3} />
          <rect x="39" y="8" width="3.5" height="16" fill={c1} opacity="0.85" />
          <path d="M8.5 10 C15 10 16 10 22 10" stroke={c2} strokeWidth="4" fill="none" opacity="0.45" />
          <path d="M8.5 21 C15 21 16 22 22 22" stroke={c3} strokeWidth="4" fill="none" opacity="0.45" />
          <path d="M25.5 10 C32 10 33 14 39 14" stroke={c1} strokeWidth="3.5" fill="none" opacity="0.45" />
          <path d="M25.5 22 C32 22 33 19 39 19" stroke={c1} strokeWidth="3" fill="none" opacity="0.35" />
        </>
      );
      break;
    case 'upset':
      body = (
        <>
          <rect x="15" y="4" width="4" height="12" fill={c1} />
          <rect x="23" y="8" width="4" height="8" fill={c1} opacity="0.8" />
          <rect x="31" y="10" width="4" height="6" fill={c1} opacity="0.6" />
          <rect x="39" y="12" width="4" height="4" fill={c1} opacity="0.45" />
          <line x1="17" y1="20" x2="17" y2="28" stroke={c2} strokeWidth="1.5" />
          <line x1="25" y1="20" x2="25" y2="24" stroke={c2} strokeWidth="1.5" />
          <circle cx="17" cy="20" r="2" fill={c2} />
          <circle cx="17" cy="28" r="2" fill={c2} />
          <circle cx="25" cy="20" r="2" fill={c2} />
          <circle cx="25" cy="24" r="2" fill={c2} />
          <circle cx="33" cy="24" r="2" fill={c2} />
          <circle cx="41" cy="28" r="2" fill={muted} />
        </>
      );
      break;
    case 'radar':
      body = (
        <>
          <polygon points="24,4 37,12 33,26 15,26 11,12" fill="none" stroke={muted} strokeWidth="1" />
          <polygon points="24,7 34,14 29,24 18,22 14,13" fill={c1} opacity="0.35" stroke={c1} strokeWidth="1.5" />
          <polygon points="24,10 31,15 30,23 19,25 16,15" fill={c2} opacity="0.28" stroke={c2} strokeWidth="1.4" />
        </>
      );
      break;
    case 'histogram':
      body = (
        <>
          <rect x="6" y="21" width="6" height="7" fill={c1} opacity="0.7" />
          <rect x="12" y="13" width="6" height="15" fill={c1} opacity="0.85" />
          <rect x="18" y="6" width="6" height="22" fill={c1} />
          <rect x="24" y="11" width="6" height="17" fill={c1} opacity="0.85" />
          <rect x="30" y="18" width="6" height="10" fill={c1} opacity="0.65" />
          <rect x="36" y="23" width="6" height="5" fill={c1} opacity="0.45" />
        </>
      );
      break;
    case 'box':
      body = (
        <>
          <line x1="14" y1="5" x2="14" y2="27" stroke={c1} strokeWidth="1.4" />
          <rect x="9" y="11" width="10" height="10" fill={c1} opacity="0.35" stroke={c1} strokeWidth="1.4" />
          <line x1="9" y1="16" x2="19" y2="16" stroke={c1} strokeWidth="1.8" />
          <line x1="34" y1="8" x2="34" y2="26" stroke={c2} strokeWidth="1.4" />
          <rect x="29" y="12" width="10" height="8" fill={c2} opacity="0.35" stroke={c2} strokeWidth="1.4" />
          <line x1="29" y1="15" x2="39" y2="15" stroke={c2} strokeWidth="1.8" />
        </>
      );
      break;
    case 'violin':
      body = (
        <>
          <path d="M15 5 C20 11 22 15 15 27 C8 15 10 11 15 5 Z" fill={c1} opacity="0.4" stroke={c1} strokeWidth="1.4" />
          <path d="M33 6 C39 13 38 19 33 26 C28 19 27 13 33 6 Z" fill={c2} opacity="0.4" stroke={c2} strokeWidth="1.4" />
        </>
      );
      break;
    case 'strip':
      body = (
        <>
          <circle cx="13" cy="21" r="2" fill={c1} />
          <circle cx="16" cy="14" r="2" fill={c1} />
          <circle cx="12" cy="10" r="2" fill={c1} />
          <circle cx="15" cy="24" r="2" fill={c1} />
          <circle cx="31" cy="16" r="2" fill={c2} />
          <circle cx="34" cy="9" r="2" fill={c2} />
          <circle cx="30" cy="12" r="2" fill={c2} />
          <circle cx="35" cy="22" r="2" fill={c2} />
        </>
      );
      break;
    case 'ridge':
      body = (
        <>
          <path d="M6 12 Q18 3 28 10 T42 12 Z" fill={c1} opacity="0.45" stroke={c1} strokeWidth="1.3" />
          <path d="M6 20 Q22 10 30 18 T42 20 Z" fill={c2} opacity="0.5" stroke={c2} strokeWidth="1.3" />
          <path d="M6 28 Q16 19 28 24 T42 28 Z" fill={c3} opacity="0.55" stroke={c3} strokeWidth="1.3" />
        </>
      );
      break;
    case 'ecdf':
      body = (
        <polyline
          points="6,27 12,27 12,21 20,21 20,15 29,15 29,9 38,9 38,6 42,6"
          fill="none"
          stroke={c1}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      );
      break;
    case 'scatter':
      body = (
        <>
          <circle cx="11" cy="22" r="2.3" fill={c1} />
          <circle cx="17" cy="17" r="2.3" fill={c2} />
          <circle cx="22" cy="14" r="2.3" fill={c1} />
          <circle cx="28" cy="18" r="2.3" fill={c3} />
          <circle cx="32" cy="11" r="2.3" fill={c2} />
          <circle cx="39" cy="8" r="2.3" fill={c1} />
        </>
      );
      break;
    case 'bubble':
      body = (
        <>
          <circle cx="13" cy="21" r="3.6" fill={c1} opacity="0.7" />
          <circle cx="24" cy="14" r="5.2" fill={c2} opacity="0.7" />
          <circle cx="36" cy="11" r="2.8" fill={c3} opacity="0.8" />
          <circle cx="33" cy="22" r="3.2" fill={c1} opacity="0.55" />
        </>
      );
      break;
    case 'hist2d':
      body = (
        <>
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const dist = Math.abs(r - 1.5) + Math.abs(c - 2);
              const op = Math.max(0.12, 1 - dist * 0.24);
              return <rect key={`${r}-${c}`} x={6 + c * 7.2} y={4 + r * 6} width="6.5" height="5.3" fill={c1} opacity={op} />;
            })
          )}
        </>
      );
      break;
    case 'contour':
      body = (
        <>
          <ellipse cx="24" cy="16" rx="16" ry="11" fill={c1} opacity="0.16" stroke={c1} strokeWidth="1.2" />
          <ellipse cx="24" cy="16" rx="11" ry="7.2" fill={c1} opacity="0.28" stroke={c1} strokeWidth="1.2" />
          <ellipse cx="24" cy="16" rx="5.5" ry="3.6" fill={c1} opacity="0.6" />
        </>
      );
      break;
    case 'splom':
      body = (
        <>
          <rect x="7" y="5" width="15" height="10" fill="none" stroke={muted} strokeWidth="1" />
          <rect x="7" y="17" width="15" height="10" fill="none" stroke={muted} strokeWidth="1" />
          <rect x="26" y="17" width="15" height="10" fill="none" stroke={muted} strokeWidth="1" />
          <circle cx="12" cy="12" r="1.4" fill={c1} />
          <circle cx="17" cy="8" r="1.4" fill={c1} />
          <circle cx="11" cy="24" r="1.4" fill={c2} />
          <circle cx="18" cy="20" r="1.4" fill={c2} />
          <circle cx="31" cy="22" r="1.4" fill={c3} />
          <circle cx="37" cy="19" r="1.4" fill={c3} />
        </>
      );
      break;
    case 'parcoords':
      body = (
        <>
          <line x1="8" y1="5" x2="8" y2="27" stroke={muted} strokeWidth="1" />
          <line x1="24" y1="5" x2="24" y2="27" stroke={muted} strokeWidth="1" />
          <line x1="40" y1="5" x2="40" y2="27" stroke={muted} strokeWidth="1" />
          <polyline points="8,10 24,20 40,9" fill="none" stroke={c1} strokeWidth="1.4" />
          <polyline points="8,19 24,8 40,16" fill="none" stroke={c2} strokeWidth="1.4" />
          <polyline points="8,24 24,14 40,22" fill="none" stroke={c3} strokeWidth="1.4" />
        </>
      );
      break;
    case 'scatter3d':
      body = (
        <>
          <polygon points="24,4 40,12 40,22 24,29 8,22 8,12" fill="none" stroke={muted} strokeWidth="1.1" />
          <circle cx="18" cy="15" r="2.2" fill={c1} />
          <circle cx="28" cy="12" r="2.4" fill={c2} />
          <circle cx="25" cy="21" r="2" fill={c3} />
          <circle cx="32" cy="18" r="2.1" fill={c1} />
        </>
      );
      break;
    case 'bubble3d':
      body = (
        <>
          <polygon points="24,4 40,12 40,22 24,29 8,22 8,12" fill="none" stroke={muted} strokeWidth="1.1" />
          <circle cx="18" cy="16" r="3.8" fill={c1} opacity="0.75" />
          <circle cx="29" cy="13" r="3" fill={c2} opacity="0.8" />
          <circle cx="27" cy="22" r="2.5" fill={c3} opacity="0.85" />
        </>
      );
      break;
    case 'bar3d':
      body = (
        <>
          <polygon points="10,24 18,20 18,12 10,16" fill={c1} opacity="0.85" />
          <polygon points="18,20 26,24 26,16 18,12" fill={c1} opacity="0.55" />
          <polygon points="24,26 32,22 32,6 24,10" fill={c2} opacity="0.9" />
          <polygon points="32,22 40,26 40,10 32,6" fill={c2} opacity="0.55" />
        </>
      );
      break;
    case 'surface':
      body = (
        <>
          <path d="M6 23 C14 14 22 6 30 14 T42 18 L42 26 L6 26 Z" fill={c1} opacity="0.3" stroke={c1} strokeWidth="1.4" />
          <path d="M6 21 C15 16 24 12 32 18 T42 20" fill="none" stroke={c2} strokeWidth="1.3" />
        </>
      );
      break;
    case 'ternary':
      body = (
        <>
          <polygon points="24,4 42,27 6,27" fill="none" stroke={muted} strokeWidth="1.3" />
          <circle cx="20" cy="16" r="2" fill={c1} />
          <circle cx="26" cy="19" r="2" fill={c2} />
          <circle cx="17" cy="23" r="2" fill={c3} />
          <circle cx="30" cy="22" r="2" fill={c1} />
        </>
      );
      break;
    case 'map':
      body = (
        <>
          <ellipse cx="24" cy="16" rx="18" ry="11" fill="var(--well)" stroke={muted} strokeWidth="1.2" />
          <path d="M12 13 Q16 9 19 14 L17 20 L13 18 Z" fill={c1} opacity="0.85" />
          <path d="M23 11 Q29 8 34 13 L33 17 L28 19 L25 22 L22 17 Z" fill={c2} opacity="0.8" />
          <circle cx="34" cy="21" r="2.2" fill={c3} />
        </>
      );
      break;
    default:
      body = <rect x="8" y="8" width="32" height="16" rx="2" fill={c1} opacity="0.4" />;
  }

  return (
    <svg
      viewBox="0 0 48 32"
      width="48"
      height="32"
      aria-hidden="true"
      className="hmb-thumb-svg"
      focusable="false"
    >
      {body}
    </svg>
  );
}
