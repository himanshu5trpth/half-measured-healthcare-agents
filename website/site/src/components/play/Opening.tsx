import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Info, Play, Shuffle, Square } from 'lucide-react';
import demosRaw from '../../content-in/demos.json';
import siteRaw from '../../content-in/site.json';
import type { ChoiceKey, DemoStory } from '../../lib/demo';
import { HomeGlobeCallout, HomeGlobeCanvas } from './HomeGlobeBackground';
import { GroupGlyph, StoryEmblem } from './Portraits';

interface OpeningProps {
  onStartStory: (storyId: string, run: boolean) => void;
}

const SPRING = {
  type: 'spring' as const,
  bounce: 0,
  duration: 0.36,
};

const GROUP_META = [
  { key: 'can-do' as const, label: 'Can do', percent: 71 },
  { key: 'tested' as const, label: 'Tested', percent: 40 },
  { key: 'safe' as const, label: 'Safe', percent: 25 },
];

const ALL_STORIES = demosRaw.demos as DemoStory[];
const VALID_STORY_IDS = new Set(ALL_STORIES.map((d) => d.id));

const TOTAL_ACTING = 45;
const NO_ROUTE_ACTING = 24;
const TICKS = Array.from({ length: TOTAL_ACTING }, (_, i) => i);

export default function Opening({ onStartStory }: OpeningProps) {
  const [activeStoryId, setActiveStoryId] = useState<string>(demosRaw.opening.demo);
  const [choice, setChoice] = useState<ChoiceKey | null>(null);
  const [activeHubId, setActiveHubId] = useState<string>('USA');
  const [pinnedHubId, setPinnedHubId] = useState<string | null>(null);
  const [globePaused, setGlobePaused] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [allowGlobeMotionOverride, setAllowGlobeMotionOverride] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = (matches: boolean) => {
      setReducedMotion(matches);
      if (matches) {
        setGlobePaused(true);
      }
    };
    apply(mql.matches);
    const onChange = (ev: MediaQueryListEvent) => {
      setReducedMotion(ev.matches);
      if (ev.matches) {
        setAllowGlobeMotionOverride(false);
        setGlobePaused(true);
      } else {
        setGlobePaused(false);
      }
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const handleFrontHub = useCallback((hubId: string) => {
    setActiveHubId(hubId);
  }, []);

  const handleSelectHub = useCallback((hubId: string) => {
    setActiveHubId(hubId);
    setPinnedHubId((prev) => (prev === hubId ? null : hubId));
  }, []);

  const handleClearPin = useCallback(() => {
    setPinnedHubId(null);
  }, []);

  const handleTogglePause = useCallback(() => {
    setGlobePaused((prev) => {
      const next = !prev;
      if (!next) {
        setAllowGlobeMotionOverride(true);
      }
      return next;
    });
    setPinnedHubId(null);
  }, []);

  useEffect(() => {
    try {
      const requestedCase = new URLSearchParams(window.location.search).get('case');
      if (requestedCase && VALID_STORY_IDS.has(requestedCase)) {
        setActiveStoryId(requestedCase);
        return;
      }
    } catch {
      // Ignore malformed URLs
    }
    const randomIdx = Math.floor(Math.random() * ALL_STORIES.length);
    const picked = ALL_STORIES[randomIdx];
    if (picked) {
      setActiveStoryId(picked.id);
    }
  }, []);

  const activeStory = useMemo(
    () => ALL_STORIES.find((d) => d.id === activeStoryId) ?? ALL_STORIES[0],
    [activeStoryId]
  );

  const handleShuffle = () => {
    const others = ALL_STORIES.filter((s) => s.id !== activeStory.id);
    const pool = others.length > 0 ? others : ALL_STORIES;
    const nextStory = pool[Math.floor(Math.random() * pool.length)] ?? ALL_STORIES[0];
    setActiveStoryId(nextStory.id);
    setChoice(null);
  };

  const handleSelectCase = (id: string) => {
    if (!VALID_STORY_IDS.has(id)) return;
    setActiveStoryId(id);
    setChoice(null);
  };

  const resultText =
    choice === 'allow'
      ? activeStory.choice.allow.result
      : choice === 'stop'
        ? activeStory.choice.stop.result
        : null;

  const showSafety = activeStory.id === 'refill' || activeStory.id === 'triage';

  return (
    <div className="hm-play-root">
      <section className="hm-opening-stage" aria-label="Opening decision">
        <div className="hm-opening-split">
          <p className="hm-opening-tagline" data-testid="site-tagline">{siteRaw.tagline}</p>
          <div className="hm-opening-left">
            <motion.div
              className="hm-opening-card hm-spotlight"
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING}
            >
              <div className="hm-opening-top">
                <div className="hm-opening-person">
                  <div className="hm-opening-person-id">
                    <StoryEmblem
                      storyId={activeStory.id}
                      size={44}
                      className="hm-opening-emblem"
                    />
                    <div className="hm-opening-person-text">
                      <div className="hm-person-name">
                        {activeStory.person.name}, {activeStory.person.age}
                      </div>
                      <div className="hm-person-sub">{activeStory.title}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="hm-shuffle-btn"
                    onClick={handleShuffle}
                    data-testid="opening-shuffle"
                  >
                    <Shuffle size={13} strokeWidth={2.1} aria-hidden="true" />
                    <span>Shuffle case</span>
                  </button>
                </div>

                <div className="hm-opening-pills" role="group" aria-label="Cases">
                  {ALL_STORIES.map((item) => {
                    const selected = item.id === activeStory.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="hm-case-pill"
                        aria-pressed={selected}
                        onClick={() => handleSelectCase(item.id)}
                        data-testid={`opening-case-${item.id}`}
                      >
                        {item.person.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <blockquote className="hm-patient-quote">
                &ldquo;{activeStory.person.line}&rdquo;
              </blockquote>

              <div className="hm-opening-prompt">
                <h1 className="hm-opening-headline">{demosRaw.opening.headline}</h1>
                <p className="hm-opening-question">{activeStory.choice.question}</p>
              </div>

              <div className="hm-opening-actions" role="group" aria-label="Your decision">
                <button
                  type="button"
                  className="hm-btn hm-btn-allow hm-choice-btn"
                  aria-pressed={choice === 'allow'}
                  onClick={() => setChoice('allow')}
                  data-testid="opening-allow"
                >
                  <Check size={17} strokeWidth={2.2} aria-hidden="true" />
                  <span>{activeStory.choice.allow.label}</span>
                </button>
                <button
                  type="button"
                  className="hm-btn hm-btn-stop hm-choice-btn"
                  aria-pressed={choice === 'stop'}
                  onClick={() => setChoice('stop')}
                  data-testid="opening-stop"
                >
                  <Square size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>{activeStory.choice.stop.label}</span>
                </button>
              </div>

              <div aria-live="polite" aria-atomic="true">
                <AnimatePresence initial={false} mode="wait">
                  {choice !== null && resultText !== null && (
                    <motion.div
                      key={`opening-reveal-${activeStory.id}`}
                      className="hm-opening-reveal"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={SPRING}
                      data-testid="opening-reveal"
                    >
                      <div className="hm-result-box">
                        <span className="hm-result-label">
                          Your choice:{' '}
                          {choice === 'allow'
                            ? activeStory.choice.allow.label
                            : activeStory.choice.stop.label}
                        </span>
                        <p className="hm-result-text">{resultText}</p>
                      </div>

                      <div className="hm-ratio-panel">
                        <div className="hm-ratio-head">
                          <span className="hm-ratio-figure">24 / 45</span>
                          <span className="hm-ratio-sub">No route to a human decision maker</span>
                        </div>
                        <div
                          className="hm-ratio-ticks"
                          role="img"
                          aria-label="24 of 45 acting agent studies describe no route to a human decision maker"
                        >
                          {TICKS.map((idx) => {
                            const filled = idx < NO_ROUTE_ACTING;
                            return (
                              <motion.span
                                key={idx}
                                className={`hm-ratio-tick ${filled ? 'is-filled' : ''}`}
                                initial={{ scaleY: 0.25, opacity: 0.45 }}
                                animate={{ scaleY: 1, opacity: 1 }}
                                transition={{
                                  ...SPRING,
                                  delay: filled ? idx * 0.012 : 0.06,
                                }}
                              />
                            );
                          })}
                        </div>
                        <p className="hm-ratio-caption">{demosRaw.opening.after}</p>
                      </div>

                      <div className="hm-opening-next-row">
                        <span className="hm-next-copy">{siteRaw.play.next}</span>
                        <button
                          type="button"
                          className="hm-btn hm-btn-primary"
                          onClick={() => onStartStory(activeStory.id, true)}
                          data-testid="opening-run"
                        >
                          <Play size={16} aria-hidden="true" />
                          <span>{siteRaw.play.run}</span>
                        </button>
                      </div>

                      <div className="hm-agent-info">
                        <Info size={16} aria-hidden="true" />
                        <span>{siteRaw.whatIsAnAgent}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {showSafety && <p className="hm-safety-line">{demosRaw.note.safety}</p>}
            </motion.div>
          </div>

          <div className="hm-opening-right">
            <HomeGlobeCallout
              activeHubId={activeHubId}
              pinnedHubId={pinnedHubId}
              paused={globePaused}
              onSelectHub={handleSelectHub}
              onTogglePause={handleTogglePause}
            />
            <HomeGlobeCanvas
              activeHubId={activeHubId}
              pinnedHubId={pinnedHubId}
              paused={globePaused}
              allowMotionOverride={allowGlobeMotionOverride}
              reducedMotion={reducedMotion}
              onSelectFrontHub={handleFrontHub}
              onPinHub={handleSelectHub}
              onClearPin={handleClearPin}
            />
          </div>
        </div>
      </section>

      <section className="hm-play-summary-band" aria-label="Survey overview">
        <div className="hm-play-summary-inner">
          <div className="hm-summary-head">
            <h2 className="hm-summary-title">Across 147 healthcare agent studies</h2>
            <span className="hm-summary-sub">{siteRaw.whatIsAnAgent}</span>
          </div>
          <p className="hm-summary-scope">
            Percentages below are unweighted means across three selected abilities, three tests, and three safeguards reported in the 147 reviewed studies — not an overall clinical safety score.
          </p>

          <div className="hm-big-numbers-grid">
            {siteRaw.bigNumbers.map((item, idx) => {
              const meta = GROUP_META[idx];
              return (
                <div className="hm-big-card" key={item.value}>
                  <div className="hm-big-top">
                    <span className={`hm-group-badge ${meta.key}`}>
                      <GroupGlyph group={meta.key} />
                      <span>{meta.label}</span>
                    </span>
                    <span className="hm-big-val">{item.value}</span>
                  </div>
                  <div className="hm-big-meter" aria-hidden="true">
                    <div
                      className={`hm-big-meter-fill ${meta.key}`}
                      style={{ width: `${meta.percent}%` }}
                    />
                  </div>
                  <p className="hm-big-label">{item.label}</p>
                </div>
              );
            })}
          </div>

          <div className="hm-summary-foot">
            <span>{demosRaw.note.friendly}</span>
            <button
              type="button"
              className="hm-btn hm-btn-sm"
              onClick={() => onStartStory(activeStory.id, false)}
            >
              <span>{siteRaw.play.pick}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
