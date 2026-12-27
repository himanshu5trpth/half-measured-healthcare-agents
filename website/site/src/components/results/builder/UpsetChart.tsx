import { useState, type RefObject } from 'react';
import type { UpsetCombo, UpsetSpec } from '../../../lib/builder';

interface UpsetChartProps {
  spec: UpsetSpec;
  svgRef: RefObject<SVGSVGElement | null>;
  onSelectCombo: (label: string, ids: number[]) => void;
}

/** Interactive SVG UpSet plot displaying overlapping yes or no columns. */
export function UpsetChart({ spec, svgRef, onSelectCombo }: UpsetChartProps) {
  const [hovered, setHovered] = useState<UpsetCombo | null>(null);

  const labelW = 164;
  const setBarW = 84;
  const colStep = 28;
  const rowStep = 28;
  const topBarH = 148;
  const padTop = 38;
  const padRight = 24;
  const padBottom = 24;

  const matrixStartX = labelW + setBarW + 18;
  const matrixStartY = padTop + topBarH + 18;
  const width = Math.max(520, matrixStartX + spec.combos.length * colStep + padRight);
  const height = matrixStartY + spec.sets.length * rowStep + padBottom;

  const maxCombo = Math.max(1, ...spec.combos.map((c) => c.count));
  const maxSet = Math.max(1, ...spec.sets.map((s) => s.count));

  return (
    <div className="hmb-custom-svg-wrap">
      <div className="hmb-upset-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="hmb-upset-svg"
          role="group"
          aria-label={`${spec.title}. UpSet overlap chart across ${spec.sets.length} columns and ${spec.combos.length} combinations.`}
        >
          <text
            x={12}
            y={22}
            fill="var(--ink)"
            fontSize="14"
            fontWeight="650"
            fontFamily="var(--font-display)"
          >
            {spec.title}
          </text>

          {/* Horizontal baseline for intersection bars */}
          <line
            x1={matrixStartX - 6}
            x2={width - padRight + 6}
            y1={padTop + topBarH}
            y2={padTop + topBarH}
            stroke="var(--border-strong)"
            strokeWidth={1}
          />

          {/* Top intersection vertical bars */}
          {spec.combos.map((combo, ci) => {
            const cx = matrixStartX + ci * colStep + colStep / 2;
            const barH = (combo.count / maxCombo) * (topBarH - 22);
            const barY = padTop + topBarH - barH;
            const isHover = hovered?.key === combo.key;
            return (
              <g
                key={combo.key}
                className="hmb-upset-col"
                tabIndex={0}
                role="button"
                aria-label={`${combo.label}: ${combo.count} studies. Click to inspect studies.`}
                onClick={() => onSelectCombo(combo.label, combo.ids)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCombo(combo.label, combo.ids);
                  }
                }}
                onMouseEnter={() => setHovered(combo)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(combo)}
                onBlur={() => setHovered(null)}
              >
                <rect
                  x={cx - 10}
                  y={barY}
                  width={20}
                  height={Math.max(2, barH)}
                  rx={3}
                  fill={isHover ? 'var(--tested)' : 'var(--can-do)'}
                />
                <text
                  x={cx}
                  y={barY - 5}
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  aria-hidden="true"
                >
                  {combo.count}
                </text>
              </g>
            );
          })}

          {/* Set labels and horizontal set-size bars */}
          {spec.sets.map((setRow, ri) => {
            const ry = matrixStartY + ri * rowStep;
            const bw = (setRow.count / maxSet) * (setBarW - 26);
            return (
              <g key={setRow.key}>
                {ri % 2 === 0 && (
                  <rect
                    x={matrixStartX - 6}
                    y={ry - rowStep / 2}
                    width={spec.combos.length * colStep + 12}
                    height={rowStep}
                    rx={4}
                    fill="var(--well)"
                    opacity={0.7}
                  />
                )}
                <text
                  x={labelW - 8}
                  y={ry + 4}
                  textAnchor="end"
                  fill="var(--ink)"
                  fontSize="11"
                  fontFamily="var(--font-body)"
                >
                  {setRow.label.length > 22 ? `${setRow.label.slice(0, 21)}…` : setRow.label}
                </text>
                <rect
                  x={labelW + setBarW - bw}
                  y={ry - 7}
                  width={Math.max(2, bw)}
                  height={14}
                  rx={3}
                  fill="var(--safe)"
                  opacity={0.85}
                />
                <text
                  x={labelW + setBarW - bw - 4}
                  y={ry + 4}
                  textAnchor="end"
                  fill="var(--ink-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {setRow.count}
                </text>
              </g>
            );
          })}

          {/* Dot matrix */}
          {spec.combos.map((combo, ci) => {
            const cx = matrixStartX + ci * colStep + colStep / 2;
            const activeIndices = spec.sets
              .map((s, ri) => (combo.activeKeys.includes(s.key) ? ri : -1))
              .filter((ri) => ri >= 0);
            const isHover = hovered?.key === combo.key;
            return (
              <g
                key={`mat-${combo.key}`}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectCombo(combo.label, combo.ids)}
                onMouseEnter={() => setHovered(combo)}
                onMouseLeave={() => setHovered(null)}
              >
                {activeIndices.length > 1 && (
                  <line
                    x1={cx}
                    x2={cx}
                    y1={matrixStartY + Math.min(...activeIndices) * rowStep}
                    y2={matrixStartY + Math.max(...activeIndices) * rowStep}
                    stroke={isHover ? 'var(--tested)' : 'var(--ink)'}
                    strokeWidth={2}
                  />
                )}
                {spec.sets.map((s, ri) => {
                  const ry = matrixStartY + ri * rowStep;
                  const on = combo.activeKeys.includes(s.key);
                  return (
                    <circle
                      key={`${combo.key}-${s.key}`}
                      cx={cx}
                      cy={ry}
                      r={on ? 5.5 : 4}
                      fill={on ? (isHover ? 'var(--tested)' : 'var(--ink)') : 'var(--border)'}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="hmb-svg-readout" aria-live="polite">
        {hovered ? (
          <span>
            <strong>{hovered.count} studies</strong>: {hovered.label}
          </span>
        ) : (
          <span>Click any bar or column to open the matching studies list. Top 20 combinations shown.</span>
        )}
      </div>
    </div>
  );
}
