import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import resultsContent from '../../content-in/results.json';
import { withBase } from '../../lib/base';
import { FIGURE_REGISTRY } from '../../lib/figures/registry';
import { getSimpleFigurePanels } from '../../lib/figures/simple';
import FigureFrame from './FigureFrame';
import Graph from './Graph';
import StudyList from './StudyList';
import LotusFlower from './special/LotusFlower';
import AgentTeamwork from './special/AgentTeamwork';
import TaxonomyTree from './special/TaxonomyTree';
import SetsOverlap from './special/SetsOverlap';
import TaskFlow from './special/TaskFlow';
import GainsFunnel from './special/GainsFunnel';
import OversightGrid from './special/OversightGrid';
import StudyRing from './special/StudyRing';
import TaskRadar from './special/TaskRadar';
import VennDiagram from './special/VennDiagram';
import CorrelationAtlas from './special/CorrelationAtlas';
import SpecCurve from './special/SpecCurve';
import BlueprintWheel from './special/BlueprintWheel';

type FilterKind = 'all' | 'core' | 'methods' | 'trends';

const CATEGORY_MAP: Record<string, FilterKind> = {
  '01_period': 'trends',
  '02_lotus': 'core',
  '03_agents': 'core',
  '04_prisma': 'methods',
  '05_taxonomy': 'methods',
  '06_landscape': 'methods',
  '07_inputs': 'methods',
  '08_models': 'methods',
  '09_sets': 'core',
  '10_autonomy': 'core',
  '11_readiness': 'core',
  '12_flow': 'core',
  '13_gains': 'core',
  '14_failures': 'core',
  '15_oversight': 'core',
  '16_governance': 'trends',
  '17_maintenance': 'core',
  '18_ring': 'core',
  '19_radar': 'core',
  '20_venn': 'core',
  '21_capability': 'core',
  '22_atlas': 'methods',
  '23_primary': 'trends',
  '24_specification': 'trends',
  '25_evidence': 'trends',
  '26_gaps': 'core',
  '27_architecture': 'core',
  '28_wheel': 'core',
};

const COUNT_LABEL: Record<string, string> = {
  '01_period': '147 included',
  '04_prisma': '206 to 147',
  '05_taxonomy': '174 rows',
  '13_gains': '97 comparisons',
  '15_oversight': '45 acting agents',
  '23_primary': '90 multi vs 39 single',
  '24_specification': '288 specifications',
  '28_wheel': '15 parts',
};

const MONTH_NOTE =
  'Each year has 12 small marks, one for each month. We know the year of a study and not the month, so a value covers its whole year.';

