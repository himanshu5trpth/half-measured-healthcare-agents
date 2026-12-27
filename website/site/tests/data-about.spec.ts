import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const aboutData = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/content-in/about.json'), 'utf8')
);

test('Data table filters to 45 acting agents', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('data/');
  await page.waitForLoadState('networkidle');

  const actingBtn = page.getByRole('button', { name: /acting agents/i }).first();
  await expect(actingBtn).toBeVisible();
  await actingBtn.click();

  await expect(page.locator('#table')).toContainText(/45 studies|45 of 147|Showing 45/i);
});

test('?study=207 opens the study card on Play, Blueprint, Results, and Data', async ({ page }) => {
  for (const route of ['', 'blueprint/', 'results/', 'data/']) {
    await page.goto(`${route}?study=207`);
    const card = page.getByTestId('study-card');
    await expect(card, `StudyCard missing on /${route}?study=207`).toBeVisible();
    await expect(card).toContainText('PAUSE-Agents');
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
  }
});

test('Compare 2+ studies opens side-by-side comparison', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('data/');
  await page.waitForLoadState('networkidle');

  const compareCheckboxes = page.getByRole('checkbox', { name: /compare/i });
  const cbCount = await compareCheckboxes.count();
  expect(cbCount).toBeGreaterThanOrEqual(2);

  await compareCheckboxes.nth(0).check();
  await compareCheckboxes.nth(1).check();

  const openCompare = page.getByRole('button', { name: /compare\s*\(?2\)?|open compare|view compare/i }).first();
  await expect(openCompare).toBeVisible();
  await openCompare.click();

  await expect(page.getByTestId('compare-modal')).toContainText(/side by side|comparison|compare/i);
});

test('Checklist 5 example buttons produce 6, 4, 3, 7, 7 reported counts', async ({ page }) => {
  await page.goto('data/#checklist');
  await page.waitForLoadState('networkidle');

  const checklist = page.locator('#checklist');
  await checklist.scrollIntoViewIfNeeded();

  const expected: Array<[RegExp, number]> = [
    [/30|Goh/i, 6],
    [/82|Xu/i, 4],
    [/149|Kumar/i, 3],
    [/151|Thaiprayoon/i, 7],
    [/207|Amagai/i, 7],
  ];

  for (const [pattern, reportedCount] of expected) {
    const btn = checklist.getByRole('button', { name: pattern }).first();
    await expect(btn).toBeVisible();
    await btn.click();

    const checkedReported = checklist.locator('input[type="radio"][value="Reported"]:checked');
    await expect(checkedReported).toHaveCount(reportedCount);
  }
});

test('Downloads return HTTP 200 with valid payloads including xlsx PK header', async ({
  request,
}) => {
  const csvRes = await request.get('download/healthcare_agents_147.csv');
  expect(csvRes.status()).toBe(200);
  const csvText = await csvRes.text();
  expect(csvText.split(/\r?\n/).filter(Boolean).length).toBeGreaterThanOrEqual(148);

  const xlsxRes = await request.get('download/healthcare_agents_147.xlsx');
  expect(xlsxRes.status()).toBe(200);
  const xlsxBuf = await xlsxRes.body();
  expect(xlsxBuf[0]).toBe(0x50); // 'P'
  expect(xlsxBuf[1]).toBe(0x4b); // 'K'

  const studiesRes = await request.get('download/studies.json');
  expect(studiesRes.status()).toBe(200);
  const studiesJson = await studiesRes.json();
  expect(studiesJson).toHaveLength(147);

  const fieldsRes = await request.get('download/codebook_fields.json');
  expect(fieldsRes.status()).toBe(200);
  const fieldsJson = await fieldsRes.json();
  expect(fieldsJson).toHaveLength(81);
});

test('Manuscript, not yet peer reviewed does not appear anywhere on any of the 5 pages', async ({
  page,
}) => {
  for (const route of ['', 'blueprint/', 'results/', 'data/', 'about/'] as const) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');

    await expect(
      page.locator('body'),
      `"Manuscript, not yet peer reviewed" visible on /${route}`
    ).not.toContainText(/manuscript,\s*not yet peer reviewed/i);

    const html = await page.content();
    expect(
      html,
      `"Manuscript, not yet peer reviewed" present in HTML/meta/JSON-LD on /${route}`
    ).not.toMatch(/manuscript,\s*not yet peer reviewed/i);
  }
});

test('About page works without JavaScript, thanks PATENT Lab, and omits AI statement, citation, and funding/contributions', async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('about/');

  await expect(page.getByText(aboutData.title).first()).toBeVisible();
  await expect(page.getByText(aboutData.abstract)).toBeVisible();

  // PATENT Lab acknowledgment present
  const thanksSection = page.getByTestId('about-thanks');
  await expect(thanksSection).toBeVisible();
  await expect(thanksSection).toContainText(
    'Predictive Analytics and Technology Integration Laboratory (PATENT Laboratory)'
  );
  await expect(thanksSection).toContainText('Department of Computer Science,');
  await expect(thanksSection).toContainText('The University of Alabama');

  // Removed sections (Method, AI tools, Citation, Funding/contributions, manuscript status) are absent
  await expect(page.getByRole('heading', { name: /^method$/i })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('We searched eight sources between 1 and 21 September 2026');
  await expect(page.locator('[data-testid="about-status"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="about-use-of-ai"]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Statement on AI tools');
  // Only the corresponding author has an address on the site
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.locator('body')).toContainText(aboutData.correspondingAuthor);
  await expect(page.locator('body')).not.toContainText(aboutData.useOfAI.slice(0, 60));

  await expect(page.getByRole('heading', { name: /^citation$/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /copy bibtex|copy citation/i })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('@unpublished{tripathi2026half');

  await expect(page.locator('body')).not.toContainText('Funding, interests, and contributions');
  await expect(page.locator('body')).not.toContainText('Author contributions');
  await expect(page.locator('body')).not.toContainText(aboutData.funding);
  await expect(page.locator('body')).not.toContainText(aboutData.contributions.slice(0, 60));
  await expect(page.locator('body')).not.toContainText(/manuscript,\s*not yet peer reviewed/i);

  await ctx.close();
});

test('About page Abstract paragraph uses full wide card space at 1280px viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('about/');
  await page.waitForLoadState('networkidle');

  const abstractSection = page.locator('section[aria-labelledby="about-abstract"]');
  const abstractP = abstractSection.locator('p').first();
  await expect(abstractP).toBeVisible();

  const cardBox = await abstractSection.boundingBox();
  const pBox = await abstractP.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(pBox).not.toBeNull();

  expect(
    pBox!.width,
    `Abstract paragraph width (${pBox!.width}px) wrapped too narrowly inside card (${cardBox!.width}px)`
  ).toBeGreaterThanOrEqual(800);
  expect(pBox!.width).toBeGreaterThanOrEqual(cardBox!.width * 0.85);
});
