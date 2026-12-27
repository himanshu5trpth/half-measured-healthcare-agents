import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import demosRaw from '../../content-in/demos.json';
import type { DemoStory } from '../../lib/demo';
import HomeExplore from './HomeExplore';
import Opening from './Opening';
import Player from './Player';
import './play.css';

const VALID_STORIES = new Set((demosRaw.demos as DemoStory[]).map((d) => d.id));

export default function PlayApp() {
  const [view, setView] = useState<'opening' | 'player'>('opening');
  const [storyId, setStoryId] = useState<string>(demosRaw.opening.demo);
  const [autoStart, setAutoStart] = useState(false);

  useEffect(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get('story');
      if (requested && VALID_STORIES.has(requested)) {
        setStoryId(requested);
        setView('player');
      }
    } catch {
      // Ignore malformed URLs
    }
  }, []);

  const handleStartStory = (targetId: string, run: boolean) => {
    setStoryId(VALID_STORIES.has(targetId) ? targetId : demosRaw.opening.demo);
    setAutoStart(run);
    setView('player');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBackToStart = () => {
    setView('opening');
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('story')) {
        url.searchParams.delete('story');
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // Ignore restricted history contexts
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      {view === 'opening' ? (
        <Opening onStartStory={handleStartStory} />
      ) : (
        <Player
          initialStoryId={storyId}
          autoStart={autoStart}
          onBackToStart={handleBackToStart}
        />
      )}
      <HomeExplore />
    </MotionConfig>
  );
}
