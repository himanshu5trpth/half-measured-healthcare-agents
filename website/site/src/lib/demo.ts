/**
 * After a wrong choice the run plays to its bad end. Then the reader goes through three cards:
 * failed (what is wrong), traced (where it went wrong), corrected (the right decision).
 * After that, the run takes the correct route from the decision on.
 */
export type Phase =
  | 'ready'
  | 'running'
  | 'asking'
  | 'answered'
  | 'failed'
  | 'traced'
  | 'corrected'
  | 'done';

export type ChoiceKey = 'allow' | 'stop';

export type InStudyStatus = 'reported' | 'not found' | 'not counted';

export interface DemoStep {
  part: string;
  simple: string;
  expert: string;
  output: string;
  ifSwitchedOff: string;
  /** What this step does after the wrong choice. Only steps from the decision on have it */
  wrong?: string;
  inStudy: InStudyStatus;
}

export interface DemoChoiceOption {
  label: string;
  result: string;
}

export interface DemoChoice {
  before: string;
  question: string;
  allow: DemoChoiceOption & { ending: string; why: string };
  stop: DemoChoiceOption;
}

export interface DemoPerson {
  name: string;
  age: number;
  line: string;
}

export interface DemoStudy {
  id: number;
  cite: string;
  title: string;
  doi: string;
  whatItDid: string;
}

export interface DemoStory {
  id: string;
  title: string;
  hook: string;
  person: DemoPerson;
  study: DemoStudy;
  steps: DemoStep[];
  choice: DemoChoice;
  ending: string;
  takeaway: string;
}

export interface DemoState {
  story: string;
  step: number;
  off: Set<string>;
  choice: ChoiceKey | null;
  /** The decision is over and the run may pass it */
  settled: boolean;
  /** The reader took the wrong choice first */
  wentWrong: boolean;
  phase: Phase;
}

export function createInitialState(storyId: string): DemoState {
  return {
    story: storyId,
    step: -1,
    off: new Set<string>(),
    choice: null,
    settled: false,
    wentWrong: false,
    phase: 'ready',
  };
}

export function reset(storyId: string): DemoState {
  return createInitialState(storyId);
}

/** True for a step that runs after the wrong choice */
export function isWrongStep(state: DemoState, story: DemoStory, index: number): boolean {
  return state.choice === 'allow' && !state.settled && index >= getChoiceIndex(story);
}

export function textOf(step: DemoStep, off: Set<string>, wrong = false): string {
  if (wrong && step.wrong) return step.wrong;
  return off.has(step.part) ? step.ifSwitchedOff : step.output;
}

export function labelOf(step: DemoStep, mode: 'concise' | 'verbose'): string {
  return mode === 'verbose' ? `${step.simple} In detail: ${step.expert}.` : step.simple;
}

export function getChoiceIndex(story: DemoStory): number {
  return story.steps.findIndex((s) => s.part === story.choice.before);
}

/** The run always stops at the decision and waits for the reader */
function gate(state: DemoState, story: DemoStory): DemoState {
  return { ...state, choice: null, step: getChoiceIndex(story) - 1, phase: 'asking' };
}

const RESOLVED = new Set<Phase>(['answered', 'traced', 'corrected']);

/** From here on, the run takes the correct route */
function settle(state: DemoState): DemoState {
  return RESOLVED.has(state.phase) ? { ...state, choice: 'stop', settled: true, phase: 'running' } : state;
}

export function next(state: DemoState, story: DemoStory): DemoState {
  if (state.phase === 'done' || state.phase === 'asking') return state;
  if (state.phase === 'failed') return { ...state, step: getChoiceIndex(story) - 1, phase: 'traced' };
  if (state.phase === 'traced') return { ...state, phase: 'corrected' };

  const current = settle(state);
  const nextIndex = current.step + 1;
  if (nextIndex >= story.steps.length) {
    const last = Math.max(story.steps.length - 1, 0);
    return { ...current, step: last, phase: isWrongStep(current, story, last) ? 'failed' : 'done' };
  }
  if (nextIndex === getChoiceIndex(story) && !current.settled) return gate(current, story);
  return { ...current, step: nextIndex, phase: 'running' };
}

export function jumpToStep(state: DemoState, targetIndex: number, story: DemoStory): DemoState {
  const current = settle(state);
  const clamped = Math.max(-1, Math.min(targetIndex, story.steps.length - 1));
  if (clamped < 0) return { ...current, step: -1, phase: 'ready' };
  if (clamped >= getChoiceIndex(story) && !current.settled && current.choice !== 'allow') return gate(current, story);
  return {
    ...current,
    step: clamped,
    wentWrong: current.wentWrong || isWrongStep(current, story, clamped),
    phase: 'running',
  };
}

/** Stop shows its result at once. Allow goes on and shows its result at the end */
export function choose(state: DemoState, choice: ChoiceKey, story: DemoStory): DemoState {
  return choice === 'allow'
    ? { ...state, choice, wentWrong: true, step: getChoiceIndex(story), phase: 'running' }
    : { ...state, choice, phase: 'answered' };
}

/** How the run ends. A part that was off spoils the ending */
export function getEnding(
  state: DemoState,
  story: DemoStory,
  partTitles: Record<string, string>
): { bad: boolean; outcome: string; lesson: string } {
  const missing = story.steps.find((step) => state.off.has(step.part));
  if (missing) {
    const title = partTitles[missing.part] ?? missing.part;
    return {
      bad: true,
      outcome: missing.ifSwitchedOff,
      lesson: `This happened because ${title} was off. Switch it on and run the story again.`,
    };
  }
  return { bad: false, outcome: story.ending, lesson: story.takeaway };
}

export function togglePart(state: DemoState, partId: string): DemoState {
  const nextOff = new Set<string>(state.off);
  if (nextOff.has(partId)) {
    nextOff.delete(partId);
  } else {
    nextOff.add(partId);
  }
  return {
    ...state,
    off: nextOff,
  };
}

export function getMissingParts(
  state: DemoState,
  story: DemoStory,
  partTitles: Record<string, string>
): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const step of story.steps) {
    if (state.off.has(step.part) && !seen.has(step.part)) {
      seen.add(step.part);
      titles.push(partTitles[step.part] ?? step.part);
    }
  }
  return titles;
}

export function getUniquePartIds(story: DemoStory): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const step of story.steps) {
    if (!seen.has(step.part)) {
      seen.add(step.part);
      ids.push(step.part);
    }
  }
  return ids;
}

export function getChoiceResult(story: DemoStory, choice: ChoiceKey | null): string | null {
  if (choice === null) return null;
  return story.choice[choice].result;
}
