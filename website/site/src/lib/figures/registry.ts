export type FigureRendererKind = 'simple' | 'special' | 'link';

export interface FigureRegistryEntry {
  id: string;
  kind: FigureRendererKind;
  dataFile: string | null;
}

export const FIGURE_REGISTRY: Record<string, FigureRegistryEntry> = {
  '01_period': { id: '01_period', kind: 'simple', dataFile: 'data/figures/01_period.json' },
  '02_lotus': { id: '02_lotus', kind: 'special', dataFile: 'data/figures/02_lotus.json' },
  '03_agents': { id: '03_agents', kind: 'special', dataFile: 'data/figures/03_agents.json' },
  '04_prisma': { id: '04_prisma', kind: 'simple', dataFile: 'data/figures/04_prisma.json' },
  '05_taxonomy': { id: '05_taxonomy', kind: 'special', dataFile: 'data/figures/05_taxonomy.json' },
  '06_landscape': { id: '06_landscape', kind: 'simple', dataFile: 'data/figures/06_landscape.json' },
  '07_inputs': { id: '07_inputs', kind: 'simple', dataFile: 'data/figures/07_inputs.json' },
  '08_models': { id: '08_models', kind: 'simple', dataFile: 'data/figures/08_models.json' },
  '09_sets': { id: '09_sets', kind: 'special', dataFile: 'data/figures/09_sets.json' },
  '10_autonomy': { id: '10_autonomy', kind: 'simple', dataFile: 'data/figures/10_autonomy.json' },
  '11_readiness': { id: '11_readiness', kind: 'simple', dataFile: 'data/figures/11_readiness.json' },
  '12_flow': { id: '12_flow', kind: 'special', dataFile: 'data/figures/12_flow.json' },
  '13_gains': { id: '13_gains', kind: 'special', dataFile: 'data/figures/13_gains.json' },
  '14_failures': { id: '14_failures', kind: 'simple', dataFile: 'data/figures/14_failures.json' },
  '15_oversight': { id: '15_oversight', kind: 'special', dataFile: 'data/figures/15_oversight.json' },
  '16_governance': { id: '16_governance', kind: 'simple', dataFile: 'data/figures/16_governance.json' },
  '17_maintenance': { id: '17_maintenance', kind: 'simple', dataFile: 'data/figures/17_maintenance.json' },
  '18_ring': { id: '18_ring', kind: 'special', dataFile: 'data/figures/18_ring.json' },
  '19_radar': { id: '19_radar', kind: 'special', dataFile: 'data/figures/19_radar.json' },
  '20_venn': { id: '20_venn', kind: 'special', dataFile: 'data/figures/20_venn.json' },
  '21_capability': { id: '21_capability', kind: 'simple', dataFile: 'data/figures/21_capability.json' },
  '22_atlas': { id: '22_atlas', kind: 'special', dataFile: 'data/figures/22_atlas.json' },
  '23_primary': { id: '23_primary', kind: 'simple', dataFile: 'data/figures/23_primary.json' },
  '24_specification': { id: '24_specification', kind: 'special', dataFile: 'data/figures/24_specification.json' },
  '25_evidence': { id: '25_evidence', kind: 'simple', dataFile: 'data/figures/25_evidence.json' },
  '26_gaps': { id: '26_gaps', kind: 'simple', dataFile: 'data/figures/26_gaps.json' },
  '27_architecture': { id: '27_architecture', kind: 'link', dataFile: null },
  '28_wheel': { id: '28_wheel', kind: 'special', dataFile: 'data/figures/28_wheel.json' },
};

export const REGISTERED_DATA_FILES = Object.values(FIGURE_REGISTRY)
  .map((entry) => entry.dataFile)
  .filter((f): f is string => f !== null);
