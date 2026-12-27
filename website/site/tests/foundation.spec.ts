import { expect, test } from '@playwright/test';

test('all five tabs load and link under /half-measured-healthcare-agents/', async ({ page }) => {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  for (const [label, pathPart] of [
    ['Blueprint', '/half-measured-healthcare-agents/blueprint/'],
    ['Results', '/half-measured-healthcare-agents/results/'],
    ['Data', '/half-measured-healthcare-agents/data/'],
    ['About', '/half-measured-healthcare-agents/about/'],
    ['Play', '/half-measured-healthcare-agents/'],
  ] as const) {
    await page.locator('nav.hm-nav').getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(pathPart.replace(/\//g, '\\/')));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('?mode=verbose persists across tabs, and the switch stands on the cards and not in the top bar', async ({ page }) => {
  await page.goto('?mode=verbose');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'verbose');
  await expect(page.locator('.hm-header [data-testid="mode-switch"]')).toHaveCount(0);

  await page.locator('nav.hm-nav').getByRole('link', { name: 'Blueprint' }).click();
  await expect(page).toHaveURL(/mode=verbose/);

  await page.locator('nav.hm-nav').getByRole('link', { name: 'Results' }).click();
  await expect(page).toHaveURL(/mode=verbose/);
  const place = page.locator('[data-place="findings"]');
  await expect(place.locator('[data-mode-option="verbose"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('A described route is not a tested route.').first()).toBeVisible();

  await place.locator('[data-mode-option="concise"]').click();
  await expect(page.locator('.hm-only-verbose').first()).toBeHidden();
});

test('Everyday terms is the default, and the help says what each mode shows', async ({ page }) => {
  await page.goto('results/');
  const place = page.locator('[data-place="findings"]');
  await expect(place.locator('[data-mode-option="concise"]')).toHaveAttribute('aria-pressed', 'true');
  await place.getByRole('button', { name: 'How Everyday terms and Research terms differ' }).click();
  await expect(place.getByTestId('mode-help')).toContainText('Includes intervals');
  await page.keyboard.press('Escape');
  await expect(place.getByTestId('mode-help')).toHaveCount(0);
});

test('dark or light follows the browser until the visitor chooses', async ({ page }) => {
  const html = page.locator('html');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('about/');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByTestId('theme-toggle').click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('?study=207 opens the study card and Escape closes it', async ({ page }) => {
  await page.goto('?study=207');
  const card = page.getByTestId('study-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('PAUSE-Agents');
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
});

test('command palette opens with Ctrl+K and searches local data', async ({ page }) => {
  await page.goto('');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+k');
  const palette = page.getByTestId('command-palette');
  await expect(palette).toBeVisible();
  await palette.getByRole('searchbox').fill('PAUSE-Agents');
  await expect(palette.getByRole('option').first()).toContainText('Amagai');
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
});

test('blueprint opens the demo stories and keeps the selected terminology', async ({ page }) => {
  await page.goto('blueprint/');
  await page.getByTestId('blueprint-tour').getByRole('link', { name: 'Play Demo Story' }).click();
  await expect(page.getByTestId('story-chip-triage')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.hm-story-chip')).toHaveCount(5);
  await expect(page.locator('img[src*="architecture.svg"]').first()).toBeVisible();
  await page.getByTestId('story-chip-refill').click();
  await expect(page.getByTestId('story-chip-refill')).toHaveAttribute('aria-pressed', 'true');
  const play = page.getByTestId('player-play-pause');
  await play.click();
  await expect(play).toContainText(/pause|your turn/i);
  const names = page.locator('[data-place="names"]').first();
  await names.getByRole('button', { name: 'Research terms', exact: true }).click();
  await expect(names.getByRole('button', { name: 'Research terms', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('results/');
  await expect(page.locator('[data-place="findings"] [data-mode-option="verbose"]').first()).toHaveAttribute('aria-pressed', 'true');
});
