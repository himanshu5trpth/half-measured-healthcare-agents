import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, Square } from 'lucide-react';
import blueprintRaw from '../../content-in/blueprint.json';
import { withBase } from '../../lib/base';
import ModeSwitch from '../ModeSwitch';
import { getChoiceIndex, isWrongStep, labelOf, textOf, type ChoiceKey, type DemoState, type DemoStory } from '../../lib/demo';
import type { BlueprintPart } from '../../lib/studies';

const DIAGRAM_WIDTH = 778;
const DIAGRAM_HEIGHT = 462;

const PARTS_BY_ID = new Map<string, BlueprintPart>(
  (blueprintRaw.parts as BlueprintPart[]).map((part) => [part.id, part])
);

interface StepBoxInfo {
  stepIndex: number;
  partId: string;
  title: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  areaPct: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface PlayBlueprintStageProps {
  story: DemoStory;
  state: DemoState;
  reducedMotion: boolean;
  ending: { bad: boolean; outcome: string; lesson: string };
  controls: ReactNode;
  mode: 'concise' | 'verbose';
  onChoose: (option: ChoiceKey) => void;
  onContinue: () => void;
  onJumpToStep: (stepIndex: number) => void;
}

function makeCurvePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const bend = Math.min(22, Math.max(10, dist * 0.1));
  const nx = (-dy / dist) * bend;
  const ny = (dx / dist) * bend;
  const qx = Math.max(10, Math.min(DIAGRAM_WIDTH - 10, mx + nx));
  const qy = Math.max(10, Math.min(DIAGRAM_HEIGHT - 10, my + ny));
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** The card after a decision. Each one waits for Continue */
function resultCard(story: DemoStory, phase: DemoState['phase'], part: string) {
  const { allow, stop } = story.choice;
  switch (phase) {
    case 'answered':
      return { tone: 'is-settled', id: 'choice-result-card', badge: `Your choice: ${stop.label}`, head: stop.result, text: '' };
    case 'failed':
      return { tone: 'is-wrong', id: 'wrong-ending-card', badge: `How it ends after ${allow.label}`, head: allow.ending, text: allow.result };
    case 'traced':
      return { tone: 'is-wrong', id: 'trace-back-card', badge: 'Where it went wrong', head: `At the decision before ${part}`, text: allow.why };
    case 'corrected':
      return { tone: 'is-settled', id: 'correct-decision-card', badge: `The correct decision: ${stop.label}`, head: stop.result.replace(/^(Right|Good catch)\. /, ''), text: '' };
    default:
      return null;
  }
}

export default function PlayBlueprintStage({
  story,
  state,
  reducedMotion,
  ending,
  controls,
  mode,
  onChoose,
  onContinue,
  onJumpToStep,
}: PlayBlueprintStageProps) {
  const [hoverStepIdx, setHoverStepIdx] = useState<number | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  // On a small screen the card stands below the diagram, so it is brought into view when it opens
  useEffect(() => {
    overlayRef.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [state.phase, reducedMotion]);

  const stepBoxes = useMemo<StepBoxInfo[]>(() => {
    const list: StepBoxInfo[] = [];
    story.steps.forEach((step, index) => {
      const part = PARTS_BY_ID.get(step.part);
      if (!part) return;
      const x = (part.box.left / 100) * DIAGRAM_WIDTH;
      const y = (part.box.top / 100) * DIAGRAM_HEIGHT;
      const w = (part.box.width / 100) * DIAGRAM_WIDTH;
      const h = (part.box.height / 100) * DIAGRAM_HEIGHT;
      list.push({
        stepIndex: index,
        partId: step.part,
        title: part.title,
        leftPct: part.box.left,
        topPct: part.box.top,
        widthPct: part.box.width,
        heightPct: part.box.height,
        areaPct: part.box.width * part.box.height,
        x,
        y,
        w,
        h,
        cx: x + w / 2,
        cy: y + h / 2,
      });
    });
    return list;
  }, [story]);

  const findHitStepIndex = (clientX: number, clientY: number, el: HTMLDivElement): number | null => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const px = ((clientX - rect.left) / rect.width) * 100;
    const py = ((clientY - rect.top) / rect.height) * 100;
    let best: StepBoxInfo | null = null;
    for (const item of stepBoxes) {
      const inside =
        px >= item.leftPct - 0.6 &&
        px <= item.leftPct + item.widthPct + 0.6 &&
        py >= item.topPct - 0.6 &&
        py <= item.topPct + item.heightPct + 0.6;
      if (inside) {
        if (!best || item.areaPct < best.areaPct) {
          best = item;
        }
      }
    }
    return best ? best.stepIndex : null;
  };

  const handleCanvasClick = (ev: React.MouseEvent<HTMLDivElement>) => {
    const hit = findHitStepIndex(ev.clientX, ev.clientY, ev.currentTarget);
    if (hit !== null) {
      onJumpToStep(hit);
    }
  };

  const handleCanvasMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (ev.pointerType !== 'mouse') return;
    const hit = findHitStepIndex(ev.clientX, ev.clientY, ev.currentTarget);
    setHoverStepIdx(hit);
  };

