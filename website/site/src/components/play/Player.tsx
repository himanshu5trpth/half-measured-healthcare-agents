import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Minus,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import demosRaw from '../../content-in/demos.json';
import siteRaw from '../../content-in/site.json';
import blueprintRaw from '../../content-in/blueprint.json';
import { withBase } from '../../lib/base';
import { useMode } from '../../lib/mode';
import {
  choose,
  createInitialState,
  getEnding,
  getMissingParts,
  getUniquePartIds,
  isWrongStep,
  jumpToStep,
  labelOf,
  next,
  reset,
  textOf,
  togglePart,
  type ChoiceKey,
  type DemoState,
  type DemoStory,
  type InStudyStatus,
} from '../../lib/demo';
import PlayBlueprintStage from './PlayBlueprintStage';
import { StoryEmblem } from './Portraits';

interface PlayerProps {
  initialStoryId: string;
  autoStart: boolean;
  onBackToStart: () => void;
}

const SPRING = {
  type: 'spring' as const,
  bounce: 0,
  duration: 0.36,
};

const ALL_STORIES = demosRaw.demos as DemoStory[];

const PART_TITLES: Record<string, string> = Object.fromEntries(
  blueprintRaw.parts.map((part) => [part.id, part.title])
);

const STEP_ADVANCE_MS = 1850;

function ProvenancePill({ status }: { status: InStudyStatus }) {
  if (status === 'reported') {
    return (
      <span className="hm-prov hm-prov-reported" title={demosRaw.legend.reported}>
        <CheckCircle2 size={12} aria-hidden="true" />
        <span>Reported</span>
      </span>
    );
  }
  if (status === 'not found') {
    return (
      <span className="hm-prov hm-prov-not-found" title={demosRaw.legend['not found']}>
        <HelpCircle size={12} aria-hidden="true" />
        <span>Not found</span>
      </span>
    );
  }
  return (
    <span className="hm-prov hm-prov-not-counted" title={demosRaw.legend['not counted']}>
      <Minus size={12} aria-hidden="true" />
      <span>Not counted</span>
    </span>
  );
}

