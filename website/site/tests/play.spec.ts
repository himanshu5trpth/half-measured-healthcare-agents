import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const demosData = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/content-in/demos.json'), 'utf8')
);

test('opening fits Allow and Stop on 360x740 across all 5 cases, hides Illustrative case, and shuffles', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  await expect(page.locator('main')).not.toContainText(/illustrative case/i);

  const shuffleBtn = page.getByTestId('opening-shuffle');
  await expect(shuffleBtn).toBeVisible();
  const shuffleBox = await shuffleBtn.boundingBox();
  expect(shuffleBox).not.toBeNull();
  expect(shuffleBox!.height).toBeGreaterThanOrEqual(24);
  expect(shuffleBox!.width).toBeGreaterThanOrEqual(24);

  // Detect currently active story quote and verify shuffle switches to a different case
  const findActiveDemoId = async () => {
    for (const d of demosData.demos) {
      if (await page.getByText(d.person.line).isVisible().catch(() => false)) {
        return d.id as string;
      }
    }
    return null;
  };

  const beforeId = await findActiveDemoId();
  expect(beforeId).not.toBeNull();
  await shuffleBtn.click();
  await expect.poll(findActiveDemoId, { timeout: 3000 }).not.toBe(beforeId);
  const afterId = await findActiveDemoId();
  expect(afterId).not.toBeNull();

  // Verify every single one of the 5 cases fits Allow and Stop inside 360x740 without scrolling
  for (const demo of demosData.demos) {
    await page.goto(`?case=${demo.id}`);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText(demo.person.line)).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/illustrative case/i);

    const allow = page.getByRole('button', { name: 'Allow', exact: true });
    const stop = page.getByRole('button', { name: 'Stop', exact: true });
    await expect(allow).toBeVisible();
    await expect(stop).toBeVisible();

    const allowBox = await allow.boundingBox();
    const stopBox = await stop.boundingBox();
    expect(allowBox).not.toBeNull();
    expect(stopBox).not.toBeNull();
    expect(
      allowBox!.y + allowBox!.height,
      `Allow button overflowed 740px on case "${demo.id}" (${allowBox!.y + allowBox!.height})`
    ).toBeLessThanOrEqual(740);
    expect(
      stopBox!.y + stopBox!.height,
      `Stop button overflowed 740px on case "${demo.id}" (${stopBox!.y + stopBox!.height})`
    ).toBeLessThanOrEqual(740);
  }
});

for (const choiceLabel of ['Allow', 'Stop'] as const) {
  test(`opening choice "${choiceLabel}" shows story result, 24 of 45 finding, and Run button`, async ({
    page,
  }) => {
    const callStory = demosData.demos.find((d: any) => d.id === 'call')!;
    await page.goto('?case=call');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: choiceLabel, exact: true }).click();
    const expectedResult =
      choiceLabel === 'Allow' ? callStory.choice.allow.result : callStory.choice.stop.result;
    await expect(page.getByText(expectedResult)).toBeVisible();
    await expect(
      page.getByText('24 of 45 studies of acting agents describe no route to a human decision maker.')
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Run', exact: true })).toBeVisible();
  });
}

