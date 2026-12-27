import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { blueprintParts } from '../../lib/studies';
import Diagram from './Diagram';
import Fit from './Fit';
import { PartDirectory, PartPanel } from './Panel';
import Tour from './Tour';
import './blueprint.css';

const VALID_PART_IDS = new Set(blueprintParts.map((p) => p.id));

function syncPartQuery(partId: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (partId) {
      url.searchParams.set('part', partId);
    } else {
      url.searchParams.delete('part');
    }
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history errors in restricted contexts
  }
}

export default function BlueprintApp() {
  const workbenchRef = useRef<HTMLDivElement | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [focusTargetId, setFocusTargetId] = useState<string | null>(null);
  const [focusSeq, setFocusSeq] = useState(0);
  const [tourIndex, setTourIndex] = useState<number | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);
  const [highlightLabel, setHighlightLabel] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Sync prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Read ?part= and ?parts= deep links on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const rawPart = params.get('part');
      if (rawPart && VALID_PART_IDS.has(rawPart)) {
        setOpenId(rawPart);
        setFocusTargetId(rawPart);
        setFocusSeq((n) => n + 1);
      }

      const rawParts = params.get('parts');
      if (rawParts) {
        const parsed = rawParts
          .split(',')
          .map((item) => item.trim())
          .filter((item, idx, arr) => VALID_PART_IDS.has(item) && arr.indexOf(item) === idx);
        if (parsed.length > 0) {
          setHighlightedIds(parsed);
          setHighlightLabel(`Showing ${parsed.length} highlighted parts from your link.`);
        }
      }
    } catch {
      // Ignore malformed URLs
    }
  }, []);

  const activePart = useMemo(
    () => (openId ? blueprintParts.find((p) => p.id === openId) ?? null : null),
    [openId]
  );

  const selectPart = useCallback((partId: string, scrollToTop = false) => {
    if (!VALID_PART_IDS.has(partId)) return;
    setOpenId(partId);
    setFocusTargetId(partId);
    setFocusSeq((n) => n + 1);
    syncPartQuery(partId);
    setTourIndex((prev) => {
      if (prev === null) return null;
      const idx = blueprintParts.findIndex((p) => p.id === partId);
      return idx >= 0 ? idx : prev;
    });
    if (scrollToTop && workbenchRef.current) {
      workbenchRef.current.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }, [reducedMotion]);

  const handleClosePanel = useCallback(() => {
    setOpenId(null);
    setTourIndex(null);
    syncPartQuery(null);
  }, []);

  const handleStartTour = useCallback(() => {
    const first = blueprintParts[0];
    setTourIndex(0);
    setOpenId(first.id);
    setFocusTargetId(first.id);
    setFocusSeq((n) => n + 1);
    syncPartQuery(first.id);
    workbenchRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, [reducedMotion]);

  const handleTourPrev = useCallback(() => {
    setTourIndex((prev) => {
      if (prev === null || prev <= 0) return prev;
      const nextIdx = prev - 1;
      const part = blueprintParts[nextIdx];
      setOpenId(part.id);
      setFocusTargetId(part.id);
      setFocusSeq((n) => n + 1);
      syncPartQuery(part.id);
      return nextIdx;
    });
  }, []);

  const handleTourNext = useCallback(() => {
    setTourIndex((prev) => {
      if (prev === null || prev >= blueprintParts.length - 1) return prev;
      const nextIdx = prev + 1;
      const part = blueprintParts[nextIdx];
      setOpenId(part.id);
      setFocusTargetId(part.id);
      setFocusSeq((n) => n + 1);
      syncPartQuery(part.id);
      return nextIdx;
    });
  }, []);

  const handleLeaveTour = useCallback(() => {
    setTourIndex(null);
  }, []);

  const handleHighlight = useCallback(
    (ids: string[], label: string) => {
      setHighlightedIds(ids);
      setHighlightLabel(label);
      if (workbenchRef.current) {
        workbenchRef.current.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    },
    [reducedMotion]
  );

  const handleClearHighlights = useCallback(() => {
    setHighlightedIds([]);
    setHighlightLabel(null);
  }, []);

  return (
    <div style={{ display: 'grid', gap: '24px' }}>
      <div ref={workbenchRef} className="bp-workbench">
        <div className="bp-diagram-column">
          <Tour
            tourIndex={tourIndex}
            onStart={handleStartTour}
            onPrev={handleTourPrev}
            onNext={handleTourNext}
            onLeave={handleLeaveTour}
          />
          <Diagram
            openId={openId}
            focusTargetId={focusTargetId}
            focusSeq={focusSeq}
            highlightedIds={highlightedIds}
            highlightLabel={highlightLabel}
            reducedMotion={reducedMotion}
            onSelect={(id) => selectPart(id, false)}
            onClearHighlights={handleClearHighlights}
          />
        </div>

        <div className="bp-panel-column">
          <PartPanel
            part={activePart}
            onClose={handleClosePanel}
            onStartTour={handleStartTour}
            onOpenStep={(id) => selectPart(id, false)}
          />
        </div>
      </div>

      <PartDirectory
        openId={openId}
        highlightedIds={highlightedIds}
        onSelect={(id) => selectPart(id, true)}
      />

      <Fit
        openId={openId}
        onHighlight={handleHighlight}
        onSelectPart={(id) => selectPart(id, true)}
      />
    </div>
  );
}