export default function Gallery() {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<{ title: string; ids: number[] } | null>(null);

  const openStudies = (title: string, ids: number[]) => {
    setPicked({ title, ids });
  };

  const figures = resultsContent.figures;
  const q = query.trim().toLowerCase();

  const visible = useMemo(() => {
    const exactNumMatch = q.match(/^(?:fig\.?\s*|figure\s*|#)?(\d{1,2})$/i);
    if (exactNumMatch) {
      const targetNum = Number(exactNumMatch[1]);
      const exactMatches = figures.filter((fig) => {
        if (filter !== 'all' && CATEGORY_MAP[fig.id] !== filter) return false;
        const figNumMatch = fig.number.match(/(\d{1,2})/);
        return figNumMatch && Number(figNumMatch[1]) === targetNum;
      });
      if (exactMatches.length > 0) return exactMatches;
    }

    return figures.filter((fig) => {
      if (filter !== 'all' && CATEGORY_MAP[fig.id] !== filter) return false;
      if (!q) return true;
      return (
        fig.title.toLowerCase().includes(q) ||
        fig.caption.toLowerCase().includes(q) ||
        fig.number.toLowerCase().includes(q) ||
        fig.id.toLowerCase().includes(q)
      );
    });
  }, [figures, filter, q]);

  const renderSpecial = (id: string) => {
    switch (id) {
      case '02_lotus':
        return <LotusFlower onPickStudies={openStudies} />;
      case '03_agents':
        return <AgentTeamwork onPickStudies={openStudies} />;
      case '05_taxonomy':
        return <TaxonomyTree />;
      case '09_sets':
        return <SetsOverlap onPickStudies={openStudies} />;
      case '12_flow':
        return <TaskFlow onPickStudies={openStudies} />;
      case '13_gains':
        return <GainsFunnel onPickStudies={openStudies} />;
      case '15_oversight':
        return <OversightGrid />;
      case '18_ring':
        return <StudyRing />;
      case '19_radar':
        return <TaskRadar />;
      case '20_venn':
        return <VennDiagram />;
      case '22_atlas':
        return <CorrelationAtlas />;
      case '24_specification':
        return <SpecCurve />;
      case '28_wheel':
        return <BlueprintWheel onPickStudies={openStudies} />;
      default:
        return null;
    }
  };

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="res-gallery-controls">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Filter figures">
          {(
            [
              ['all', 'All 28'],
              ['core', 'Core findings'],
              ['trends', 'Trends & comparisons'],
              ['methods', 'Landscape & methods'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`hm-btn hm-btn-sm ${filter === key ? 'hm-btn-primary' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="res-search-input"
          placeholder="Search figures..."
          aria-label="Search figures by title or number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="res-gallery-list">
        {visible.length === 0 ? (
          <div className="hm-card" style={{ padding: 24, color: 'var(--ink-muted)' }}>
            No figures match the current filter.
          </div>
        ) : (
          visible.map((fig) => {
            const entry = FIGURE_REGISTRY[fig.id];
            const note =
              fig.id === '25_evidence'
                ? `${resultsContent.trendNote} ${MONTH_NOTE}`
                : fig.id === '06_landscape'
                  ? 'Singapore and Hong Kong are too small for the world map shapes, so they appear as orange markers on the map and all 35 countries and regions are shown in the bar list below.'
                  : fig.id === '16_governance'
                    ? MONTH_NOTE
                    : fig.id === '22_atlas'
                      ? 'A black dot marks a link that is unlikely to be chance. We tested 253 pairs, so some would look linked by luck alone. The 40 pairs with a black dot stay clear after a correction for this. Without a dot, the link is not clear. A larger circle means a stronger link.'
                      : undefined;

            return (
              <FigureFrame
                key={fig.id}
                id={fig.id}
                number={fig.number}
                title={fig.title}
                caption={fig.caption}
                countLabel={COUNT_LABEL[fig.id] ?? '147 studies'}
                note={note}
              >
                {entry?.kind === 'link' ? (
                  <div
                    style={{
                      display: 'grid',
                      gap: 14,
                      alignItems: 'center',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    }}
                  >
                    <div className="hm-diagram-frame">
                      <img
                        src={withBase('architecture.svg')}
                        alt="Reference blueprint architecture diagram"
                        loading="lazy"
                      />
                    </div>
                    <div style={{ display: 'grid', gap: 12, padding: '6px 4px' }}>
                      <p style={{ color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
                        Open the interactive blueprint to click all 35 parts, read how to build each one,
                        and filter the 147 studies behind every count.
                      </p>
                      <a href={withBase('blueprint/')} className="hm-btn hm-btn-primary" style={{ width: 'fit-content' }}>
                        <span>Open Blueprint tab</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : entry?.kind === 'special' ? (
                  renderSpecial(fig.id)
                ) : (
                  <div style={{ display: 'grid', gap: 16 }}>
                    {getSimpleFigurePanels(fig.id).map((panel) => (
                      <div key={panel.key} className="res-subpanel">
                        <div className="res-subpanel-title">{panel.title}</div>
                        <Graph
                          traces={[]}
                          build={panel.build}
                          height={panel.height ?? 340}
                          label={panel.ariaLabel}
                          onPick={(ids) => openStudies(`${fig.number}: ${panel.title}`, ids)}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </FigureFrame>
            );
          })
        )}
      </div>

      {picked && (
        <StudyList
          title={picked.title}
          studyIds={picked.ids}
          onClose={() => setPicked(null)}
        />
      )}
    </div>
  );
}