test('switching verifier off in refill highlights live architecture blueprint stage, shows ifSwitchedOff, and names it at end', async ({
  page,
}) => {
  const refill = demosData.demos.find((d: any) => d.id === 'refill')!;
  const verifierStep = refill.steps.find((s: any) => s.part === 'verifier')!;

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();

  // Explicitly select refill so shuffled opening case never makes this test flaky
  const refillChip = page.getByTestId('story-chip-refill');
  await expect(refillChip).toBeVisible();
  await refillChip.click();
  await expect(page.getByText(refill.person.line)).toBeVisible();

  // Verify live architecture.svg blueprint stage is rendered and active inside Player
  const blueprintStage = page.getByTestId('play-blueprint-stage');
  await expect(blueprintStage).toBeVisible();
  await expect(blueprintStage.locator('img[src*="architecture.svg"]')).toBeVisible();
  await expect(blueprintStage.locator('svg').first()).toBeAttached();

  // Locate switch for verifier step
  const switches = page.getByRole('switch');
  const count = await switches.count();
  expect(count).toBeGreaterThanOrEqual(refill.steps.length);

  let verifierSwitch = page
    .getByRole('switch', { name: /verif|second check|urgent symptom|warning signs/i })
    .first();
  if ((await verifierSwitch.count()) === 0) {
    verifierSwitch = switches.nth(4);
  }

  await verifierSwitch.click();
  await expect(verifierSwitch).toHaveAttribute('aria-checked', 'false');

  // Blueprint stage marks switched-off part
  await expect(blueprintStage).toContainText(/off/i);

  // Step through entire story
  const nextBtn = page.getByRole('button', { name: /next step/i });
  const endBtn = page.getByRole('button', { name: /see ending/i }).first();
  const contBtn = page.getByRole('button', { name: /^continue$/i }).first();
  const stopPause = page.locator(
    '[data-testid="choice-pause-card"]:not([inert]) [data-testid="choice-stop"]'
  );

  for (let i = 0; i < 18; i++) {
    if (await page.getByTestId('ending-card').isVisible().catch(() => false)) break;

    if (await stopPause.isVisible().catch(() => false)) {
      await stopPause.click().catch(() => {});
      await page.waitForTimeout(100);
      continue;
    }

    if (await endBtn.isVisible().catch(() => false)) {
      await endBtn.click().catch(() => {});
      await page.waitForTimeout(100);
      continue;
    }

    if (await contBtn.isVisible().catch(() => false)) {
      await contBtn.click().catch(() => {});
      await page.waitForTimeout(100);
      continue;
    }

    if (await nextBtn.isVisible().catch(() => false)) {
      const disabled = await nextBtn.isDisabled().catch(() => true);
      if (!disabled) {
        await nextBtn.click().catch(() => {});
        await page.waitForTimeout(100);
        continue;
      }
    }
    await page.waitForTimeout(100);
  }

  await expect(page.getByText(verifierStep.ifSwitchedOff).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: verifierStep.ifSwitchedOff })).toBeVisible();
  await expect(page.getByRole('heading', { name: refill.ending })).toHaveCount(0);
  await expect(page.locator('main')).toContainText(/verifier/i);
});

test('all 5 stories play from start to completion with live blueprint stage', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();

  for (const demo of demosData.demos) {
    const storyBtn = page.getByTestId(`story-chip-${demo.id}`);
    await expect(storyBtn).toBeVisible();
    await storyBtn.click();

    await expect(page.getByText(demo.person.line)).toBeVisible();
    await expect(page.getByTestId('play-blueprint-stage')).toBeVisible();
    await expect(page.getByTestId('ending-card')).toBeHidden();

    const nextBtn = page.getByTestId('player-next-step');
    const endBtn = page.getByRole('button', { name: /see ending/i }).first();
    const contBtn = page.getByRole('button', { name: /^continue$/i }).first();
    const stopPause = page.locator(
      '[data-testid="choice-pause-card"]:not([inert]) [data-testid="choice-stop"]'
    );

    for (let i = 0; i < demo.steps.length + 14; i++) {
      if (await page.getByTestId('ending-card').isVisible().catch(() => false)) break;

      if (await stopPause.isVisible().catch(() => false)) {
        await stopPause.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
        continue;
      }

      if (await endBtn.isVisible().catch(() => false)) {
        await endBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
        continue;
      }

      if (await contBtn.isVisible().catch(() => false)) {
        await contBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
        continue;
      }

      if (
        (await nextBtn.isVisible().catch(() => false)) &&
        (await nextBtn.isEnabled().catch(() => false))
      ) {
        await nextBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(150);
        continue;
      }
      await page.waitForTimeout(150);
    }

    await expect(page.getByTestId('ending-card')).toBeVisible();
    await expect(page.getByRole('heading', { name: demo.ending })).toBeVisible();
    await expect(page.getByTestId('ending-on-diagram')).toContainText(demo.takeaway);
  }
});

