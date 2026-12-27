import { blueprintData, blueprintParts, type BlueprintPart } from './studies';

export type ActionScope = 'Only reads' | 'Writes small things' | 'Writes orders';
export type PatientDataChoice = 'No' | 'Yes';
export type UtilizerChoice = 'Staff' | 'Patients' | 'Both';

export interface FitAnswers {
  action: ActionScope;
  patientData: PatientDataChoice;
  users: UtilizerChoice;
}

export const ONLY_READS_IDS: readonly string[] = [
  'core',
  'knowledge',
  'verifier',
  'answer',
  'audit',
  'benchmark',
  'pastdata',
  'owner',
  'update',
];

export const WRITES_SMALL_EXTRA_IDS: readonly string[] = [
  'access',
  'phi',
  'context',
  'consent',
  'gate',
  'execute',
  'systems',
  'identity',
  'limits',
  'shadow',
  'prospective',
  'watch',
  'incident',
  'versions',
];

export const PATIENT_DATA_EXTRA_IDS: readonly string[] = [
  'access',
  'phi',
  'consent',
  'context',
  'audit',
  'breach',
];

export const PATIENT_USER_EXTRA_IDS: readonly string[] = [
  'answer',
  'human',
  'reviewer',
];

/** Return matched blueprint part IDs in exact blueprintData.parts order. */
export function getFitPartIds(answers: FitAnswers): string[] {
  const matched = new Set<string>();

  if (answers.action === 'Writes orders') {
    for (const part of blueprintParts) matched.add(part.id);
  } else {
    for (const id of ONLY_READS_IDS) matched.add(id);
    if (answers.action === 'Writes small things') {
      for (const id of WRITES_SMALL_EXTRA_IDS) matched.add(id);
    }
  }

  if (answers.patientData === 'Yes') {
    for (const id of PATIENT_DATA_EXTRA_IDS) matched.add(id);
  }

  if (answers.users === 'Patients' || answers.users === 'Both') {
    for (const id of PATIENT_USER_EXTRA_IDS) matched.add(id);
  }

  return blueprintParts.filter((part) => matched.has(part.id)).map((part) => part.id);
}

/** Return matched BlueprintPart records in exact blueprintData.parts order. */
export function getFitParts(answers: FitAnswers): BlueprintPart[] {
  const idSet = new Set(getFitPartIds(answers));
  return blueprintParts.filter((part) => idSet.has(part.id));
}

/** Format the study count cleanly according to project rules. */
export function formatPartStudyCount(studies: number | null): string {
  if (studies === null) return 'Not counted';
  return `${studies} of 147 studies`;
}

/** Build a clean Markdown summary of the matched blueprint parts. */
export function buildFitMarkdown(
  answers: FitAnswers,
  parts: BlueprintPart[],
  caveat: string
): string {
  const lines: string[] = [
    '# Your healthcare agent blueprint',
    '',
    '## Your answers',
    `- Action scope: ${answers.action}`,
    `- Sees data of patients: ${answers.patientData}`,
    `- Who uses it: ${answers.users}`,
    '',
    `## Matched parts (${parts.length} of ${blueprintParts.length})`,
    '',
  ];

  for (const part of parts) {
    const groupName = blueprintData.groups[part.group] ?? part.group;
    lines.push(`### ${part.step}: ${part.title}`);
    lines.push(`- Group: ${groupName}`);
    lines.push(`- Evidence: ${formatPartStudyCount(part.studies)}`);
    lines.push('');
    lines.push(part.does);
    lines.push('');
    lines.push('How to build it:');
    for (const point of part.how) {
      lines.push(`- ${point}`);
    }
    lines.push('');
    lines.push(`Evidence note: ${part.gap}`);
    lines.push('');
  }

  lines.push('## Note');
  lines.push(caveat);
  lines.push('');

  return lines.join('\n');
}
