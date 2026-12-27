/**
 * Crisp native HTML floating tooltip for Plotly plots.
 * Avoids Microsoft Edge / Chromium GPU DirectWrite bugs where SVG <g class="hovertext">
 * <tspan> text can render blank inside variable-font tooltips.
 */

interface TooltipSegment {
  text: string;
  bold: boolean;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&minus;/gi, '−')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&middot;/gi, '·')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function parseFormattedLines(raw: string): TooltipSegment[][] {
  const cleaned = raw.replace(/<extra>[\s\S]*?<\/extra>/gi, '').trim();
  if (!cleaned) return [];
  const rawLines = cleaned.split(/<br\s*\/?>/i);
  const lines: TooltipSegment[][] = [];

  for (const rawLine of rawLines) {
    const segments: TooltipSegment[] = [];
    const tokenRe = /(<\/?(?:b|strong)>|<[^>]+>)/gi;
    let boldDepth = 0;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tokenRe.exec(rawLine)) !== null) {
      if (match.index > lastIndex) {
        const txt = decodeHtmlEntities(rawLine.slice(lastIndex, match.index));
        if (txt) segments.push({ text: txt, bold: boldDepth > 0 });
      }
      const tag = match[1].toLowerCase();
      if (tag === '<b>' || tag === '<strong>') boldDepth += 1;
      else if (tag === '</b>' || tag === '</strong>') boldDepth = Math.max(0, boldDepth - 1);
      lastIndex = match.index + match[0].length;
    }
    if (lastIndex < rawLine.length) {
      const txt = decodeHtmlEntities(rawLine.slice(lastIndex));
      if (txt) segments.push({ text: txt, bold: boldDepth > 0 });
    }
    if (segments.length > 0 && segments.some((s) => s.text.trim().length > 0)) {
      lines.push(segments);
    }
  }
  return lines;
}

function extractLinesFromHoverLayer(plotEl: HTMLElement): TooltipSegment[][] {
  const groups = plotEl.querySelectorAll('.hoverlayer g.hovertext text');
  const out: TooltipSegment[][] = [];

  groups.forEach((textEl) => {
    const unformatted = textEl.getAttribute('data-unformatted');
    if (unformatted && unformatted.trim()) {
      const parsed = parseFormattedLines(unformatted);
      if (parsed.length > 0) {
        out.push(...parsed);
        return;
      }
    }
    const tspanLines = textEl.querySelectorAll('tspan.line');
    if (tspanLines.length > 0) {
      tspanLines.forEach((ln, idx) => {
        const txt = (ln.textContent ?? '').trim();
        if (txt) out.push([{ text: txt, bold: idx === 0 }]);
      });
    } else {
      const txt = (textEl.textContent ?? '').trim();
      if (txt) out.push([{ text: txt, bold: false }]);
    }
  });

  return out;
}

function extractLinesFromEvent(ev: any): TooltipSegment[][] {
  const pts: any[] = Array.isArray(ev?.points) ? ev.points : [];
  if (pts.length === 0) return [];
  const out: TooltipSegment[][] = [];

  for (const pt of pts.slice(0, 6)) {
    const traceType = pt?.data?.type;
    if (traceType === 'choropleth') {
      const name = pt.text ?? pt.location ?? '';
      const val = pt.z;
      if (name) out.push([{ text: String(name), bold: true }]);
      if (val !== undefined && val !== null) {
        out.push([{ text: `${val} ${Number(val) === 1 ? 'study' : 'studies'}`, bold: false }]);
      }
      continue;
    }
    if (traceType === 'scattergeo' && pt.text) {
      out.push([{ text: String(pt.text), bold: true }]);
      continue;
    }
    if (typeof pt.hovertext === 'string' && pt.hovertext.trim()) {
      out.push(...parseFormattedLines(pt.hovertext));
      continue;
    }
    if (typeof pt.text === 'string' && pt.text.trim()) {
      out.push(...parseFormattedLines(pt.text));
      continue;
    }
    const label = pt.label ?? pt.y ?? pt.x ?? pt.name ?? '';
    const value = pt.value ?? pt.z ?? (pt.label !== undefined ? pt.value : pt.x);
    if (label !== '' && label !== undefined) {
      out.push([{ text: String(label), bold: true }]);
    }
    if (value !== undefined && value !== null && String(value) !== String(label)) {
      const series = pt?.data?.name && pt.data.name !== 'trace 0' ? `${pt.data.name}: ` : '';
      out.push([{ text: `${series}${value}`, bold: false }]);
    }
  }

  return out;
}

