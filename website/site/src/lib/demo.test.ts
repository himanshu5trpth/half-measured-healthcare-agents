import { describe, expect, it } from 'vitest';
import demosRaw from '../content-in/demos.json';
import blueprintRaw from '../content-in/blueprint.json';
import {
  choose,
  createInitialState,
  getChoiceIndex,
  getChoiceResult,
  getEnding,
  getMissingParts,
  getUniquePartIds,
  isWrongStep,
  jumpToStep,
  labelOf,
  next,
  reset,
  textOf,
  togglePart,
  type DemoState,
  type DemoStory,
} from './demo';

const demos = demosRaw.demos as DemoStory[];
const partTitles: Record<string, string> = Object.fromEntries(
  blueprintRaw.parts.map((part) => [part.id, part.title])
);

const getStory = (id: string): DemoStory => {
  const found = demos.find((d) => d.id === id);
  if (!found) throw new Error(`Story not found: ${id}`);
  return found;
};

function playToDecision(story: DemoStory): DemoState {
  let state = createInitialState(story.id);
  while (state.phase === 'ready' || state.phase === 'running') state = next(state, story);
  expect([state.phase, state.step]).toEqual(['asking', getChoiceIndex(story) - 1]);
  return state;
}

describe('demo state machine', () => {
  it('starts in ready phase at step -1 with no parts switched off', () => {
    const state = createInitialState('refill');
    expect(state.story).toBe('refill');
    expect(state.step).toBe(-1);
    expect(state.phase).toBe('ready');
    expect(state.choice).toBeNull();
    expect(state.off.size).toBe(0);
  });

  it('pauses right before choice.before when choice is null on refill', () => {
    const refill = getStory('refill');
    const choiceIndex = getChoiceIndex(refill);
    expect(choiceIndex).toBe(4);
    expect(refill.steps[choiceIndex].part).toBe('verifier');

    let state = createInitialState(refill.id);
    // Advance through steps 0, 1, 2, 3
    for (let i = 0; i < choiceIndex; i += 1) {
      state = next(state, refill);
      expect(state.phase).toBe('running');
      expect(state.step).toBe(i);
    }

    // Next step would enter verifier, so it pauses and asks
    state = next(state, refill);
    expect(state.phase).toBe('asking');
    expect(state.step).toBe(choiceIndex - 1);

    // Calling next while asking stays in asking phase
    const unchanged = next(state, refill);
    expect(unchanged).toEqual(state);
  });

  it('transitions cleanly after allow or stop and runs refill to completion', () => {
    const refill = getStory('refill');

    for (const option of ['allow', 'stop'] as const) {
      let state = createInitialState(refill.id);
      while (state.phase !== 'asking') {
        state = next(state, refill);
      }

      expect(getChoiceResult(refill, null)).toBeNull();
      state = choose(state, option, refill);
      expect(state.choice).toBe(option);
      expect(state.phase).toBe(option === 'allow' ? 'running' : 'answered');
      expect(getChoiceResult(refill, state.choice)).toBe(refill.choice[option].result);

      // Step through remaining steps including verifier through watch
      let guard = 0;
      while (state.phase !== 'done' && guard < 30) {
        state = next(state, refill);
        guard += 1;
      }

      expect(state.phase).toBe('done');
      expect(state.wentWrong).toBe(option === 'allow');
      expect(state.choice).toBe('stop');
      expect(getEnding(state, refill, partTitles).outcome).toBe(refill.ending);
      expect(state.step).toBe(refill.steps.length - 1);
      expect(guard).toBeLessThan(30);

      // Further next calls stay done
      expect(next(state, refill)).toEqual(state);
    }
  });

  it('returns ifSwitchedOff when verifier is toggled off and lists its blueprint title', () => {
    const refill = getStory('refill');
    const verifierStep = refill.steps.find((s) => s.part === 'verifier')!;
    const initial = createInitialState(refill.id);

    // On by default
    expect(textOf(verifierStep, initial.off)).toBe(verifierStep.output);
    expect(getMissingParts(initial, refill, partTitles)).toEqual([]);

    // Switch verifier off without mutating initial state
    const offState = togglePart(initial, 'verifier');
    expect(initial.off.has('verifier')).toBe(false);
    expect(offState.off.has('verifier')).toBe(true);
    expect(textOf(verifierStep, offState.off)).toBe(verifierStep.ifSwitchedOff);
    expect(getMissingParts(offState, refill, partTitles)).toEqual(['Verifier']);

    // Switch verifier back on
    const backOn = togglePart(offState, 'verifier');
    expect(backOn.off.has('verifier')).toBe(false);
    expect(textOf(verifierStep, backOn.off)).toBe(verifierStep.output);
    expect(getMissingParts(backOn, refill, partTitles)).toEqual([]);
  });

  it('lists multiple switched-off parts in story order with blueprint titles', () => {
    const refill = getStory('refill');
    let state = createInitialState(refill.id);
    state = togglePart(state, 'audit');
    state = togglePart(state, 'gate');
    state = togglePart(state, 'verifier');

    expect(getMissingParts(state, refill, partTitles)).toEqual([
      'Verifier',
      'Action Gate',
      'Audit Trail',
    ]);
  });

  it('resets state cleanly and returns simple or expert labels', () => {
    const refill = getStory('refill');
    let state = createInitialState(refill.id);
    state = togglePart(state, 'verifier');
    state = next(state, refill);
    state = reset('call');

    expect(state.story).toBe('call');
    expect(state.step).toBe(-1);
    expect(state.phase).toBe('ready');
    expect(state.choice).toBeNull();
    expect(state.off.size).toBe(0);

    expect(labelOf(refill.steps[0], 'concise')).toBe(refill.steps[0].simple);
    expect(labelOf(refill.steps[0], 'verbose')).toBe(`${refill.steps[0].simple} In detail: ${refill.steps[0].expert}.`);
  });

  it('plays the wrong route to its end, then shows what, where, and the right decision', () => {
    for (const story of demos) {
      const at = getChoiceIndex(story);
      let state = playToDecision(story);
      state = choose(state, 'allow', story);
      expect(state.step).toBe(at);
      const wrongSteps: number[] = [at];
      while (state.phase === 'ready' || state.phase === 'running') {
        state = next(state, story);
        if (state.phase === 'running' && isWrongStep(state, story, state.step)) {
          wrongSteps.push(state.step);
          const step = story.steps[state.step];
          expect(step.wrong, `${story.id} ${step.part}`).toBeTruthy();
          expect(textOf(step, state.off, true)).toBe(step.wrong);
        }
      }
      expect(wrongSteps).toEqual(story.steps.map((_, i) => i).slice(at));
      expect(state.phase).toBe('failed');
      state = next(state, story);
      expect([state.phase, state.step]).toEqual(['traced', at - 1]);
      state = next(state, story);
      expect(state.phase).toBe('corrected');
      state = next(state, story);
      expect([state.phase, state.step, state.choice]).toEqual(['running', at, 'stop']);
      expect(isWrongStep(state, story, at)).toBe(false);
      while (state.phase !== 'done') state = next(state, story);
      expect(state.wentWrong).toBe(true);
    }
  });

  it('shows the result of the right choice at the decision', () => {
    for (const story of demos) {
      let state = choose(playToDecision(story), 'stop', story);
      expect([state.phase, state.step]).toEqual(['answered', getChoiceIndex(story) - 1]);
      state = next(state, story);
      expect([state.phase, state.step]).toEqual(['running', getChoiceIndex(story)]);
    }
  });

  it('ends badly when a part was off', () => {
    const refill = getStory('refill');
    const state = togglePart(createInitialState('refill'), 'verifier');
    const ending = getEnding(state, refill, partTitles);
    expect(ending.bad).toBe(true);
    expect(ending.outcome).toBe('Nobody notices the second sentence.');
    expect(ending.lesson).toContain('Verifier');
  });

  it('asks again after a jump back, and never answers for the reader', () => {
    for (const story of demos) {
      let state = choose(playToDecision(story), 'allow', story);
      state = jumpToStep(state, 0, story);
      while (state.phase === 'running') state = next(state, story);
      expect([state.phase, state.choice]).toEqual(['asking', null]);
      expect(next(state, story)).toBe(state);
    }
  });

  it('respects choice gate when jumping directly ahead', () => {
    const refill = getStory('refill');
    const choiceIndex = getChoiceIndex(refill);
    const initial = createInitialState(refill.id);

    const jumped = jumpToStep(initial, refill.steps.length - 1, refill);
    expect(jumped.phase).toBe('asking');
    expect(jumped.step).toBe(choiceIndex - 1);

    const withChoice = choose(jumped, 'stop', refill);
    const afterJump = jumpToStep(withChoice, refill.steps.length - 1, refill);
    expect(afterJump.phase).toBe('running');
    expect(afterJump.step).toBe(refill.steps.length - 1);
  });

  it('plays all 5 stories cleanly from start to finish with valid blueprint parts', () => {
    expect(demos.map((d) => d.id)).toEqual(['refill', 'call', 'triage', 'handoff', 'cheaper']);

    for (const story of demos) {
      let state = createInitialState(story.id);
      const uniqueParts = getUniquePartIds(story);
      expect(uniqueParts.length).toBeGreaterThan(0);

      for (const partId of uniqueParts) {
        expect(partTitles[partId], `Missing blueprint title for ${partId} in ${story.id}`).toBeTruthy();
      }

      let sawAsking = false;
      let stepsRun = 0;
      while (state.phase !== 'done' && stepsRun < 40) {
        state = next(state, story);
        if (state.phase === 'asking') {
          sawAsking = true;
          state = choose(state, 'stop', story);
        }
        stepsRun += 1;
      }

      expect(sawAsking, `${story.id} should pause at choice.before`).toBe(true);
      expect(state.phase, `${story.id} should reach done`).toBe('done');
      expect(state.step).toBe(story.steps.length - 1);
    }
  });
});