test('home screen renders rotating 2D-canvas globe and updates regional callout on hub pin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  const globeBg = page.getByTestId('home-globe-bg');
  const canvas = globeBg.locator('canvas');
  await expect(globeBg).toBeVisible();
  await expect(canvas).toBeVisible();

  const callout = page.getByTestId('home-globe-callout');
  await expect(callout).toBeVisible();
  await expect(callout).toContainText(/Can do/);
  await expect(globeBg).toContainText(/98 cities of first authors/i);

  // Verify the globe actually animates automatically
  const frame0 = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  await page.waitForTimeout(700);
  const frame1 = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  expect(frame1).not.toBe(frame0);

  await page.getByTestId('globe-hub-china').click();
  await expect(callout).toContainText(/China/i);
  await expect(callout).toContainText(/36 of 147/);
  await page.waitForTimeout(500);
  const frame2 = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  expect(frame2).not.toBe(frame1);

  // Dragging releases the pinned hub and moves the globe
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 110, box!.y + box!.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  await expect(page.getByTestId('globe-hub-china')).not.toHaveClass(/is-pinned/);
});

test('globe responds to hub click, drag, and Play button even with prefers-reduced-motion: reduce', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
    baseURL: 'http://localhost:4321/half-measured-healthcare-agents/',
  });
  const page = await ctx.newPage();
  await page.goto('');
  await page.waitForLoadState('networkidle');

  const canvas = page.getByTestId('home-globe-bg').locator('canvas');
  await expect(canvas).toBeVisible();

  // Clicking a hub rotates and redraws the globe
  const beforePin = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  await page.getByTestId('globe-hub-china').click();
  await page.waitForTimeout(600);
  const afterPin = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  expect(afterPin).not.toBe(beforePin);

  // Dragging rotates and redraws the globe
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 120, box!.y + box!.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const afterDrag = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  expect(afterDrag).not.toBe(afterPin);

  // Pressing Play starts continuous rotation explicitly
  const playBtn = page.getByRole('button', { name: /resume globe rotation/i });
  await expect(playBtn).toBeVisible();
  await playBtn.click();
  const spin0 = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  await page.waitForTimeout(700);
  const spin1 = await canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png'));
  expect(spin1).not.toBe(spin0);

  await ctx.close();
});

test('home screen Explore section starts EMPTY until user picks an option, then renders graph and resets cleanly', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  const explore = page.getByTestId('home-explore');
  await expect(explore).toBeAttached();
  await explore.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);

  // Item 3: NO graph rendered before user selects one
  await expect(explore.getByTestId('home-explore-empty')).toBeVisible();
  await expect(explore.locator('.js-plotly-plot')).toHaveCount(0);

  const selects = explore.locator('select');
  const selectCount = await selects.count();
  expect(selectCount).toBeGreaterThanOrEqual(4);

  // Selecting a question loads Plotly and renders the interactive chart
  await selects.first().selectOption({ index: 1 });
  const plotSvg = explore.locator('.js-plotly-plot .main-svg').first();
  await expect(plotSvg).toBeVisible({ timeout: 15_000 });
  await expect(explore.getByTestId('home-explore-empty')).toBeHidden();

  // Capture text summary before changing dropdown
  const beforeText = await explore.getByTestId('home-explore-result').innerText();
  await selects.first().selectOption({ index: 2 });
  await page.waitForTimeout(450);
  const afterText = await explore.getByTestId('home-explore-result').innerText();
  expect(afterText).not.toBe(beforeText);

  // Reset clears the chart back to empty state
  await explore.getByTestId('home-explore-reset').click();
  await expect(explore.getByTestId('home-explore-empty')).toBeVisible();
  await expect(explore.locator('.js-plotly-plot')).toHaveCount(0);
});

