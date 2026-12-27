interface PortraitProps {
  storyId: string;
  size?: number;
  className?: string;
}

/**
 * Calm, non-photorealistic geometric SVG emblems for the five illustrative cases.
 * Uses only currentColor and design-system tokens with zero real or stylized faces.
 */
export function StoryEmblem({ storyId, size = 44, className = '' }: PortraitProps) {
  switch (storyId) {
    case 'refill':
      // Ben (58): concentric pulse rings and capsule geometry
      return (
        <span
          className={`hm-emblem hm-emblem-refill ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="10.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.35" />
            <circle cx="14" cy="14" r="6.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.65" />
            <rect x="10.5" y="10.5" width="7" height="7" rx="3.5" fill="currentColor" />
            <path d="M5 14h4l1.8-3 2.4 6 2-4.2 1.4 1.2H23" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          </svg>
        </span>
      );

    case 'call':
      // Rosa (78): quiet nested acoustic arcs and steady center
      return (
        <span
          className={`hm-emblem hm-emblem-call ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 28 28" fill="none">
            <circle cx="10.5" cy="14" r="4" fill="currentColor" fillOpacity="0.9" />
            <path d="M16.5 9.5a6.4 6.4 0 0 1 0 9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeOpacity="0.8" />
            <path d="M20 6a11.3 11.3 0 0 1 0 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.45" />
            <line x1="6.5" y1="21.5" x2="14.5" y2="21.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.4" />
          </svg>
        </span>
      );

    case 'triage':
      // Sam (34): clean branching decision diamond path
      return (
        <span
          className={`hm-emblem hm-emblem-triage ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 28 28" fill="none">
            <rect x="9.5" y="4.5" width="9" height="9" rx="2" transform="rotate(45 14 9)" stroke="currentColor" strokeWidth="1.75" />
            <path d="M14 15.5v4M8 22.5h12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="8" cy="22.5" r="2.2" fill="currentColor" fillOpacity="0.55" />
            <circle cx="20" cy="22.5" r="2.2" fill="currentColor" />
            <path d="M8 20.5v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.5" />
          </svg>
        </span>
      );

    case 'handoff':
      // Mr. Bello (66): two aligned record planes linked by a bridge
      return (
        <span
          className={`hm-emblem hm-emblem-handoff ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 28 28" fill="none">
            <rect x="4" y="6" width="8.5" height="16" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
            <rect x="15.5" y="6" width="8.5" height="16" rx="2.2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.7" />
            <path d="M10.5 14h7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="8.25" cy="10.5" r="1.3" fill="currentColor" />
            <circle cx="19.75" cy="17.5" r="1.3" fill="currentColor" />
          </svg>
        </span>
      );

    case 'cheaper':
    default:
      // Lena (61): balanced dual-bar equivalence glyph
      return (
        <span
          className={`hm-emblem hm-emblem-cheaper ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <svg width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} viewBox="0 0 28 28" fill="none">
            <path d="M5 10.5h18M5 17.5h11" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="20.5" cy="17.5" r="3" fill="currentColor" fillOpacity="0.88" />
            <rect x="5" y="5" width="7" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.4" />
            <rect x="5" y="21.5" width="12" height="2.4" rx="1.2" fill="currentColor" fillOpacity="0.4" />
          </svg>
        </span>
      );
  }
}

export function GroupGlyph({ group }: { group: 'can-do' | 'tested' | 'safe' }) {
  if (group === 'can-do') {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <circle cx="6" cy="6" r="4.5" fill="currentColor" />
      </svg>
    );
  }
  if (group === 'tested') {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <rect x="1.75" y="1.75" width="8.5" height="8.5" rx="1.8" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <rect x="6" y="0.9" width="7.2" height="7.2" rx="1.2" transform="rotate(45 6 0.9)" fill="currentColor" />
    </svg>
  );
}
