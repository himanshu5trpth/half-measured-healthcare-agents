import studiesRaw from '../data/studies.json';
import fieldsRaw from '../data/fields.json';
import blueprintRaw from '../content-in/blueprint.json';
import expectedCountsRaw from '../data/expected_counts.json';

export type GroupKey = 'canDo' | 'tested' | 'safe';

export interface Study {
  id: number;
  cite: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  venueType: string;
  source: string;
  doi: string | null;
  url: string | null;
  countries: string[];
  income: string | null;
  funded: boolean;
  clinicalTeam: boolean;
  paperWords: number | null;
  task: string;
  domain: string;
  use: string;
  riskTier: string;
  inputs: string[];
  design: string;
  teamwork: string | null;
  agents: number | null;
  planning: boolean;
  memory: boolean;
  reflection: boolean;
  tools: boolean;
  externalCalls: boolean;
  techniques: string[];
  models: string[];
  modelAccess: string | null;
  modelSizes: string[];
  autonomy: string;
  acts: boolean;
  clinicalAction: boolean;
  permissions: boolean;
  irreversible: boolean;
  settings: string[];
  dataTiming: string | null;
  dataKind: string | null;
  publicData: boolean;
  realData: boolean;
  expertReview: boolean;
  experts: number | null;
  prospective: boolean;
  pilot: boolean;
  stage: string | null;
  evidence: string;
  evalUnit: string | null;
  evalSize: number | null;
  comparedNonAgent: boolean;
  comparedAgent: boolean;
  result: string | null;
  uncertainty: boolean;
  ablation: boolean;
  costMeasured: boolean;
  code: boolean;
  prompts: boolean;
  codeAndPrompts: boolean;
  pathToHuman: boolean;
  namedRule: boolean;
  rules: string[];
  rulesCount: number;
  maintenance: string;
  maintenanceParts: string[];
  maintenanceNote: string | null;
  reportsFailure: boolean;
  failureTypes: string[];
  failureCount: number;
  gaps: string[];
  authorThemes: string[];
  capabilityScore: number;
  assuranceScore: number;
  nineParts: number;
  blueprintParts: number;
  canDoShare: number;
  testedShare: number;
  safeShare: number;
  blueprint: boolean[];
  contribution: string | null;
  finding: string | null;
  limitations: string | null;
  [key: string]: unknown;
}

export interface Field {
  key: string;
  type: 'id' | 'text' | 'cat' | 'multi' | 'bool' | 'num' | 'link' | string;
  group: string;
  label: string;
  simple: string;
  help: string;
}

export interface BlueprintPart {
  id: string;
  group: string;
  step: string;
  title: string;
  box: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  simple: string;
  does: string;
  how: string[];
  gap: string;
  studies: number | null;
  filter: Record<string, string | number | boolean> | null;
}

export interface BlueprintData {
  note: string;
  groups: Record<string, string>;
  parts: BlueprintPart[];
}

export interface GroupMeta {
  key: GroupKey;
  label: string;
  simpleLabel: string;
  description: string;
  shareKey: 'canDoShare' | 'testedShare' | 'safeShare';
  percent: number;
  colorVar: string;
  tintVar: string;
  borderVar: string;
  lightHex: string;
  darkHex: string;
  shape: 'circle' | 'square' | 'diamond';
  cssClass: 'can-do' | 'tested' | 'safe';
}

export const OPEN_STUDY_EVENT = 'hm-open-study';
export const CLOSE_STUDY_EVENT = 'hm-close-study';

export const studies: Study[] = studiesRaw as Study[];
export const fields: Field[] = fieldsRaw as Field[];
export const blueprintData: BlueprintData = blueprintRaw as BlueprintData;
export const blueprintParts: BlueprintPart[] = blueprintData.parts;
export const expectedCounts = expectedCountsRaw;

const studiesById = new Map<number, Study>(studies.map((s) => [s.id, s]));

/** Return true when a study satisfies every condition in a blueprint filter object. */
export function matchesBlueprintFilter(
  study: Study,
  filter: Record<string, unknown> | null | undefined
): boolean {
  if (!filter) return false;
  return Object.entries(filter).every(([key, value]) => {
    if (key === 'blueprint') {
      const idx = Number(value);
      return Array.isArray(study.blueprint) && Boolean(study.blueprint[idx]);
    }
    const fieldValue = study[key];
    if (Array.isArray(fieldValue)) {
      return fieldValue.includes(value);
    }
    return fieldValue === value;
  });
}

