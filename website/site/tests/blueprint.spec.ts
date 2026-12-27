import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const blueprintData = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/content-in/blueprint.json'), 'utf8')
);

test('public/architecture.svg is byte-identical to ../assets/architecture.svg', () => {
  const pubSvg = readFileSync(resolve(process.cwd(), 'public/architecture.svg'));
  const assetSvg = readFileSync(resolve(process.cwd(), '../assets/architecture.svg'));
  expect(Buffer.compare(pubSvg, assetSvg)).toBe(0);
});

test('all 35 clickable blueprint parts open the detail panel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('blueprint/');
  await page.waitForLoadState('networkidle');

  const diagram = page.locator('img[src*="architecture.svg"]').first();
  await expect(diagram).toBeVisible();

  // Check container inside the diagram frame has all 35 hit-box buttons with aria-label matching part.title
  for (const part of blueprintData.parts) {
    const btn = page
      .locator(`button[aria-label="${part.title}"]`)
      .first();
    await expect(btn).toBeAttached();
    await btn.click({ force: false });
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    // Verify panel shows the part title and its first how bullet
    await expect(page.locator('main')).toContainText(part.title);
    await expect(page.locator('main')).toContainText(part.how[0]);
  }
});

test('guided tour visits all 35 parts in order and exits cleanly', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('blueprint/');
  await page.waitForLoadState('networkidle');

  await page.getByTestId('blueprint-tour').getByRole('button', { name: /start tour/i }).click();
  await expect(page.getByTestId('tour-progress')).toHaveText(/1 of 35/i);

  const nextBtn = page.getByTestId('blueprint-tour').getByRole('button', { name: /^next$/i });
  for (let i = 1; i < 35; i++) {
    await nextBtn.click();
    await expect(page.getByTestId('tour-progress')).toHaveText(new RegExp(`^${i + 1} of 35$`, 'i'));
  }

  const leaveBtn = page.getByTestId('blueprint-tour').getByRole('button', { name: /leave tour|exit tour|close tour/i });
  await leaveBtn.click();
  await expect(page.getByTestId('tour-progress')).toBeHidden();
});

test('Fit it to my system calculates matching parts and shows caveat', async ({ page }) => {
  await page.goto('blueprint/');
  await page.waitForLoadState('networkidle');

  await expect(page.getByText('Fit it to my system')).toBeVisible();
  await page.getByRole('button', { name: 'Writes orders', exact: true }).click();
  await expect(page.getByText(/35/).first()).toBeVisible();
  await expect(
    page.getByText('This is a suggestion that follows from our design. We did not test it.')
  ).toBeVisible();

  await page.getByRole('button', { name: 'Only reads', exact: true }).click();
  await page.getByRole('button', { name: 'No', exact: true }).first().click();
  await page.getByRole('button', { name: 'Staff', exact: true }).click();
  await expect(page.getByText(/9 parts|9 of 35|\b9\b/i).first()).toBeVisible();
});
