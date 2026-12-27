import { useState, type RefObject } from 'react';
import type { WaffleSpec } from '../../../lib/builder';
import { openStudyCard } from '../../../lib/studies';

interface WaffleChartProps {
  spec: WaffleSpec;
  svgRef: RefObject<SVGSVGElement | null>;
  onSelectGroup: (label: string, ids: number[]) => void;
}

/** Interactive SVG waffle grid where every square represents one study. */
export function WaffleChart({ spec, svgRef, onSelectGroup }: WaffleChartProps) {
  const [hovered, setHovered] = useState<{ cite: string; group: string; valueLabel: string; id: number } | null>(null);
  const cols = 15;
  const size = 24;
  const gap = 5;
  const padX = 16;
  const padY = 42;
  const rows = Math.max(1, Math.ceil(spec.squares.length / cols));
  const width = padX * 2 + cols * (size + gap) - gap;
  const height = padY + rows * (size + gap) + 16;

  return (
    <div className="hmb-custom-svg-wrap">
      <div className="hmb-waffle-legend" role="list" aria-label="Groups in waffle grid">
        {spec.groups.map((g) => (
          <button
            key={g.label}
            type="button"
            className="hmb-legend-chip"
            onClick={() => onSelectGroup(g.label, g.ids)}
          >
            <span className="hmb-legend-swatch" style={{ backgroundColor: g.color }} aria-hidden="true" />
            <span>{g.label}</span>
            <span className="hm-num hmb-legend-count">{g.count}</span>
          </button>
        ))}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="hmb-waffle-svg"
        role="group"
        aria-label={`${spec.title}. ${spec.squares.length} squares, one per study. Click a square to open the study card.`}
      >
        <text
          x={padX}
          y={24}
          fill="var(--ink)"
          fontSize="14"
          fontWeight="650"
          fontFamily="var(--font-display)"
        >
          {spec.title}
        </text>
        {spec.squares.map((sq, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const x = padX + c * (size + gap);
          const y = padY + r * (size + gap);
          const isActive = hovered?.id === sq.studyId;
          return (
            <rect
              key={sq.studyId}
              x={x}
              y={y}
              width={size}
              height={size}
              rx={4}
              fill={sq.color}
              stroke={isActive ? 'var(--ink)' : 'transparent'}
              strokeWidth={isActive ? 2 : 0}
              className="hmb-waffle-sq"
              tabIndex={0}
              role="button"
              aria-label={`Study ${sq.studyId}: ${sq.cite}, ${sq.valueLabel}. Click to open study card.`}
              onClick={() => openStudyCard(sq.studyId)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openStudyCard(sq.studyId);
                }
              }}
              onMouseEnter={() =>
                setHovered({ cite: sq.cite, group: sq.group, valueLabel: sq.valueLabel, id: sq.studyId })
              }
              onMouseLeave={() => setHovered(null)}
              onFocus={() =>
                setHovered({ cite: sq.cite, group: sq.group, valueLabel: sq.valueLabel, id: sq.studyId })
              }
              onBlur={() => setHovered(null)}
            />
          );
        })}
      </svg>

      <div className="hmb-svg-readout" aria-live="polite">
        {hovered ? (
          <span>
            <strong>{hovered.cite}</strong> (Study {hovered.id}): {hovered.valueLabel}
          </span>
        ) : (
          <span>Hover or click any square to open that study card. Click a legend chip to view the group list.</span>
        )}
      </div>
    </div>
  );
}
