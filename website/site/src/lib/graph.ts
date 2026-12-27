export type Study = Record<string, any> & { id: number };
export type Row = { x: string; g: string; ids: number[]; value: number | null };

export interface PartOption {
  key: string;
  label: string;
  shortLabel: string;
  paperDefault: boolean;
}

export const ABILITY_OPTIONS: PartOption[] = [
  { key: 'memory', label: 'Memory', shortLabel: 'Memory', paperDefault: true },
  { key: 'planning', label: 'Planning', shortLabel: 'Planning', paperDefault: true },
  { key: 'tools', label: 'Tools and API', shortLabel: 'Tools', paperDefault: true },
  { key: 'reflection', label: 'Reflection', shortLabel: 'Reflection', paperDefault: false },
  { key: 'externalCalls', label: 'External calls', shortLabel: 'Ext. calls', paperDefault: false },
  { key: 'acts', label: 'Acts on its own', shortLabel: 'Acts', paperDefault: false },
  { key: 'many', label: 'More than one agent', shortLabel: 'Multi-agent', paperDefault: false },
];

export const TEST_OPTIONS: PartOption[] = [
  { key: 'realData', label: 'Real-world data', shortLabel: 'Real data', paperDefault: true },
  { key: 'expertReview', label: 'Expert review', shortLabel: 'Expert rev.', paperDefault: true },
  { key: 'prospective', label: 'Prospective data', shortLabel: 'Prospective', paperDefault: true },
  { key: 'pilot', label: 'Pilot study', shortLabel: 'Pilot', paperDefault: false },
  { key: 'comparedNonAgent', label: 'Non-agent baseline', shortLabel: 'Non-agent cmp.', paperDefault: false },
  { key: 'comparedAgent', label: 'Agent baseline', shortLabel: 'Agent cmp.', paperDefault: false },
];

export const PAPER_DEFAULT_ABILITIES = ['memory', 'planning', 'tools'];
export const PAPER_DEFAULT_TESTS = ['realData', 'expertReview', 'prospective'];

const show = (v: unknown): string =>
  v === true ? 'Yes' : v === false ? 'No' : v == null || v === '' ? 'Not stated' : String(v);

/** A list such as inputs counts once for each entry. An empty list counts as not stated. */
const values = (s: Study, key: string | null): string[] =>
  key === null
    ? ['']
    : Array.isArray(s[key])
      ? s[key].length
        ? s[key].map(show)
        : ['Not stated']
      : [show(s[key])];

/** Groups studies by x and optional g. Without y the value is count, with y it is mean. */
export function group(
  studies: Study[],
  x: string,
  y: string | null = null,
  g: string | null = null
): Row[] {
  const cells = new Map<string, { x: string; g: string; ids: number[]; nums: number[] }>();
  for (const s of studies) {
    for (const a of values(s, x)) {
      for (const b of values(s, g)) {
        const k = JSON.stringify([a, b]);
        const c = cells.get(k) ?? { x: a, g: b, ids: [], nums: [] };
        c.ids.push(s.id);
        if (y && s[y] != null) c.nums.push(Number(s[y]));
        cells.set(k, c);
      }
    }
  }
  return [...cells.values()].map((c) => ({
    x: c.x,
    g: c.g,
    ids: c.ids,
    value: !y
      ? c.ids.length
      : c.nums.length
        ? c.nums.reduce((a, n) => a + n, 0) / c.nums.length
        : null,
  }));
}

/** One trace per group. customdata holds study IDs so a click opens matching studies. */
export function barTraces(rows: Row[]) {
  return [...new Set(rows.map((r) => r.g))].map((g) => {
    const q = rows.filter((r) => r.g === g);
    return {
      type: 'bar',
      name: g,
      x: q.map((r) => r.x),
      y: q.map((r) => r.value),
      customdata: q.map((r) => r.ids),
      hovertemplate: '%{x}<br>%{y}<extra>' + g + '</extra>',
    };
  });
}

export function hasPart(s: Study, key: string): boolean {
  if (key === 'many') return s.design === 'Multi-agent' || s.design === 'Both compared';
  return s[key] === true;
}

export function partShare(studies: Study[], keys: string[]): number {
  if (!studies.length || !keys.length) return 0;
  return (
    studies.reduce(
      (acc, s) => acc + keys.filter((k) => hasPart(s, k)).length / keys.length,
      0
    ) / studies.length
  );
}

/** Difference between mean share of chosen abilities and chosen forms of testing. */
export const lead = (studies: Study[], abilities: string[], tests: string[]): number =>
  partShare(studies, abilities) - partShare(studies, tests);

export function combinations3(items: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      for (let k = j + 1; k < items.length; k++) {
        out.push([items[i], items[j], items[k]]);
      }
    }
  }
  return out;
}

export interface PartCombination {
  index: number;
  abilityIndex: number;
  testIndex: number;
  abilities: string[];
  tests: string[];
  abilityShare: number;
  testShare: number;
  lead: number;
  ahead: boolean;
  isDefault: boolean;
}

export interface PartCombinationSummary {
  total: number;
  aheadCount: number;
  nonAheadCount: number;
  abilityCombos: string[][];
  testCombos: string[][];
  combinations: PartCombination[];
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item) => b.includes(item));
}

/** Compute all 35 x 20 = 700 combinations of 3 of 7 abilities vs 3 of 6 tests. */
export function allPartCombinations(studies: Study[]): PartCombinationSummary {
  const abilityCombos = combinations3(ABILITY_OPTIONS.map((o) => o.key));
  const testCombos = combinations3(TEST_OPTIONS.map((o) => o.key));
  const abilityShares = abilityCombos.map((c) => partShare(studies, c));
  const testShares = testCombos.map((c) => partShare(studies, c));

  const combinations: PartCombination[] = [];
  let aheadCount = 0;

  for (let ai = 0; ai < abilityCombos.length; ai++) {
    for (let ti = 0; ti < testCombos.length; ti++) {
      const aShare = abilityShares[ai];
      const tShare = testShares[ti];
      const diff = aShare - tShare;
      // Use exact integer count check to prevent floating point ties at boundary
      const aCount = studies.reduce(
        (acc, s) => acc + abilityCombos[ai].filter((k) => hasPart(s, k)).length,
        0
      );
      const tCount = studies.reduce(
        (acc, s) => acc + testCombos[ti].filter((k) => hasPart(s, k)).length,
        0
      );
      const ahead = aCount > tCount;
      if (ahead) aheadCount++;
      combinations.push({
        index: ai * testCombos.length + ti,
        abilityIndex: ai,
        testIndex: ti,
        abilities: abilityCombos[ai],
        tests: testCombos[ti],
        abilityShare: aShare,
        testShare: tShare,
        lead: diff,
        ahead,
        isDefault:
          sameSet(abilityCombos[ai], PAPER_DEFAULT_ABILITIES) &&
          sameSet(testCombos[ti], PAPER_DEFAULT_TESTS),
      });
    }
  }

  return {
    total: combinations.length,
    aheadCount,
    nonAheadCount: combinations.length - aheadCount,
    abilityCombos,
    testCombos,
    combinations,
  };
}