  const reachedMaxIndex =
    state.phase === 'done'
      ? story.steps.length - 1
      : state.step;

  const activeIndex =
    state.phase === 'running' && state.step >= 0 && state.step < story.steps.length
      ? state.step
      : null;

  const askingIndex =
    ['asking', 'answered', 'traced', 'corrected'].includes(state.phase) &&
    state.step + 1 < story.steps.length
      ? state.step + 1
      : null;

  const activeBox = activeIndex !== null ? stepBoxes.find((b) => b.stepIndex === activeIndex) ?? null : null;
  const askingBox = askingIndex !== null ? stepBoxes.find((b) => b.stepIndex === askingIndex) ?? null : null;
  const focusBox = activeBox ?? askingBox;
  // The card never covers the part that it talks about
  const cardOnTop = focusBox !== null && focusBox.cy > DIAGRAM_HEIGHT * 0.52;

  const previewSegments = useMemo(() => {
    const segs: string[] = [];
    for (let i = 1; i < stepBoxes.length; i++) {
      const prev = stepBoxes[i - 1];
      const curr = stepBoxes[i];
      segs.push(makeCurvePath(prev.cx, prev.cy, curr.cx, curr.cy));
    }
    return segs;
  }, [stepBoxes]);

  const reachedSegments = useMemo(() => {
    const segs: Array<{ key: string; d: string; isOff: boolean; isCurrent: boolean; isWrong: boolean }> = [];
    for (let i = 1; i < stepBoxes.length; i++) {
      const prev = stepBoxes[i - 1];
      const curr = stepBoxes[i];
      if (curr.stepIndex > reachedMaxIndex) break;
      const isOff = state.off.has(curr.partId);
      segs.push({
        key: `${prev.stepIndex}-${curr.stepIndex}`,
        d: makeCurvePath(prev.cx, prev.cy, curr.cx, curr.cy),
        isOff,
        isCurrent: activeIndex === curr.stepIndex,
        isWrong: isWrongStep(state, story, curr.stepIndex),
      });
    }
    return segs;
  }, [stepBoxes, reachedMaxIndex, state, story, activeIndex]);

  const activeTravelSegment =
    activeIndex !== null && activeIndex > 0
      ? reachedSegments.find((s) => s.isCurrent) ?? null
      : null;

  const choiceIndex = getChoiceIndex(story);
  const tracePath = useMemo(() => {
    // From the last step back to the decision, as one line
    const back = stepBoxes.filter((b) => b.stepIndex >= choiceIndex).reverse();
    return back
      .slice(1)
      .map((box, i) => makeCurvePath(back[i].cx, back[i].cy, box.cx, box.cy))
      .map((d, i) => (i === 0 ? d : d.slice(d.indexOf('Q') >= 0 ? d.indexOf('Q') : d.indexOf('L'))))
      .join(' ');
  }, [stepBoxes, choiceIndex]);

  const currentStep = activeIndex !== null ? story.steps[activeIndex] : null;
  const currentStepOff = currentStep ? state.off.has(currentStep.part) : false;
  const currentWrong = activeIndex !== null && isWrongStep(state, story, activeIndex);
  const card = resultCard(story, state.phase, askingIndex !== null ? PARTS_BY_ID.get(story.steps[askingIndex].part)?.title ?? '' : '');
  const askingStep = askingIndex !== null ? story.steps[askingIndex] : null;
  const askingTitle = askingStep ? (PARTS_BY_ID.get(askingStep.part)?.title ?? askingStep.part) : '';

