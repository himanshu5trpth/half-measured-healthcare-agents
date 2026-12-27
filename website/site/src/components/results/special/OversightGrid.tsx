import oversightRaw from '../../../data/figures/15_oversight.json';
import { openStudyCard } from '../../../lib/studies';

interface ActingStudy {
  id: number;
  cite: string;
  pathToHuman: boolean;
  prospective: boolean;
}

const items = oversightRaw as ActingStudy[];

const QUADRANTS = [
  {
    key: 'yes-yes',
    title: 'Path to a human + Prospective data',
    tone: 'tested',
    test: (s: ActingStudy) => s.pathToHuman && s.prospective,
  },
  {
    key: 'no-yes',
    title: 'No path reported + Prospective data',
    tone: 'can-do',
    test: (s: ActingStudy) => !s.pathToHuman && s.prospective,
  },
  {
    key: 'yes-no',
    title: 'Path to a human + Not prospective',
    tone: 'can-do',
    test: (s: ActingStudy) => s.pathToHuman && !s.prospective,
  },
  {
    key: 'no-no',
    title: 'No path reported + Not prospective',
    tone: 'safe',
    test: (s: ActingStudy) => !s.pathToHuman && !s.prospective,
  },
] as const;

export default function OversightGrid() {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
        All {items.length} studies of agents that act on their own. Click any citation tile to open its study card.
      </p>
      <div className="res-quad-grid">
        {QUADRANTS.map((q) => {
          const list = items.filter(q.test).sort((a, b) => a.cite.localeCompare(b.cite));
          const borderCol =
            q.tone === 'tested'
              ? 'var(--tested-border)'
              : q.tone === 'safe'
                ? 'var(--safe-border)'
                : 'var(--can-do-border)';
          const tint =
            q.tone === 'tested'
              ? 'var(--tested-tint)'
              : q.tone === 'safe'
                ? 'var(--safe-tint)'
                : 'var(--can-do-tint)';
          return (
            <div
              key={q.key}
              className="res-quad"
              style={{ borderColor: borderCol, background: `color-mix(in srgb, ${tint} 45%, var(--surface))` }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: '0.88rem', color: 'var(--ink)' }}>{q.title}</strong>
                <span className="res-pill-count hm-num">{list.length}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {list.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="res-study-tile"
                    onClick={() => openStudyCard(s.id)}
                  >
                    <span>{s.cite}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