export default function Player({
  initialStoryId,
  autoStart,
  onBackToStart,
}: PlayerProps) {
  const [mode] = useMode();
  const [storyId, setStoryId] = useState<string>(() =>
    ALL_STORIES.some((s) => s.id === initialStoryId) ? initialStoryId : ALL_STORIES[0].id
  );
  // Every run asks at its decision point, the answer on the opening card is not carried over
  const [state, setState] = useState<DemoState>(() => createInitialState(storyId));
  const [autoPlaying, setAutoPlaying] = useState(autoStart);
  const [announcement, setAnnouncement] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const timerRef = useRef<number | null>(null);

  const story = useMemo(
    () => ALL_STORIES.find((s) => s.id === storyId) ?? ALL_STORIES[0],
    [storyId]
  );

  const uniqueParts = useMemo(() => getUniquePartIds(story), [story]);
  const offTitles = useMemo(
    () => getMissingParts(state, story, PART_TITLES),
    [state, story]
  );
  const ending = getEnding(state, story, PART_TITLES);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // On a phone the diagram sits below the patient, so Run brings it into view
  useEffect(() => {
    if (autoStart && window.matchMedia('(max-width: 960px)').matches) {
      document.getElementById('play-stage')?.scrollIntoView({ block: 'start' });
    }
  }, [autoStart]);

  const announce = useCallback(
    (now: DemoState) => {
      if (now.phase === 'asking') setAnnouncement(`Decision point. ${story.choice.question}`);
      else if (now.phase === 'answered') setAnnouncement(`Your choice: ${story.choice.stop.label}. ${story.choice.stop.result}`);
      else if (now.phase === 'failed') setAnnouncement(`A bad end. ${story.choice.allow.ending} ${story.choice.allow.result}`);
      else if (now.phase === 'traced') setAnnouncement(`Where it went wrong. ${story.choice.allow.why}`);
      else if (now.phase === 'corrected') {
        setAnnouncement(`The correct decision: ${story.choice.stop.label}. ${story.choice.stop.result}`);
      } else if (now.phase === 'done') setAnnouncement(`Finished. ${getEnding(now, story, PART_TITLES).outcome}`);
      else if (now.step >= 0) {
        const cur = story.steps[now.step];
        setAnnouncement(`Step ${now.step + 1} of ${story.steps.length}: ${PART_TITLES[cur.part] ?? cur.part}`);
      }
    },
    [story]
  );

  // Auto-advance timer during playback
  useEffect(() => {
    clearTimer();
    if (!autoPlaying) return;
    if (state.phase !== 'ready' && state.phase !== 'running') {
      setAutoPlaying(false);
      return;
    }
    const wait = state.phase === 'ready' ? 350 : reducedMotion ? 1100 : STEP_ADVANCE_MS;
    timerRef.current = window.setTimeout(() => {
      const nextState = next(state, story);
      setState(nextState);
      announce(nextState);
    }, wait);

    return clearTimer;
  }, [autoPlaying, state, story, clearTimer, reducedMotion, announce]);

  // Keep ?story= query parameter synced without reloading
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('story', storyId);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      // Ignore restricted history contexts
    }
  }, [storyId]);

  const handleSelectStory = (nextId: string) => {
    clearTimer();
    setAutoPlaying(false);
    setStoryId(nextId);
    setState(reset(nextId));
    const found = ALL_STORIES.find((s) => s.id === nextId);
    if (found) {
      setAnnouncement(`Loaded ${found.person.name}: ${found.title}`);
    }
  };

  const advance = (keepPlaying: boolean) => {
    clearTimer();
    const nextState = next(state, story);
    setState(nextState);
    announce(nextState);
    setAutoPlaying(keepPlaying);
  };

  const handlePlayPause = () => {
    if (state.phase === 'asking') {
      document.getElementById('play-choice')?.querySelector('button')?.focus();
    } else if (state.phase === 'done') {
      setState(reset(story.id));
      setAutoPlaying(true);
      setAnnouncement(`Started ${story.title} again`);
    } else if (!autoPlaying) {
      advance(true);
    } else {
      setAutoPlaying(false);
    }
  };

  const handleAgain = () => {
    clearTimer();
    setAutoPlaying(false);
    setState(reset(story.id));
    setAnnouncement(`Reset ${story.title}`);
  };

  const handleChoose = (option: ChoiceKey) => {
    clearTimer();
    const nextState = choose(state, option, story);
    setState(nextState);
    announce(nextState);
    // After Allow the run simply goes on
    setAutoPlaying(nextState.phase === 'running');
  };

  const handleTogglePart = (partId: string) => {
    setState((prev) => {
      const updated = togglePart(prev, partId);
      const isOff = updated.off.has(partId);
      const title = PART_TITLES[partId] ?? partId;
      setAnnouncement(`${title} switched ${isOff ? 'off' : 'on'}.`);
      return updated;
    });
  };

  const handleJumpToStep = useCallback(
    (index: number) => {
      clearTimer();
      setAutoPlaying(false);
      const updated = jumpToStep(state, index, story);
      setState(updated);
      announce(updated);
    },
    [clearTimer, state, story, announce]
  );

  const handleOpenStudy = () => {
    void import('../../lib/studies').then((mod) => mod.openStudyCard(story.study.id));
  };

  const completedCount = state.phase === 'done' ? story.steps.length : Math.max(state.step + 1, 0);
  const progressRatio = story.steps.length > 0 ? completedCount / story.steps.length : 0;
  const showSafety = story.id === 'refill' || story.id === 'triage';
  const atLastStep = state.phase === 'running' && state.step === story.steps.length - 1;
  const waiting = state.phase === 'asking';
  const blueprintHref = withBase(`blueprint/?parts=${uniqueParts.join(',')}`);

  const controls = (
    <div className="hm-player-controls">
      <button
        type="button"
        className="hm-btn hm-btn-primary"
        onClick={handlePlayPause}
        data-testid="player-play-pause"
      >
        {autoPlaying ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        <span>
          {autoPlaying ? 'Pause' : waiting ? 'Your turn' : state.phase === 'done' ? 'Play again' : 'Play'}
        </span>
      </button>
      <button
        type="button"
        className="hm-btn"
        onClick={() => advance(false)}
        disabled={waiting || state.phase === 'done'}
        data-testid="player-next-step"
      >
        <StepForward size={15} aria-hidden="true" />
        <span>{atLastStep ? 'See ending' : siteRaw.play.step}</span>
      </button>
      <button type="button" className="hm-btn" onClick={handleAgain} data-testid="player-again">
        <RotateCcw size={15} aria-hidden="true" />
        <span>Again</span>
      </button>
      <div className="hm-progress-wrap">
        <span className="hm-num">
          {state.phase === 'ready'
            ? `${story.steps.length} steps`
            : state.phase === 'done'
              ? 'Finished'
              : `Step ${Math.max(state.step + 1, 1)} of ${story.steps.length}`}
        </span>
        <div className="hm-progress-track" aria-hidden="true">
          <motion.div
            className="hm-progress-fill"
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={reducedMotion ? { duration: 0 } : SPRING}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="hm-player-wrap" data-testid="play-player">
      <div className="hm-player-topbar">
        <button type="button" className="hm-btn hm-btn-sm" onClick={onBackToStart}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to start</span>
        </button>
        <h1 className="hm-player-heading">{siteRaw.play.pick}</h1>
        <div className="hm-story-strip" role="group" aria-label={siteRaw.play.pick}>
          {ALL_STORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hm-story-chip"
              aria-pressed={item.id === story.id}
              title={item.title}
              onClick={() => handleSelectStory(item.id)}
              data-testid={`story-chip-${item.id}`}
            >
              <StoryEmblem storyId={item.id} size={24} />
              <span className="hm-story-chip-name">{item.person.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="hm-player-grid">
        {/* Pinned patient context + controls + calm notes */}
        <aside className="hm-patient-column" aria-label="Case and controls">
          <motion.div
            key={story.id}
            className="hm-patient-card"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
          >
            <div className="hm-patient-card-head">
              <StoryEmblem storyId={story.id} size={48} />
              <div>
                <div className="hm-person-name">
                  {story.person.name}, {story.person.age}
                </div>
                <div className="hm-patient-story-title">{story.title}</div>
              </div>
            </div>

            <blockquote className="hm-patient-card-quote">
              &ldquo;{story.person.line}&rdquo;
            </blockquote>

            {showSafety && (
              <p className="hm-safety-line" data-testid="player-safety-note">
                {demosRaw.note.safety}
              </p>
            )}
          </motion.div>

          <div className="hm-player-notes">
            <p>{demosRaw.note.friendly}</p>
            <p>{demosRaw.note.study}</p>

            <div style={{ display: 'grid', gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--border)' }}>
              <span style={{ fontWeight: 650, color: 'var(--ink)', fontSize: '0.76rem' }}>
                Key for step signs
              </span>
              <ul className="hm-legend-list">
                <li className="hm-legend-item">
                  <ProvenancePill status="reported" />
                  <span>{demosRaw.legend.reported}</span>
                </li>
                <li className="hm-legend-item">
                  <ProvenancePill status="not found" />
                  <span>{demosRaw.legend['not found']}</span>
                </li>
                <li className="hm-legend-item">
                  <ProvenancePill status="not counted" />
                  <span>{demosRaw.legend['not counted']}</span>
                </li>
              </ul>
            </div>
          </div>
        </aside>

        {/* Right column: live blueprint, decision pause, pipeline, ending card */}
        <section className="hm-stage-column" aria-label="Blueprint walkthrough">
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </div>

          <PlayBlueprintStage
            story={story}
            state={state}
            reducedMotion={reducedMotion}
            ending={ending}
            controls={controls}
            mode={mode}
            onChoose={handleChoose}
            onContinue={() => advance(state.phase !== 'failed' && state.phase !== 'traced')}
            onJumpToStep={handleJumpToStep}
          />

          {/* Ending card */}
          <AnimatePresence initial={false}>
            {state.phase === 'done' && (
              <motion.article
                key={`ending-${story.id}`}
                className={`hm-ending-card${ending.bad ? ' is-bad' : ''}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING}
                data-testid="ending-card"
              >
                <div style={{ display: 'grid', gap: '6px' }}>
                  <span className="hm-result-label">Run result</span>
                  <h2 className="hm-ending-outcome">{ending.outcome}</h2>
                  <p className="hm-ending-takeaway">{ending.lesson}</p>
                  {state.wentWrong && !ending.bad && (
                    <p className="hm-ending-takeaway" data-testid="ending-went-wrong">
                      Your first choice was {story.choice.allow.label}. {story.choice.allow.ending} The part that
                      stops this is {PART_TITLES[story.choice.before] ?? story.choice.before}.
                    </p>
                  )}
                </div>

                {offTitles.length > 0 ? (
                  <div className="hm-off-summary" data-testid="ending-off-list">
                    <span className="hm-off-summary-title">
                      Parts switched off in this run
                    </span>
                    <ul className="hm-off-chip-list">
                      {offTitles.map((title) => (
                        <li className="hm-off-chip" key={title}>
                          {title}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="hm-off-summary-ok">
                    All blueprint parts stayed on.
                  </div>
                )}

                <div className="hm-study-box">
                  <span className="hm-study-cite">Study behind this case: {story.study.cite}</span>
                  <h3 className="hm-study-title">{story.study.title}</h3>
                  <p className="hm-study-desc">{story.study.whatItDid}</p>
                </div>

                <div className="hm-ending-actions">
                  <button
                    type="button"
                    className="hm-btn hm-btn-primary"
                    onClick={handleOpenStudy}
                    data-testid="ending-open-study"
                  >
                    <ExternalLink size={15} aria-hidden="true" />
                    <span>Open study card</span>
                  </button>
                  <a
                    className="hm-btn"
                    href={blueprintHref}
                    data-testid="ending-blueprint-link"
                  >
                    <span>Open in Blueprint</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                  {offTitles.length > 0 && (
                    <button
                      type="button"
                      className="hm-btn"
                      onClick={() => {
                        clearTimer();
                        setAutoPlaying(false);
                        setState(reset(story.id));
                        setAnnouncement('All parts reset. Ready to start again.');
                      }}
                    >
                      <span>Reset all parts</span>
                    </button>
                  )}
                </div>
              </motion.article>
            )}
          </AnimatePresence>

          {/* Step pipeline */}
          <div className="hm-pipeline-shell">
            <div className="hm-pipeline-head">
              <span style={{ fontWeight: 650, fontSize: '0.92rem' }}>
                {siteRaw.play.off}
              </span>
              <span className="hm-pipeline-hint">
                {siteRaw.play.offHint}{' '}
                {state.off.size === 0
                  ? 'All parts are on.'
                  : `${state.off.size} ${state.off.size === 1 ? 'part is' : 'parts are'} off.`}
              </span>
            </div>

            <div className="hm-pipeline-list">
              {/* Animated SVG signal rail connecting steps */}
              <svg
                className="hm-signal-rail"
                viewBox="0 0 4 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line
                  x1="2"
                  y1="0"
                  x2="2"
                  y2="100"
                  stroke="var(--border)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                <motion.line
                  x1="2"
                  y1="0"
                  x2="2"
                  y2="100"
                  stroke="var(--can-do)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  initial={false}
                  animate={{ pathLength: progressRatio }}
                  transition={reducedMotion ? { duration: 0 } : SPRING}
                />
              </svg>

              {story.steps.map((step, index) => {
                const isOff = state.off.has(step.part);
                const isReached = state.phase === 'done' || index <= state.step;
                const isActive = state.phase === 'running' && index === state.step;
                const partTitle = PART_TITLES[step.part] ?? step.part;
                const wrong = isReached && isWrongStep(state, story, index);
                const rowClass = [
                  'hm-step-row',
                  isOff ? 'is-off' : isActive ? 'is-active' : isReached ? 'is-reached' : 'is-upcoming',
                ].join(' ');

                return (
                  <div
                    key={`${story.id}-${step.part}-${index}`}
                    className={rowClass}
                    data-testid={`step-row-${step.part}`}
                    data-step-off={isOff ? 'true' : 'false'}
                  >
                    <span className="hm-step-node-dot" aria-hidden="true" />

                    <div className="hm-step-top">
                      <div className="hm-step-title-group">
                        <span className="hm-step-index">{index + 1}</span>
                        <button
                          type="button"
                          className="hm-step-jump-btn"
                          onClick={() => handleJumpToStep(index)}
                        >
                          <span className="hm-step-part-name">{partTitle}</span>
                        </button>
                        <ProvenancePill status={step.inStudy} />
                      </div>

                      <div className="hm-step-actions">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!isOff}
                          aria-label={isOff ? `Switch ${partTitle} on` : `Switch ${partTitle} off`}
                          className="hm-switch"
                          onClick={() => handleTogglePart(step.part)}
                          data-testid={`switch-${step.part}`}
                        >
                          <span>{isOff ? 'Off' : 'On'}</span>
                          <span className="hm-switch-track" aria-hidden="true">
                            <span className="hm-switch-thumb" />
                          </span>
                        </button>
                      </div>
                    </div>

                    <p className="hm-step-desc">{labelOf(step, mode)}</p>

                    {(isReached || isOff) && (
                      <div
                        className={`hm-step-output ${isOff || wrong ? 'is-off' : ''}`}
                        data-testid={`step-output-${step.part}`}
                      >
                        <span className="hm-step-output-label">
                          {wrong ? `What happens after ${story.choice.allow.label}` : isOff ? 'What happens without this part' : 'Step output'}
                        </span>
                        <span>{textOf(step, state.off, wrong)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