  return (
    <div className="hm-bp-stage-card" id="play-stage" data-testid="play-blueprint-stage">
      {controls}

      {/* What happens in this step, right above the diagram */}
      <div
        className={`hm-bp-live-caption${currentStepOff || currentWrong || state.phase === 'failed' || state.phase === 'traced' ? ' is-off' : ''}`}
        data-testid="play-blueprint-caption"
      >
        <ModeSwitch place="demo" />
        {currentStep && activeBox ? (
          <>
            <p className="hm-bp-caption-part">
              {state.step + 1}. {activeBox.title}
              {currentWrong ? `, after ${story.choice.allow.label}` : currentStepOff ? ' (off)' : ''}
            </p>
            <p className="hm-bp-caption-text">
              {currentStepOff || currentWrong ? '' : `${labelOf(currentStep, mode)} `}
              <strong>{textOf(currentStep, state.off, currentWrong)}</strong>
            </p>
          </>
        ) : askingBox ? (
          <>
            <p className="hm-bp-caption-part">Decision before {askingTitle}</p>
            <p className="hm-bp-caption-text">
              {state.phase === 'asking'
                ? 'The run waits for you.'
                : state.phase === 'traced'
                  ? 'The run goes back to the point where it took the wrong turn.'
                  : state.phase === 'corrected'
                    ? 'From here, the run takes the correct route.'
                    : `Your choice: ${story.choice.stop.label}.`}
            </p>
          </>
        ) : state.phase === 'failed' ? (
          <>
            <p className="hm-bp-caption-part">A bad end</p>
            <p className="hm-bp-caption-text">The run is over, and something is wrong.</p>
          </>
        ) : state.phase === 'done' ? (
          <>
            <p className="hm-bp-caption-part">Finished</p>
            <p className="hm-bp-caption-text">Click on a number below to read a step again.</p>
          </>
        ) : (
          <>
            <p className="hm-bp-caption-part">{story.title}</p>
            <p className="hm-bp-caption-text">Press Play, or click on a part of the diagram.</p>
          </>
        )}
      </div>

      <div className="hm-bp-canvas-frame">
        <div
          className={`hm-bp-canvas${hoverStepIdx !== null ? ' is-clickable' : ''}`}
          onClick={handleCanvasClick}
          onPointerMove={handleCanvasMove}
          onPointerLeave={() => setHoverStepIdx(null)}
        >
          <img
            src={withBase('architecture.svg')}
            alt="Reference architecture blueprint showing live signal flow"
            width={DIAGRAM_WIDTH}
            height={DIAGRAM_HEIGHT}
            className="hm-bp-img"
            draggable={false}
          />

          <svg
            className="hm-bp-overlay"
            viewBox={`0 0 ${DIAGRAM_WIDTH} ${DIAGRAM_HEIGHT}`}
            aria-hidden="true"
            focusable="false"
          >
            {/* The lines run between the boxes and never over their text */}
            <defs>
              <mask id="hm-between-boxes" maskUnits="userSpaceOnUse" x="0" y="0" width={DIAGRAM_WIDTH} height={DIAGRAM_HEIGHT}>
                <rect width={DIAGRAM_WIDTH} height={DIAGRAM_HEIGHT} fill="#fff" />
                {[...PARTS_BY_ID.values()].map((part) => (
                  <rect
                    key={part.id}
                    x={`${part.box.left}%`}
                    y={`${part.box.top}%`}
                    width={`${part.box.width}%`}
                    height={`${part.box.height}%`}
                    rx="4"
                    fill="#000"
                  />
                ))}
              </mask>
            </defs>

            {/* Subtle route preview connecting all steps of this case */}
            <g mask="url(#hm-between-boxes)">
            {previewSegments.map((d, idx) => (
              <path
                key={`preview-${idx}`}
                d={d}
                fill="none"
                stroke="#647996"
                strokeOpacity="0.22"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            ))}
            </g>

            {/* Step box states across the architecture */}
            {stepBoxes.map((box) => {
              const isOff = state.off.has(box.partId);
              const isReached = state.phase === 'done' || box.stepIndex <= state.step;
              const isActive = activeIndex === box.stepIndex;
              const isAsking = askingIndex === box.stepIndex;
              const isHovered = hoverStepIdx === box.stepIndex;

              if (isOff) {
                const offW = 28;
                const offH = 14;
                const offX = clamp(box.x + box.w - offW + 2, 3, DIAGRAM_WIDTH - offW - 3);
                const offY = clamp(box.y - 7, 3, DIAGRAM_HEIGHT - offH - 3);
                return (
                  <g
                    key={`box-${box.stepIndex}-${box.partId}`}
                    data-part={box.partId}
                    data-state="off"
                  >
                    <rect
                      x={box.x - 2}
                      y={box.y - 2}
                      width={box.w + 4}
                      height={box.h + 4}
                      rx="5"
                      fill="#B45714"
                      fillOpacity={isActive ? '0.2' : '0.13'}
                      stroke="#B45714"
                      strokeWidth={isActive ? '3.2' : '2.4'}
                      strokeDasharray="6 3.5"
                    />
                    <rect
                      x={offX}
                      y={offY}
                      width={offW}
                      height={offH}
                      rx="4"
                      fill="#8F420C"
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                    <text
                      x={offX + offW / 2}
                      y={offY + 10.2}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="8.8"
                      fontWeight="700"
                      fontFamily="Azeret Mono Variable, Azeret Mono, monospace"
                    >
                      OFF
                    </text>
                  </g>
                );
              }

              if (isReached && !isActive) {
                const tone = isWrongStep(state, story, box.stepIndex) ? '#B3261E' : '#0B7A68';
                const idxX = clamp(box.x - 1, 3, DIAGRAM_WIDTH - 19);
                const idxY = clamp(box.y - 7, 3, DIAGRAM_HEIGHT - 17);
                return (
                  <g
                    key={`box-${box.stepIndex}-${box.partId}`}
                    data-part={box.partId}
                    data-state="reached"
                  >
                    <rect
                      x={box.x - 1.5}
                      y={box.y - 1.5}
                      width={box.w + 3}
                      height={box.h + 3}
                      rx="5"
                      fill={tone}
                      fillOpacity="0.11"
                      stroke={tone}
                      strokeWidth={isHovered ? '2.5' : '2'}
                      strokeOpacity="0.82"
                    />
                    <rect
                      x={idxX}
                      y={idxY}
                      width="16"
                      height="13.5"
                      rx="3.5"
                      fill={tone}
                      stroke="#FFFFFF"
                      strokeWidth="0.9"
                    />
                    <text
                      x={idxX + 8}
                      y={idxY + 9.8}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="Azeret Mono Variable, Azeret Mono, monospace"
                    >
                      {box.stepIndex + 1}
                    </text>
                  </g>
                );
              }

              if (!isActive && !isAsking) {
                return (
                  <g
                    key={`box-${box.stepIndex}-${box.partId}`}
                    data-part={box.partId}
                    data-state="upcoming"
                  >
                    <rect
                      x={box.x - 1}
                      y={box.y - 1}
                      width={box.w + 2}
                      height={box.h + 2}
                      rx="5"
                      fill={isHovered ? '#1858B8' : 'none'}
                      fillOpacity={isHovered ? '0.07' : '0'}
                      stroke="#1858B8"
                      strokeWidth={isHovered ? '2' : '1.4'}
                      strokeOpacity={isHovered ? '0.62' : '0.3'}
                      strokeDasharray="3.5 3"
                    />
                  </g>
                );
              }

              return null;
            })}

            {/* Reached signal lines */}
            <g mask="url(#hm-between-boxes)">
            {reachedSegments.map((seg) => {
              const color = seg.isWrong ? '#B3261E' : seg.isOff ? '#B45714' : seg.isCurrent ? '#1858B8' : '#0B7A68';
              return (
                <g key={`seg-${seg.key}`}>
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={color}
                    strokeOpacity="0.22"
                    strokeWidth={seg.isCurrent ? '7' : '5'}
                    strokeLinecap="round"
                  />
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={color}
                    strokeOpacity="0.92"
                    strokeWidth={seg.isCurrent ? '2.8' : '2.1'}
                    strokeDasharray={seg.isOff ? '5 4' : undefined}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

            {/* Animated pulse orb moving along active signal line */}
            {!reducedMotion && activeTravelSegment && (
              <g>
                <circle
                  r="6.5"
                  fill={activeTravelSegment.isWrong ? '#B3261E' : activeTravelSegment.isOff ? '#B45714' : '#1858B8'}
                  fillOpacity="0.28"
                >
                  <animateMotion
                    dur="1.45s"
                    repeatCount="indefinite"
                    path={activeTravelSegment.d}
                  />
                </circle>
                <circle
                  r="3.6"
                  fill={activeTravelSegment.isWrong ? '#B3261E' : activeTravelSegment.isOff ? '#B45714' : '#1858B8'}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                >
                  <animateMotion
                    dur="1.45s"
                    repeatCount="indefinite"
                    path={activeTravelSegment.d}
                  />
                </circle>
              </g>
            )}

            {/* The way back to the decision */}
            {state.phase === 'traced' && tracePath && (
              <g data-testid="trace-back-line">
                <path d={tracePath} fill="none" stroke="#B3261E" strokeWidth="2.6" strokeDasharray="6 4" strokeLinecap="round" />
                {!reducedMotion && (
                  <circle r="5" fill="#B3261E" stroke="#FFFFFF" strokeWidth="1.2">
                    <animateMotion dur="2.6s" repeatCount="indefinite" path={tracePath} />
                  </circle>
                )}
              </g>
            )}
            </g>

            {/* Spotlight border + callout tag for currently active or decision-paused box */}
            {focusBox && (() => {
              const isOff = state.off.has(focusBox.partId);
              const isPause = askingBox?.stepIndex === focusBox.stepIndex && activeBox === null;
              const isTraced = state.phase === 'traced';
              const isWrong = isTraced || currentWrong;
              const accent = isWrong ? '#B3261E' : state.phase === 'corrected' || state.phase === 'answered' ? '#0B7A68' : isOff || isPause ? '#B45714' : '#1858B8';
              const tagLabel = isTraced
                ? `Wrong turn before Step ${focusBox.stepIndex + 1}: ${focusBox.title}`
                : isPause
                ? `Decision before Step ${focusBox.stepIndex + 1}: ${focusBox.title}`
                : `Step ${focusBox.stepIndex + 1}: ${focusBox.title}${isOff ? ' (OFF)' : ''}`;
              const tagW = clamp(tagLabel.length * 6.1 + 18, 108, 300);
              const tagH = 19;
              const tagX = clamp(focusBox.cx - tagW / 2, 4, DIAGRAM_WIDTH - tagW - 4);
              const tagY =
                focusBox.y >= 26
                  ? focusBox.y - tagH - 6
                  : clamp(focusBox.y + focusBox.h + 6, 4, DIAGRAM_HEIGHT - tagH - 4);

              return (
                <g data-part={focusBox.partId} data-state={isPause ? 'asking' : 'active'}>
                  <rect
                    x={focusBox.x - 5.5}
                    y={focusBox.y - 5.5}
                    width={focusBox.w + 11}
                    height={focusBox.h + 11}
                    rx="8"
                    fill="none"
                    stroke={accent}
                    strokeOpacity="0.28"
                    strokeWidth="5"
                  >
                    {!reducedMotion && (
                      <animate attributeName="stroke-opacity" values="0.45;0.12;0.45" dur="1.6s" repeatCount="indefinite" />
                    )}
                  </rect>
                  <rect
                    x={focusBox.x - 2}
                    y={focusBox.y - 2}
                    width={focusBox.w + 4}
                    height={focusBox.h + 4}
                    rx="6"
                    fill={accent}
                    fillOpacity="0.11"
                    stroke={accent}
                    strokeWidth="3"
                    strokeDasharray={isOff || isPause ? '6 3.5' : undefined}
                  />
                  <rect
                    x={tagX}
                    y={tagY}
                    width={tagW}
                    height={tagH}
                    rx="5"
                    fill={isWrong ? '#8C1D18' : '#0E1A2B'}
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                  <text
                    x={tagX + tagW / 2}
                    y={tagY + 13}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="650"
                    fontFamily="Public Sans Variable, Public Sans, system-ui, sans-serif"
                  >
                    {tagLabel}
                  </text>
                </g>
              );
            })()}
          </svg>

        </div>

          {/* In-diagram floating pause question & immediate response overlay — zero scrolling! */}
          {state.phase === 'asking' && (
            <div
              ref={overlayRef}
              id="play-choice"
              className={`hm-bp-choice-overlay${cardOnTop ? ' is-top' : ''}`}
              role="dialog"
              aria-modal="false"
              aria-label="Decision point on blueprint"
              data-testid="choice-pause-card"
            >
              <div className="hm-bp-choice-badge">
                <span className="hm-bp-choice-dot" aria-hidden="true" />
                <span>
                  This is where the agent pauses{askingTitle ? ` · ${askingTitle}` : ''}
                </span>
              </div>
              <p className="hm-bp-choice-q">{story.choice.question}</p>
              <div className="hm-bp-choice-btns">
                <button
                  type="button"
                  className="hm-btn hm-btn-allow hm-choice-btn"
                  onClick={() => onChoose('allow')}
                  data-testid="choice-allow"
                >
                  <Check size={16} aria-hidden="true" />
                  <span>{story.choice.allow.label}</span>
                </button>
                <button
                  type="button"
                  className="hm-btn hm-btn-stop hm-choice-btn"
                  onClick={() => onChoose('stop')}
                  data-testid="choice-stop"
                >
                  <Square size={13} aria-hidden="true" />
                  <span>{story.choice.stop.label}</span>
                </button>
              </div>
            </div>
          )}

          {card && (
            <div
              key={card.id}
              ref={overlayRef}
              className={`hm-bp-choice-overlay ${card.tone}${cardOnTop ? ' is-top' : ''}`}
              role="status"
              data-testid={card.id}
            >
              <div className="hm-bp-choice-badge">
                <span>{card.badge}</span>
              </div>
              <p className="hm-bp-choice-q">{card.head}</p>
              {card.text && <p className="hm-bp-choice-result">{card.text}</p>}
              <div className="hm-bp-choice-btns">
                <button
                  type="button"
                  className="hm-btn hm-btn-primary hm-btn-sm btn-continue"
                  onClick={onContinue}
                  data-testid="choice-continue"
                >
                  <span>Continue</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {state.phase === 'done' && (
            <div
              ref={overlayRef}
              className={`hm-bp-choice-overlay ${ending.bad ? 'is-wrong' : 'is-settled'}`}
              data-testid="ending-on-diagram"
            >
              <div className="hm-bp-choice-badge">
                <span>How it ends</span>
              </div>
              <p className="hm-bp-choice-q">{ending.outcome}</p>
              <p className="hm-bp-choice-result">{ending.lesson}</p>
            </div>
          )}
      </div>

      <div className="hm-bp-stage-legend" aria-hidden="true">
        <span className="hm-bp-legend-item">
          <span className="hm-bp-swatch is-active" />
          <span>Now</span>
        </span>
        <span className="hm-bp-legend-item">
          <span className="hm-bp-swatch is-reached" />
          <span>Done</span>
        </span>
        <span className="hm-bp-legend-item">
          <span className="hm-bp-swatch is-off" />
          <span>Off</span>
        </span>
      </div>

      {/* Accessible >=28px step jump pills synced with blueprint boxes */}
      <div className="hm-bp-step-pills" role="group" aria-label="Jump to blueprint step">
        {story.steps.map((step, index) => {
          const partTitle = PARTS_BY_ID.get(step.part)?.title ?? step.part;
          const isOff = state.off.has(step.part);
          const isActive = activeIndex === index;
          const isReached = state.phase === 'done' || index <= state.step;
          const pillClass = [
            'hm-bp-step-pill',
            isOff ? 'is-off' : '',
            isActive ? 'is-active' : isReached ? 'is-reached' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={`${story.id}-bp-pill-${step.part}-${index}`}
              type="button"
              className={pillClass}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => onJumpToStep(index)}
              data-testid={`bp-step-pill-${step.part}`}
            >
              <span className="hm-num">{index + 1}.</span>
              <span>{partTitle}</span>
              {isOff && <span className="hm-bp-pill-off">OFF</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
