import { describe, expect, test } from 'vitest';
import studies from '../data/studies.json';
import resultsContent from '../content-in/results.json';
import {
  ABILITY_OPTIONS,
  PAPER_DEFAULT_ABILITIES,
  PAPER_DEFAULT_TESTS,
  TEST_OPTIONS,
  allPartCombinations,
  barTraces,
  group,
  lead,
} from './graph';
import { FIGURE_REGISTRY, REGISTERED_DATA_FILES } from './figures/registry';
import { getSimpleFigurePanels } from './figures/simple';

describe('graph helpers', () => {
  test('tasks add up to 147 and keep the study numbers', () => {
    const rows = group(studies as any, 'task');
    expect(rows.reduce((acc, q) => acc + (q.value ?? 0), 0)).toBe(147);
    expect(rows.find((q) => q.x === 'Diagnosis')?.ids).toHaveLength(41);
    expect(barTraces(group(studies as any, 'year', null, 'design')).length).toBe(4);
  });

  test('abilities lead tests by 31 points with the paper parts', () => {
    expect(ABILITY_OPTIONS).toHaveLength(7);
    expect(TEST_OPTIONS).toHaveLength(6);
    const diff = lead(studies as any, PAPER_DEFAULT_ABILITIES, PAPER_DEFAULT_TESTS);
    expect(Math.round(100 * diff)).toBe(31);
  });

  test('allPartCombinations yields 700 choices with 684 ahead and 16 non-ahead', () => {
    const summary = allPartCombinations(studies as any);
    expect(summary.total).toBe(700);
    expect(summary.aheadCount).toBe(684);
    expect(summary.nonAheadCount).toBe(16);
    expect(summary.combinations.filter((c) => c.isDefault)).toHaveLength(1);
  });
});

describe('figure gallery registry', () => {
  test('maps all 28 figures and every JSON data file in results.json', () => {
    const expectedFigures = resultsContent.figures;
    expect(expectedFigures).toHaveLength(28);
    expect(REGISTERED_DATA_FILES).toHaveLength(27);

    for (const fig of expectedFigures) {
      const entry = FIGURE_REGISTRY[fig.id];
      expect(entry, `Missing registry entry for ${fig.id}`).toBeDefined();
      expect(entry.dataFile).toBe(fig.data);
      if (entry.kind === 'simple') {
        const panels = getSimpleFigurePanels(fig.id);
        expect(panels.length, `No plot panels for simple figure ${fig.id}`).toBeGreaterThan(0);
      }
    }
  });
});