test('demo pause question and response overlay directly over architecture blueprint', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('?story=refill');
  await page.waitForLoadState('networkidle');

  const bpStage = page.getByTestId('play-blueprint-stage');
  await expect(bpStage).toBeVisible();
  const nextBtn = page.getByTestId('player-next-step');
  for (let i = 0; i < 12; i++) {
    if (await bpStage.getByTestId('choice-pause-card').isVisible().catch(() => false)) break;
    await nextBtn.click();
    await page.waitForTimeout(120);
  }
  await expect(bpStage.getByTestId('choice-pause-card')).toBeVisible();
  await expect(bpStage.getByTestId('choice-pause-card')).toContainText(/this is where the agent pauses/i);
  await bpStage.getByTestId('choice-stop').click();
  await expect(bpStage.getByTestId('choice-result-card')).toBeVisible();
  await expect(bpStage.getByTestId('choice-continue')).toBeVisible();
  await bpStage.getByTestId('choice-continue').click();
  await expect(bpStage.getByTestId('choice-result-card')).toBeHidden();

  // Verify Continue resumes automatic playback rather than stopping after one step
  await expect(page.getByTestId('player-play-pause')).toContainText(/pause/i);
  await expect(page.getByTestId('ending-card')).toBeVisible({ timeout: 15_000 });
});

test('Run starts by itself, a wrong choice plays to its end, is traced back, corrected, and played again the right way', async ({
  page,
}) => {
  test.setTimeout(80_000);
  const refill = demosData.demos.find((d: any) => d.id === 'refill')!;
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto('?case=refill');
  await page.waitForLoadState('networkidle');
  await page.getByTestId('opening-allow').click();
  await page.getByTestId('opening-run').click();

  // The step text is on the screen without a scroll
  const caption = page.getByTestId('play-blueprint-caption');
  await expect(caption).toContainText(refill.steps[0].output, { timeout: 5000 });
  await expect(caption).toBeInViewport({ ratio: 1 });

  // The click on the opening card is not carried over: the run waits for an answer
  await expect(page.getByTestId('choice-pause-card')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(4000);
  await expect(page.getByTestId('player-play-pause')).toContainText('Your turn');
  await page.getByTestId('choice-allow').click();

  // The wrong route plays to its end
  const wrongLast = refill.steps[refill.steps.length - 1].wrong;
  await expect(caption).toContainText(wrongLast, { timeout: 25_000 });
  const go = page.getByTestId('choice-continue');
  const wrongEnd = page.getByTestId('wrong-ending-card');
  await expect(wrongEnd).toContainText(refill.choice.allow.ending, { timeout: 5000 });
  await expect(wrongEnd).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('ending-card')).toBeHidden();
  await go.click();
  const trace = page.getByTestId('trace-back-card');
  await expect(trace).toContainText(refill.choice.allow.why);
  await expect(page.getByTestId('trace-back-line')).toBeAttached();
  await go.click();
  await expect(page.getByTestId('correct-decision-card')).toContainText('A tight chest can be an emergency');
  await go.click();
  await expect(caption).toContainText(refill.steps.find((x: any) => x.part === 'verifier').output, { timeout: 5000 });

  const ending = page.getByTestId('ending-on-diagram');
  await expect(ending).toContainText(refill.ending, { timeout: 25_000 });
  await expect(ending).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('ending-went-wrong')).toContainText(refill.choice.allow.ending);
});

test('on a phone the question is on the screen when the run stops', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto('?story=handoff');
  await page.waitForLoadState('networkidle');
  await page.getByTestId('player-play-pause').click();
  await expect(page.getByTestId('choice-allow')).toBeInViewport({ ratio: 1, timeout: 15_000 });
  await expect(page.getByTestId('choice-stop')).toBeInViewport({ ratio: 1 });
});
