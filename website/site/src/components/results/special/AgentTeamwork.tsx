import agentsData from '../../../data/figures/03_agents.json';
import { studies } from '../../../lib/studies';
import { triColors, useIsDark } from '../../../lib/plotly';

const SHAPES: Record<string, string> = {
  'Manager with workers': 'One lead delegates tasks to specialist workers and merges replies.',
  'Single agent': 'One agent plans, calls tools, and prepares the output alone.',
  'Role-based, other': 'Named roles coordinate directly without a single fixed hub.',
  'Fixed pipeline': 'Information moves through an ordered chain of stages.',
  'Debate or consensus': 'Agents critique each other and converge on a joint answer.',
};

function DiagramSvg({ name, isDark }: { name: string; isDark: boolean }) {
  const c = triColors(isDark);
  const accent = name === 'Single agent' ? c.tested : c.canDo;
  const mutedNode = c.well;

  const nodes = () => {
    if (name === 'Manager with workers') {
      return (
        <>
          <line x1="90" y1="26" x2="36" y2="86" stroke={accent} strokeWidth="2" />
          <line x1="90" y1="26" x2="90" y2="86" stroke={accent} strokeWidth="2" />
          <line x1="90" y1="26" x2="144" y2="86" stroke={accent} strokeWidth="2" />
          <circle className="res-svg-motion" r="3.5" fill={c.safe}>
            <animateMotion dur="2.2s" repeatCount="indefinite" path="M90,26 L36,86" />
          </circle>
          <circle className="res-svg-motion" r="3.5" fill={c.safe}>
            <animateMotion dur="2.2s" begin="0.7s" repeatCount="indefinite" path="M90,26 L144,86" />
          </circle>
          <circle cx="90" cy="26" r="14" fill={accent} />
          <text x="90" y="30" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">M</text>
          {[36, 90, 144].map((x, idx) => (
            <g key={x}>
              <circle cx={x} cy="86" r="11" fill={mutedNode} stroke={accent} strokeWidth="2" />
              <text x={x} y="90" textAnchor="middle" fill={c.ink} fontSize="8.5" fontWeight="600">W{idx + 1}</text>
            </g>
          ))}
        </>
      );
    }
    if (name === 'Single agent') {
      return (
        <>
          <path d="M112,56 A26,26 0 1,1 90,30" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 3" />
          <circle className="res-svg-motion" r="3.5" fill={c.safe}>
            <animateMotion dur="2.6s" repeatCount="indefinite" path="M112,56 A26,26 0 1,1 90,30" />
          </circle>
          <circle cx="90" cy="56" r="17" fill={accent} />
          <text x="90" y="60" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">A</text>
        </>
      );
    }
    if (name === 'Fixed pipeline') {
      return (
        <>
          <line x1="30" y1="56" x2="150" y2="56" stroke={accent} strokeWidth="2" />
          <circle className="res-svg-motion" r="4" fill={c.safe}>
            <animateMotion dur="2.4s" repeatCount="indefinite" path="M30,56 L150,56" />
          </circle>
          {[30, 70, 110, 150].map((x, idx) => (
            <g key={x}>
              <rect x={x - 11} y="45" width="22" height="22" rx="6" fill={idx === 0 ? accent : mutedNode} stroke={accent} strokeWidth="2" />
              <text x={x} y="60" textAnchor="middle" fill={idx === 0 ? '#fff' : c.ink} fontSize="9" fontWeight="700">{idx + 1}</text>
            </g>
          ))}
        </>
      );
    }
    if (name === 'Debate or consensus') {
      return (
        <>
          <line x1="50" y1="40" x2="130" y2="40" stroke={accent} strokeWidth="1.8" />
          <line x1="50" y1="40" x2="90" y2="88" stroke={accent} strokeWidth="1.8" />
          <line x1="130" y1="40" x2="90" y2="88" stroke={accent} strokeWidth="1.8" />
          <circle className="res-svg-motion" r="3.5" fill={c.safe}>
            <animateMotion dur="2.8s" repeatCount="indefinite" path="M50,40 L130,40 L90,88 Z" />
          </circle>
          {[[50, 40], [130, 40], [90, 88]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="12" fill={mutedNode} stroke={accent} strokeWidth="2" />
              <text x={x} y={y + 4} textAnchor="middle" fill={c.ink} fontSize="8.5" fontWeight="700">A{i + 1}</text>
            </g>
          ))}
        </>
      );
    }
    return (
      <>
        <line x1="50" y1="30" x2="130" y2="30" stroke={accent} strokeWidth="1.6" />
        <line x1="50" y1="30" x2="40" y2="82" stroke={accent} strokeWidth="1.6" />
        <line x1="130" y1="30" x2="140" y2="82" stroke={accent} strokeWidth="1.6" />
        <line x1="40" y1="82" x2="140" y2="82" stroke={accent} strokeWidth="1.6" />
        <line x1="50" y1="30" x2="140" y2="82" stroke={accent} strokeWidth="1.2" strokeDasharray="3 3" />
        <circle className="res-svg-motion" r="3.5" fill={c.safe}>
          <animateMotion dur="2.8s" repeatCount="indefinite" path="M50,30 L130,30 L140,82 L40,82 Z" />
        </circle>
        {[[50, 30], [130, 30], [40, 82], [140, 82]].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="11" fill={mutedNode} stroke={accent} strokeWidth="2" />
            <text x={x} y={y + 4} textAnchor="middle" fill={c.ink} fontSize="8.5" fontWeight="700">R{i + 1}</text>
          </g>
        ))}
      </>
    );
  };

  return (
    <svg viewBox="0 0 180 112" style={{ width: '100%', height: 108, display: 'block' }} aria-hidden="true">
      {nodes()}
    </svg>
  );
}

export default function AgentTeamwork({
  onPickStudies,
}: {
  onPickStudies: (title: string, ids: number[]) => void;
}) {
  const isDark = useIsDark();
  const rows = agentsData.teamwork as [string, number][];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
      {rows.map(([name, count]) => (
        <button
          key={name}
          type="button"
          className="hm-card"
          style={{
            padding: 14,
            display: 'grid',
            gap: 8,
            textAlign: 'left',
            cursor: 'pointer',
            alignContent: 'start',
          }}
          onClick={() => {
            const ids = studies
              .filter((s) =>
                name === 'Single agent'
                  ? s.teamwork === 'Single agent' || s.design === 'Single-agent'
                  : s.teamwork === name
              )
              .map((s) => s.id);
            onPickStudies(`${name} (${ids.length} studies)`, ids);
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>{name}</strong>
            <span className="res-pill-count hm-num">{count}</span>
          </div>
          <div style={{ background: 'var(--well)', borderRadius: 8, border: '1px solid var(--border)' }}>
            <DiagramSvg name={name} isDark={isDark} />
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.4 }}>
            {SHAPES[name] ?? ''}
          </span>
        </button>
      ))}
    </div>
  );
}
