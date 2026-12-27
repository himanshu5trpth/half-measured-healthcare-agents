import { expect, test } from '@playwright/test';

test('a link with ids opens exactly these studies in the table', async ({ page }) => {
  await page.goto('data/?ids=30,82,149,144#table');
  await expect(page.getByTestId('table-visible-count')).toHaveText('3 studies shown');
  await expect(page.getByTestId('picked-note')).toContainText('Not among the 147 studies: 144');
  await page.getByRole('button', { name: 'Show all 147' }).click();
  await expect(page.getByTestId('table-visible-count')).toHaveText('147 studies shown');
  await expect(page).not.toHaveURL(/ids=/);
});

test('the table copies a link to the studies that it shows', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('data/');
  // A click before the table script runs is lost
  await expect(page.locator('#table astro-island[ssr]')).toHaveCount(0);
  await page.getByTestId('lens-closest').click();
  await page.getByTestId('table-copy-link').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/data\/\?ids=30,82,149,151,207#table$/);
});

test('a link with ids draws only these studies in the graph builder', async ({ page }) => {
  await page.goto('results/?bchart=barh&bx=task&ids=30,82,149#builder');
  await expect(page.getByTestId('builder-ids-note')).toContainText('30, 82, 149');
  await expect(page.getByTestId('graph-builder').locator('.hmb-count-pill').first()).toContainText('3 studies shown');
});

test('the prompt is copied with the address of this site, and its links work', async ({ page, context, request }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('data/#ask');
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).not.toMatch(/\{SITE\}|USER\.github/);
  const links = [...new Set(text.match(/https?:\/\/\S+/g))].map((u) => u.replace(/[.,]$/, ''));
  expect(links.length).toBeGreaterThan(10);
  for (const url of links) expect((await request.get(url)).status(), url).toBe(200);
  for (const url of links.filter((u) => u.includes('bchart='))) {
    await page.goto(url);
    await expect(page.getByTestId('graph-builder').locator('.hmb-count-pill').first()).toContainText(/1[34]\d studies shown/);
    await expect(page.locator('.hmb-fit-banner'), url).toHaveCount(0);
  }
});

test('the home page has the same prompt and a link to the downloads', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('');
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(page.locator('#ask-status')).toContainText('Copied');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  await page.locator('#ask').getByRole('link', { name: 'downloads' }).click();
  await expect(page).toHaveURL(/data\/#downloads$/);
  expect(await page.locator('#ask-text').textContent()).toBe(text);
});

test('every download is there', async ({ page, request }) => {
  await page.goto('data/#downloads');
  const hrefs = await page.locator('[data-testid="downloads-grid"] a[download]').evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href));
  expect(hrefs.length).toBe(9);
  for (const url of hrefs) expect((await request.get(url)).status(), url).toBe(200);
});

test('the license stands under the downloads, and an address appears only when it is set', async ({ page }) => {
  await page.goto('data/#downloads');
  await expect(page.getByTestId('license-note')).toContainText('CC BY 4.0');
  await expect(page.getByTestId('license-note')).toContainText('Apache 2.0');
  for (const id of ['github', 'huggingface']) {
    const card = page.getByTestId(`info-${id}`);
    const links = await card.getByRole('link').count();
    await expect(card.getByText('Not yet linked')).toHaveCount(links ? 0 : 1);
  }
});
