import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { withBase } from '../../lib/base';
import { blueprintParts, type BlueprintPart } from '../../lib/studies';

const DIAGRAM_WIDTH = 778;
const DIAGRAM_HEIGHT = 462;
const MIN_SCALE = 1;
const MAX_SCALE = 3;
const ZOOM_STEP = 0.35;
const DRAG_THRESHOLD_PX = 6;
const CONTAINER_IDS = new Set(['core', 'users', 'context']);

// Sort container boxes first so nested parts (memory, knowledge, handoff) stay on top and clickable.
const ORDERED_PARTS: BlueprintPart[] = [
  ...blueprintParts.filter((p) => CONTAINER_IDS.has(p.id)),
  ...blueprintParts.filter((p) => !CONTAINER_IDS.has(p.id)),
];

interface Offset {
  x: number;
  y: number;
}

interface DiagramProps {
  openId: string | null;
  focusTargetId: string | null;
  focusSeq: number;
  highlightedIds: string[];
  highlightLabel: string | null;
  reducedMotion: boolean;
  onSelect: (partId: string) => void;
  onClearHighlights: () => void;
}

function clampOffset(offset: Offset, scale: number, width: number, height: number): Offset {
  if (scale <= 1.001 || width <= 0 || height <= 0) {
    return { x: 0, y: 0 };
  }
  const maxX = ((scale - 1) * width) / 2;
  const maxY = ((scale - 1) * height) / 2;
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
}

function applyRubberBand(value: number, limit: number): number {
  if (value > limit) return limit + (value - limit) * 0.25;
  if (value < -limit) return -limit + (value + limit) * 0.25;
  return value;
}

function boxToSvgRect(part: BlueprintPart) {
  return {
    x: (part.box.left / 100) * DIAGRAM_WIDTH,
    y: (part.box.top / 100) * DIAGRAM_HEIGHT,
    width: (part.box.width / 100) * DIAGRAM_WIDTH,
    height: (part.box.height / 100) * DIAGRAM_HEIGHT,
  };
}

