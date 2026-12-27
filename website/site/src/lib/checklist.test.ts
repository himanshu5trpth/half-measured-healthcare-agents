import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_OPTIONS,
  checklistData,
  countByOption,
  countReported,
  createEmptySelections,
  formatChecklistMarkdown,
  getExampleSelections,
} from './checklist';

describe('15-question readiness checklist', () => {
  it('loads all 15 questions and 4 neutral options', () => {
    expect(checklistData.items).toHaveLength(15);
    expect(CHECKLIST_OPTIONS).toEqual([
      'Reported',
      'Not reported',
      'Does not apply',
      'Unsure',
    ]);
    expect(checklistData.examples).toEqual([30, 82, 149, 151, 207]);
  });

  it('produces exact Reported counts [6, 4, 3, 7, 7] for the 5 example studies', () => {
    const counts = checklistData.examples.map((id) => countReported(getExampleSelections(id)));
    expect(counts).toEqual([6, 4, 3, 7, 7]);
  });

  it('fills every question with Reported or Not reported for each example', () => {
    for (const id of checklistData.examples) {
      const sel = getExampleSelections(id);
      const tally = countByOption(sel);
      expect(tally.Reported + tally['Not reported']).toBe(15);
      expect(tally['Does not apply']).toBe(0);
      expect(tally.Unsure).toBe(0);
    }
  });

  it('exports neutral markdown with caveat and maintenance note', () => {
    const empty = createEmptySelections();
    const md = formatChecklistMarkdown(empty, null);
    expect(md).toContain(checklistData.title);
    expect(md).toContain(checklistData.caveat);
    expect(md).toContain(checklistData.noteOnMaintenance);
    expect(md).toContain('Not stated');

    const filled = formatChecklistMarkdown(getExampleSelections(207), '207 Amagai');
    expect(filled).toContain('207 Amagai');
    expect(filled).toContain('**Reported**');
    expect(filled).toContain('**Not reported**');
    expect(filled).not.toMatch(/\bscore\b.*\d|\bpass\b|\bfail\b|\bcertificate awarded\b/i);
  });
});
