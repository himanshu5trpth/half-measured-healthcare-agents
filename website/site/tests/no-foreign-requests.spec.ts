import { expect, test } from '@playwright/test';

const ROUTES = ['', 'blueprint/', 'results/', 'data/', 'about/'] as const;

for (const path of ROUTES) {
  test(`no foreign request on /${path}`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const foreign: string[] = [];

    page.on('request', (req) => {
      const url = req.url();
      if (
        !url.startsWith(origin) &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
      ) {
        foreign.push(url);
      }
    });

    await page.goto(path);
    await page.waitForLoadState('networkidle');

    // Scroll through the entire page to trigger lazy islands and figures (incl. world map)
    await page.evaluate(async () => {
      const step = Math.max(400, window.innerHeight);
      for (let y = 0; y < document.body.scrollHeight + step; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
    });

    await page.waitForTimeout(2500);
    expect(foreign).toEqual([]);
  });
}
