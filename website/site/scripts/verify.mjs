// node scripts/verify.mjs   Standalone verification of src/data, src/content-in, and UI source words.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const readJson = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));

const S = readJson('src/data/studies.json');
const E = readJson('src/data/expected_counts.json');
const F = readJson('src/data/fields.json');
const n = (fn) => S.filter(fn).length;
const eq = (name, got, want) =>
  assert.deepEqual(got, want, `${name}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`);

eq('studies', S.length, E.studies);
eq('ids', new Set(S.map((s) => s.id)).size, E.studies);
for (const [k, w] of [
  ['memory', E.memory],
  ['planning', E.planning],
  ['tools', E.tools],
  ['realData', E.realData],
  ['expertReview', E.expertReview],
  ['prospective', E.prospective],
  ['pathToHuman', E.pathToHuman],
  ['namedRule', E.namedRule],
]) {
  eq(k, n((s) => s[k] === true), w);
}

eq(
  'maintenance',
  ['Built, measured, or specified', 'Names the need', 'No mention found'].map((m) =>
    n((s) => s.maintenance === m)
  ),
  [E.maintenanceBuilt, E.maintenanceNamed, E.maintenanceNone]
);

const acts = S.filter((s) => s.acts);
eq(
  'acting',
  [
    acts.length,
    acts.filter((s) => !s.pathToHuman).length,
    acts.filter((s) => s.pathToHuman && s.prospective).length,
  ],
  [E.acting, E.actingNoRoute, E.actingRouteAndProspective]
);

eq(
  'comparisons',
  [
    n((s) => s.result !== null),
    n((s) => s.result === 'Agent better'),
    n((s) => s.result === 'Agent better' && s.realData && s.expertReview && s.uncertainty),
  ],
  [E.comparisons, E.favorAgent, E.favorAgentFullSupport]
);

const mean = (k) => Math.round((100 * S.reduce((a, s) => a + s[k], 0)) / S.length);
eq('71, 40, 25', [mean('canDoShare'), mean('testedShare'), mean('safeShare')], [
  E.canDoPercent,
  E.testedPercent,
  E.safePercent,
]);

eq(
  'blueprint',
  E.blueprintCounts.map((_, i) => n((s) => s.blueprint[i])),
  E.blueprintCounts
);

const V = (a, b, c) =>
  n((s) => (s.canDoShare > 0) === a && (s.testedShare > 0) === b && (s.safeShare > 0) === c);
eq(
  'venn',
  [
    V(true, true, true),
    V(true, true, false),
    V(true, false, true),
    V(true, false, false),
    V(false, true, false),
    V(false, true, true),
    V(false, false, true),
    V(false, false, false),
  ],
  Object.values(E.venn)
);

const three = (a) =>
  a.flatMap((x, i) => a.slice(i + 1).flatMap((y, j) => a.slice(i + j + 2).map((z) => [x, y, z])));
const many = (s) => s.design === 'Multi-agent' || s.design === 'Both compared';
const has = (s, k) => ((k === 'many' ? many(s) : s[k] === true) ? 1 : 0);
const total = (set) => S.reduce((a, s) => a + set.reduce((b, k) => b + has(s, k), 0), 0);
const ability = three(['planning', 'memory', 'reflection', 'tools', 'externalCalls', 'acts', 'many']).map(total);
const tests = three(['realData', 'expertReview', 'prospective', 'pilot', 'comparedNonAgent', 'comparedAgent']).map(total);
const gaps = ability.flatMap((a) => tests.map((t) => a - t));
eq('part choices', [gaps.length, gaps.filter((g) => g > 0).length], [E.partChoices, E.partChoicesAhead]);

// Content checks
const B = readJson('src/content-in/blueprint.json').parts;
const D = readJson('src/content-in/demos.json').demos;
const ok = (s, k, v) =>
  k === 'blueprint' ? s.blueprint[v] : Array.isArray(s[k]) ? s[k].includes(v) : s[k] === v;
for (const p of B) {
  if (p.filter) {
    eq(`blueprint part ${p.id}`, n((s) => Object.entries(p.filter).every(([k, v]) => ok(s, k, v))), p.studies);
  }
}
for (const d of D) {
  for (const s of d.steps) {
    assert(B.some((p) => p.id === s.part), `unknown part ${s.part} in ${d.id}`);
  }
}
const keys = new Set(F.map((f) => f.key));
const T = new Set(readJson('src/data/chart_types.json').map((c) => c.id));
for (const q of readJson('src/content-in/starter_questions.json')) {
  assert(T.has(q.chart), `unknown chart ${q.chart}`);
  for (const k of [q.x, q.y, q.z]) {
    assert(k === null || keys.has(k), `${k} in ${q.question}`);
  }
}
for (const f of readJson('src/content-in/results.json').figures) {
  if (f.data) {
    const localDataPath = f.data.replace(/^data\//, 'src/data/');
    readJson(localDataPath);
  }
}

for (const f of readdirSync(new URL('src/content-in/', root)).filter((x) => x !== 'about.json')) {
  const t = readFileSync(new URL(`src/content-in/${f}`, root), 'utf8');
  for (const w of [/made-up/i, /synthetic/i, / -- /, /—/]) {
    assert(!w.test(t), `${w} in src/content-in/${f}`);
  }
}

// Check authored UI files in src/pages and src/components for forbidden words
const walk = (dir) => {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else if (/\.(astro|tsx|ts|jsx|js)$/.test(entry)) out.push(full);
  }
  return out;
};

const forbiddenPatterns = [
  { re: /\bmade-up\b/i, label: 'made-up' },
  { re: /\bsynthetic\b/i, label: 'synthetic' },
  { re: /\bnovel\b/i, label: 'novel' },
  { re: /\bstate of the art\b/i, label: 'state of the art' },
  { re: /\bstate-of-the-art\b/i, label: 'state-of-the-art' },
  { re: /\bcomprehensive\b/i, label: 'comprehensive' },
  { re: /\brobust\b/i, label: 'robust' },
  { re: /\bthe first\b/i, label: 'the first' },
];

for (const dir of ['src/pages', 'src/components']) {
  const fullDir = fileURLToPath(new URL(dir, root));
  for (const file of walk(fullDir)) {
    const text = readFileSync(file, 'utf8');
    // Strip single-line and block comments so code notes do not false-positive
    const withoutComments = text
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    for (const { re, label } of forbiddenPatterns) {
      assert(!re.test(withoutComments), `Forbidden word "${label}" found in ${file}`);
    }
  }
}

console.log(
  `site verify passed. ${S.length} studies, ${F.length} fields, ${T.size} graph types, ${B.length} blueprint parts, ${D.length} stories.`
);
