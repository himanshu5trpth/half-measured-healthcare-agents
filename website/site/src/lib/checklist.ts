import checklistRaw from '../content-in/checklist.json';
import { getStudyById, type Study } from './studies';

export type ChecklistOption = 'Reported' | 'Not reported' | 'Does not apply' | 'Unsure';

export interface ChecklistItem {
  position: number;
  question: string;
  group: string;
  studies: number;
}

export interface ChecklistData {
  title: string;
  intro: string;
  options: ChecklistOption[];
  caveat: string;
  noteOnMaintenance: string;
  items: ChecklistItem[];
  examples: number[];
}

export const checklistData: ChecklistData = checklistRaw as ChecklistData;

export const CHECKLIST_OPTIONS: ChecklistOption[] = checklistData.options;

export const CHECKLIST_EXAMPLE_LABELS: Record<number, string> = {
  30: '30 Goh',
  82: '82 Xu',
  149: '149 Kumar',
  151: '151 Thaiprayoon',
  207: '207 Amagai',
};

export type ChecklistSelections = Record<number, ChecklistOption | null>;

export function createEmptySelections(): ChecklistSelections {
  const out: ChecklistSelections = {};
  for (const item of checklistData.items) {
    out[item.position] = null;
  }
  return out;
}

export function selectionsFromStudy(study: Study): ChecklistSelections {
  const out: ChecklistSelections = {};
  for (const item of checklistData.items) {
    out[item.position] = study.blueprint[item.position] ? 'Reported' : 'Not reported';
  }
  return out;
}

export function getExampleSelections(studyId: number): ChecklistSelections {
  const study = getStudyById(studyId);
  if (!study) return createEmptySelections();
  return selectionsFromStudy(study);
}

export function countReported(selections: ChecklistSelections): number {
  return checklistData.items.reduce(
    (sum, item) => sum + (selections[item.position] === 'Reported' ? 1 : 0),
    0
  );
}

export function countByOption(selections: ChecklistSelections): Record<ChecklistOption, number> {
  const counts: Record<ChecklistOption, number> = {
    Reported: 0,
    'Not reported': 0,
    'Does not apply': 0,
    Unsure: 0,
  };
  for (const item of checklistData.items) {
    const val = selections[item.position];
    if (val) counts[val] += 1;
  }
  return counts;
}

export function formatChecklistMarkdown(
  selections: ChecklistSelections,
  exampleLabel?: string | null
): string {
  const lines: string[] = [
    `# ${checklistData.title}`,
    '',
    checklistData.caveat,
  ];
  if (exampleLabel) {
    lines.push('', `Pre-filled from study: ${exampleLabel}`);
  }
  lines.push('');

  let currentGroup = '';
  for (const item of checklistData.items) {
    if (item.group !== currentGroup) {
      currentGroup = item.group;
      lines.push(`## ${currentGroup}`);
      lines.push('');
    }
    const chosen = selections[item.position] ?? 'Not stated';
    lines.push(`- ${item.position + 1}. ${item.question}: **${chosen}** (${item.studies} of 147 studies)`);
  }

  lines.push('', checklistData.noteOnMaintenance);
  return lines.join('\n') + '\n';
}