/**
 * Format a cell value using the project wording rules:
 * true -> 'Reported'
 * false -> 'Not reported'
 * null / undefined / '' / [] -> 'Not stated'
 */
export function formatCellValue(value: unknown, _type?: string): string {
  if (value === true) return 'Reported';
  if (value === false) return 'Not reported';
  if (value === null || value === undefined) return 'Not stated';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'Not stated';
    return value.map((item) => formatCellValue(item)).join(', ');
  }
  if (typeof value === 'string') {
    return value.trim() === '' ? 'Not stated' : value;
  }
  if (typeof value === 'number') {
    return Number.isNaN(value) ? 'Not stated' : String(value);
  }
  return String(value);
}

/** Study numbers of a link such as ?ids=30,82,149. Unknown holds what is not one of the 147 studies. */
export function parseStudyIds(search: string): { ids: number[]; unknown: string[] } {
  const parts = (new URLSearchParams(search).get('ids') ?? '').split(/[\s,;]+/).filter(Boolean);
  const known = (p: string) => /^\d+$/.test(p) && studiesById.has(Number(p));
  return {
    ids: [...new Set(parts.filter(known).map(Number))].sort((a, b) => a - b),
    unknown: [...new Set(parts.filter((p) => !known(p)))],
  };
}

/** Look up a single study by its numeric id. */
export function getStudyById(id: number): Study | undefined {
  return studiesById.get(id);
}

/** Open the study card for a given id, updating ?study=<id> and dispatching hm-open-study. */
export function openStudyCard(id: number): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('study', String(id));
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history restrictions
  }
  window.dispatchEvent(new CustomEvent<{ id: number }>(OPEN_STUDY_EVENT, { detail: { id } }));
}

/** Clear ?study= from URL and notify listeners to close the study card. */
export function closeStudyCard(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('study')) {
      url.searchParams.delete('study');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history restrictions
  }
  window.dispatchEvent(new CustomEvent(CLOSE_STUDY_EVENT));
}

const GROUP_META: Record<GroupKey, GroupMeta> = {
  canDo: {
    key: 'canDo',
    label: 'Can do',
    simpleLabel: 'Can do',
    description: 'Memory, planning, and tools',
    shareKey: 'canDoShare',
    percent: expectedCounts.canDoPercent,
    colorVar: 'var(--can-do)',
    tintVar: 'var(--can-do-tint)',
    borderVar: 'var(--can-do-border)',
    lightHex: '#1858B8',
    darkHex: '#5CA0FF',
    shape: 'circle',
    cssClass: 'can-do',
  },
  tested: {
    key: 'tested',
    label: 'Tested',
    simpleLabel: 'Tested',
    description: 'Real-world data, expert review, and prospective study',
    shareKey: 'testedShare',
    percent: expectedCounts.testedPercent,
    colorVar: 'var(--tested)',
    tintVar: 'var(--tested-tint)',
    borderVar: 'var(--tested-border)',
    lightHex: '#0B7A68',
    darkHex: '#35C9B0',
    shape: 'square',
    cssClass: 'tested',
  },
  safe: {
    key: 'safe',
    label: 'Safe',
    simpleLabel: 'Safe',
    description: 'Path to a human, named rule, and maintenance',
    shareKey: 'safeShare',
    percent: expectedCounts.safePercent,
    colorVar: 'var(--safe)',
    tintVar: 'var(--safe-tint)',
    borderVar: 'var(--safe-border)',
    lightHex: '#B45714',
    darkHex: '#F29B58',
    shape: 'diamond',
    cssClass: 'safe',
  },
};

export function getGroupMeta(group: GroupKey): GroupMeta {
  return GROUP_META[group];
}

export const BLUEPRINT_15_NAMES: string[] = [
  'FHIR or HL7 link',
  'Consent checked in system',
  'Memory beyond one call',
  'Separate verifier check',
  'Permissions required',
  'Approval before acting',
  'Path to a human',
  'Expert review',
  'Rule built in',
  'Audit trail log',
  'Benchmark or simulation',
  'Shadow mode',
  'Prospective data',
  'Pilot test',
  'Maintenance addressed',
];
