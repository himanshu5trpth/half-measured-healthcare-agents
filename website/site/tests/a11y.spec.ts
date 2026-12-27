import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = [
  { name: 'Play', path: '' },
  { name: 'Blueprint', path: 'blueprint/' },
  { name: 'Results', path: 'results/' },
  { name: 'Data', path: 'data/' },
  { name: 'About', path: 'about/' },
] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const route of ROUTES) {
    test(`a11y (${theme}) ${route.name} has zero serious or critical violations`, async ({
      page,
    }) => {
      await page.addInitScript((t) => {
        try {
          localStorage.setItem('hm_theme', t);
        } catch {}
      }, theme);

      await page.goto(route.path);
      await page.waitForLoadState('networkidle');
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);
      await page.waitForTimeout(300);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const bad = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );

      expect(
        bad.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.slice(0, 5).map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
        `Found serious/critical axe violations on ${route.name} (${theme})`
      ).toEqual([]);
    });
  }
}
