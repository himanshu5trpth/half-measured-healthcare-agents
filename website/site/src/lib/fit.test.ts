import { describe, expect, it } from 'vitest';
import siteContent from '../content-in/site.json';
import { blueprintParts } from './studies';
import {
  buildFitMarkdown,
  getFitPartIds,
  getFitParts,
  ONLY_READS_IDS,
  PATIENT_DATA_EXTRA_IDS,
  PATIENT_USER_EXTRA_IDS,
  WRITES_SMALL_EXTRA_IDS,
  type ActionScope,
  type FitAnswers,
  type PatientDataChoice,
  type UtilizerChoice,
} from './fit';

const ACTIONS: ActionScope[] = ['Only reads', 'Writes small things', 'Writes orders'];
const PATIENT_DATA: PatientDataChoice[] = ['No', 'Yes'];
const USERS: UtilizerChoice[] = ['Staff', 'Patients', 'Both'];

function expectedIdSet(answers: FitAnswers): Set<string> {
  const set = new Set<string>();
  if (answers.action === 'Writes orders') {
    for (const p of blueprintParts) set.add(p.id);
  } else {
    for (const id of ONLY_READS_IDS) set.add(id);
    if (answers.action === 'Writes small things') {
      for (const id of WRITES_SMALL_EXTRA_IDS) set.add(id);
    }
  }
  if (answers.patientData === 'Yes') {
    for (const id of PATIENT_DATA_EXTRA_IDS) set.add(id);
  }
  if (answers.users === 'Patients' || answers.users === 'Both') {
    for (const id of PATIENT_USER_EXTRA_IDS) set.add(id);
  }
  return set;
}

describe('blueprint fit rules', () => {
  it('references only valid blueprint part IDs across all rule sets', () => {
    const valid = new Set(blueprintParts.map((p) => p.id));
    expect(valid.size).toBe(35);
    for (const id of [
      ...ONLY_READS_IDS,
      ...WRITES_SMALL_EXTRA_IDS,
      ...PATIENT_DATA_EXTRA_IDS,
      ...PATIENT_USER_EXTRA_IDS,
    ]) {
      expect(valid.has(id)).toBe(true);
    }
  });

  const combos: FitAnswers[] = [];
  for (const action of ACTIONS) {
    for (const patientData of PATIENT_DATA) {
      for (const users of USERS) {
        combos.push({ action, patientData, users });
      }
    }
  }

  it('covers all 18 combinations of answers', () => {
    expect(combos).toHaveLength(18);
  });

  for (const answers of combos) {
    const label = `${answers.action} | patient data: ${answers.patientData} | users: ${answers.users}`;

    it(`matches exact parts and Markdown sections for ${label}`, () => {
      const wantSet = expectedIdSet(answers);
      const wantOrdered = blueprintParts.filter((p) => wantSet.has(p.id)).map((p) => p.id);

      const gotIds = getFitPartIds(answers);
      const gotParts = getFitParts(answers);

      expect(gotIds).toEqual(wantOrdered);
      expect(gotParts.map((p) => p.id)).toEqual(wantOrdered);
      expect(new Set(gotIds).size).toBe(wantSet.size);

      if (answers.action === 'Writes orders') {
        expect(gotIds).toHaveLength(35);
      }
      if (answers.action === 'Only reads' && answers.patientData === 'No' && answers.users === 'Staff') {
        expect(gotIds).toHaveLength(9);
      }
      if (
        answers.action === 'Writes small things' &&
        answers.patientData === 'No' &&
        answers.users === 'Staff'
      ) {
        expect(gotIds).toHaveLength(23);
      }

      const caveat = siteContent.blueprint.fit.caveat;
      const md = buildFitMarkdown(answers, gotParts, caveat);

      // Answers section
      expect(md).toContain('## Your answers');
      expect(md).toContain(answers.action);
      expect(md).toContain(answers.patientData);
      expect(md).toContain(answers.users);
      expect(md).toContain(`## Matched parts (${gotParts.length} of 35)`);

      // Every matched part details
      for (const part of gotParts) {
        expect(md).toContain(`### ${part.step}: ${part.title}`);
        expect(md).toContain(part.does);
        expect(part.how).toHaveLength(3);
        for (const bullet of part.how) {
          expect(md).toContain(`- ${bullet}`);
        }
        expect(md).toContain(part.gap);
      }

      // Caveat verbatim
      expect(md).toContain(caveat);
    });
  }
});