export default function Diagram({
  openId,
  focusTargetId,
  focusSeq,
  highlightedIds,
  highlightLabel,
  reducedMotion,
  onSelect,
  onClearHighlights,
}: DiagramProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const scaleRef = useRef(scale);
  const offsetRef = useRef(offset);
  scaleRef.current = scale;
  offsetRef.current = offset;

  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    didDrag: boolean;
    captured: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const highlightSet = useMemo(() => new Set(highlightedIds), [highlightedIds]);
  const activePart = useMemo(
    () => (openId ? blueprintParts.find((p) => p.id === openId) ?? null : null),
    [openId]
  );

  const getViewportSize = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return { width: 0, height: 0 };
    const rect = el.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  }, []);

  const setZoomClamped = useCallback(
    (nextScaleRaw: number, focusPoint?: Offset) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Number(nextScaleRaw.toFixed(2))));
      const { width, height } = getViewportSize();
      if (nextScale <= 1.001) {
        setScale(1);
        setOffset({ x: 0, y: 0 });
        return;
      }
      const prevScale = scaleRef.current;
      const prevOffset = offsetRef.current;
      let nextOffset = prevOffset;
      if (focusPoint && width > 0 && height > 0) {
        const cx = focusPoint.x - width / 2;
        const cy = focusPoint.y - height / 2;
        const ratio = nextScale / prevScale;
        nextOffset = {
          x: cx - (cx - prevOffset.x) * ratio,
          y: cy - (cy - prevOffset.y) * ratio,
        };
      } else {
        const ratio = nextScale / prevScale;
        nextOffset = {
          x: prevOffset.x * ratio,
          y: prevOffset.y * ratio,
        };
      }
      setScale(nextScale);
      setOffset(clampOffset(nextOffset, nextScale, width, height));
    },
    [getViewportSize]
  );

  const handleReset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setTilt({ rx: 0, ry: 0 });
  }, []);

  // Center active part smoothly when zoomed and focusTargetId changes (tour, directory, deep link)
  useEffect(() => {
    if (!focusTargetId) return;
    const part = blueprintParts.find((p) => p.id === focusTargetId);
    if (!part) return;
    const currentScale = scaleRef.current;
    if (currentScale <= 1.01) return;
    const { width, height } = getViewportSize();
    if (width <= 0 || height <= 0) return;

    const partCenterX = ((part.box.left + part.box.width / 2) / 100) * width;
    const partCenterY = ((part.box.top + part.box.height / 2) / 100) * height;
    const desired: Offset = {
      x: (width / 2 - partCenterX) * currentScale,
      y: (height / 2 - partCenterY) * currentScale,
    };
    setOffset(clampOffset(desired, currentScale, width, height));
  }, [focusTargetId, focusSeq, getViewportSize]);

  // Wheel zoom (Ctrl/Meta held or already zoomed)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      if (!ev.ctrlKey && !ev.metaKey && scaleRef.current <= 1.01) return;
      ev.preventDefault();
      const rect = el.getBoundingClientRect();
      const delta = ev.deltaY < 0 ? 0.22 : -0.22;
      setZoomClamped(scaleRef.current + delta, {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoomClamped]);

  // Disable tilt if reduced motion turns on
  useEffect(() => {
    if (reducedMotion && tiltEnabled) {
      setTiltEnabled(false);
      setTilt({ rx: 0, ry: 0 });
    }
  }, [reducedMotion, tiltEnabled]);

  const onPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    suppressClickRef.current = false;
    gestureRef.current = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      originX: offsetRef.current.x,
      originY: offsetRef.current.y,
      didDrag: false,
      captured: false,
    };
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (tiltEnabled && !reducedMotion && el && ev.pointerType === 'mouse' && !dragging) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = (ev.clientX - rect.left) / rect.width - 0.5;
        const ny = (ev.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -ny * 7, ry: nx * 9 });
      }
    }

    const g = gestureRef.current;
    if (!g || g.pointerId !== ev.pointerId) return;
    if (scaleRef.current <= 1.01) return;

    const dx = ev.clientX - g.startX;
    const dy = ev.clientY - g.startY;
    if (!g.didDrag && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      g.didDrag = true;
      suppressClickRef.current = true;
      setDragging(true);
      if (el && !g.captured) {
        try {
          el.setPointerCapture(ev.pointerId);
          g.captured = true;
        } catch {
          // Ignore capture errors in non-standard pointer events
        }
      }
    }

    if (!g.didDrag) return;
    const { width, height } = getViewportSize();
    const maxX = ((scaleRef.current - 1) * width) / 2;
    const maxY = ((scaleRef.current - 1) * height) / 2;
    setOffset({
      x: applyRubberBand(g.originX + dx, maxX),
      y: applyRubberBand(g.originY + dy, maxY),
    });
  };

  const finishPointer = (ev: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== ev.pointerId) return;
    const el = viewportRef.current;
    if (el && g.captured) {
      try {
        el.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    const { width, height } = getViewportSize();
    if (g.didDrag) {
      setOffset((prev) => clampOffset(prev, scaleRef.current, width, height));
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    setDragging(false);
    gestureRef.current = null;
  };

  const onPointerLeave = () => {
    if (tiltEnabled) {
      setTilt({ rx: 0, ry: 0 });
    }
  };

  const isZoomed = scale > 1.01;
  const stageTransform = [
    tiltEnabled && !reducedMotion
      ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`
      : '',
    `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
    `scale(${scale.toFixed(3)})`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="bp-diagram-shell">
      <div className="bp-toolbar" role="toolbar" aria-label="Diagram controls">
        <div className="bp-toolbar-group">
          <button
            type="button"
            className="bp-tool-btn"
            aria-label="Zoom out"
            disabled={scale <= MIN_SCALE}
            onClick={() => setZoomClamped(scale - ZOOM_STEP)}
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <span className="bp-zoom-readout hm-mono" aria-live="polite">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            className="bp-tool-btn"
            aria-label="Zoom in"
            disabled={scale >= MAX_SCALE}
            onClick={() => setZoomClamped(scale + ZOOM_STEP)}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="bp-tool-btn"
            onClick={handleReset}
            disabled={!isZoomed && !tiltEnabled}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="bp-toolbar-group">
          <button
            type="button"
            className="bp-tool-btn"
            aria-pressed={tiltEnabled}
            disabled={reducedMotion}
            title={reducedMotion ? 'Tilt disabled because reduced motion is on' : 'Toggle gentle 3D perspective'}
            onClick={() => {
              setTiltEnabled((prev) => {
                if (prev) setTilt({ rx: 0, ry: 0 });
                return !prev;
              });
            }}
          >
            <Box size={13} aria-hidden="true" />
            <span>Tilt 3D</span>
          </button>
        </div>
      </div>

      {highlightedIds.length > 0 && (
        <div className="bp-highlight-banner" role="status">
          <span>
            {highlightLabel ?? `${highlightedIds.length} parts highlighted on the diagram.`}
          </span>
          <button type="button" className="bp-tool-btn" onClick={onClearHighlights}>
            <X size={13} aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      )}

      <div className="bp-frame">
        <div
          ref={viewportRef}
          className={`bp-viewport${isZoomed ? ' is-zoomed' : ''}${dragging ? ' is-dragging' : ''}`}
          data-testid="blueprint-viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishPointer}
          onPointerCancel={finishPointer}
          onPointerLeave={onPointerLeave}
        >
          <div
            className={`bp-stage${dragging ? '' : ' is-animated'}`}
            style={{ transform: stageTransform }}
          >
            <div className="bp-stage-inner">
              <img
                src={withBase('architecture.svg')}
                alt="Reference architecture diagram with 35 parts"
                width={DIAGRAM_WIDTH}
                height={DIAGRAM_HEIGHT}
                className="bp-diagram-img"
                draggable={false}
              />

              <svg
                className="bp-overlay-svg"
                viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
                aria-hidden="true"
                focusable="false"
              >
                {highlightedIds.map((id) => {
                  const part = blueprintParts.find((p) => p.id === id);
                  if (!part) return null;
                  const rect = boxToSvgRect(part);
                  return (
                    <rect
                      key={`hl-${id}`}
                      x={rect.x - 1.5}
                      y={rect.y - 1.5}
                      width={rect.width + 3}
                      height={rect.height + 3}
                      rx="5"
                      fill="#0b7a68"
                      fillOpacity="0.08"
                      stroke="#0b7a68"
                      strokeWidth="2"
                      strokeOpacity="0.72"
                    />
                  );
                })}

                {activePart && (() => {
                  const rect = boxToSvgRect(activePart);
                  return (
                    <rect
                      className="bp-active-halo"
                      x={rect.x - 3}
                      y={rect.y - 3}
                      width={rect.width + 6}
                      height={rect.height + 6}
                      rx="6"
                      fill="none"
                      stroke="#1858b8"
                      strokeWidth="3"
                    />
                  );
                })()}
              </svg>

              {ORDERED_PARTS.map((part) => {
                const isActive = part.id === openId;
                const isHighlighted = highlightSet.has(part.id);
                const isContainer = CONTAINER_IDS.has(part.id);
                const zIndex = isContainer ? 1 : isActive ? 3 : 2;
                return (
                  <button
                    key={part.id}
                    type="button"
                    aria-label={part.title}
                    aria-pressed={isActive}
                    data-part-id={part.id}
                    className={`bp-hitbox${isActive ? ' is-active' : ''}${
                      isHighlighted ? ' is-highlighted' : ''
                    }`}
                    style={{
                      left: `${part.box.left}%`,
                      top: `${part.box.top}%`,
                      width: `${part.box.width}%`,
                      height: `${part.box.height}%`,
                      zIndex,
                    }}
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      onSelect(part.id);
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="bp-diagram-caption">
        <div className="bp-key-row">
          <span className="bp-key-item">
            <span className="bp-key-swatch active" aria-hidden="true" />
            <span>Selected part</span>
          </span>
          <span className="bp-key-item">
            <span className="bp-key-swatch highlight" aria-hidden="true" />
            <span>Highlighted match</span>
          </span>
        </div>
        <span>
          {isZoomed
            ? 'Drag to pan. Hold Ctrl and scroll to zoom.'
            : 'Click any box, press Tab and Enter, or pick from the list below.'}
        </span>
      </div>
    </div>
  );
}