export function attachHtmlTooltip(plotEl: HTMLElement): () => void {
  if (typeof document === 'undefined' || !plotEl) return () => {};

  plotEl.setAttribute('data-html-tooltip', 'true');

  const tip = document.createElement('div');
  tip.className = 'hm-plot-tooltip';
  tip.setAttribute('data-testid', 'plot-html-tooltip');
  tip.setAttribute('aria-hidden', 'true');
  tip.hidden = true;
  document.body.appendChild(tip);

  let visible = false;
  let lastClientX = 0;
  let lastClientY = 0;
  let rafId = 0;

  const positionTooltip = (clientX: number, clientY: number) => {
    const pad = 12;
    const offsetX = 14;
    const offsetY = 14;
    const tw = tip.offsetWidth || 120;
    const th = tip.offsetHeight || 44;

    let left = clientX + offsetX;
    if (left + tw + pad > window.innerWidth) {
      left = clientX - tw - offsetX;
    }
    left = Math.max(pad, Math.min(window.innerWidth - tw - pad, left));

    let top = clientY - th * 0.5;
    if (top < pad) top = clientY + offsetY;
    top = Math.max(pad, Math.min(window.innerHeight - th - pad, top));

    tip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  };

  const hide = () => {
    visible = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    tip.hidden = true;
    tip.replaceChildren();
  };

  const renderLines = (lines: TooltipSegment[][], clientX: number, clientY: number) => {
    if (lines.length === 0) {
      hide();
      return;
    }
    const frag = document.createDocumentFragment();
    for (const segs of lines) {
      const row = document.createElement('div');
      row.className = 'hm-plot-tooltip-line';
      for (const seg of segs) {
        if (seg.bold) {
          const strong = document.createElement('strong');
          strong.textContent = seg.text;
          row.appendChild(strong);
        } else {
          row.appendChild(document.createTextNode(seg.text));
        }
      }
      frag.appendChild(row);
    }
    tip.replaceChildren(frag);
    tip.hidden = false;
    visible = true;
    positionTooltip(clientX, clientY);
  };

  const handleHover = (ev: any) => {
    const mouseEv = ev?.event as MouseEvent | PointerEvent | undefined;
    if (mouseEv && Number.isFinite(mouseEv.clientX) && Number.isFinite(mouseEv.clientY)) {
      lastClientX = mouseEv.clientX;
      lastClientY = mouseEv.clientY;
    }
    if (rafId) cancelAnimationFrame(rafId);
    // Wait one micro-frame so Plotly populates .hoverlayer g.hovertext data-unformatted
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      const fromSvg = extractLinesFromHoverLayer(plotEl);
      const lines = fromSvg.length > 0 ? fromSvg : extractLinesFromEvent(ev);
      if (lines.length === 0) {
        hide();
        return;
      }
      let cx = lastClientX;
      let cy = lastClientY;
      if (!cx && !cy) {
        const rect = plotEl.getBoundingClientRect();
        cx = rect.left + rect.width * 0.5;
        cy = rect.top + rect.height * 0.5;
      }
      renderLines(lines, cx, cy);
    });
  };

  const handlePointerMove = (ev: PointerEvent) => {
    lastClientX = ev.clientX;
    lastClientY = ev.clientY;
    if (visible) {
      positionTooltip(lastClientX, lastClientY);
    }
  };

  const gd = plotEl as any;
  if (typeof gd.on === 'function') {
    gd.on('plotly_hover', handleHover);
    gd.on('plotly_unhover', hide);
  }
  plotEl.addEventListener('pointermove', handlePointerMove, { passive: true });
  plotEl.addEventListener('pointerleave', hide, { passive: true });
  window.addEventListener('scroll', hide, { passive: true });
  window.addEventListener('resize', hide, { passive: true });

  return () => {
    hide();
    plotEl.removeEventListener('pointermove', handlePointerMove);
    plotEl.removeEventListener('pointerleave', hide);
    window.removeEventListener('scroll', hide);
    window.removeEventListener('resize', hide);
    if (typeof gd.removeListener === 'function') {
      gd.removeListener('plotly_hover', handleHover);
      gd.removeListener('plotly_unhover', hide);
    }
    tip.remove();
  };
}
