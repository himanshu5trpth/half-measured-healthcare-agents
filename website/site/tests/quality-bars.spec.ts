import { expect, type Locator, test } from '@playwright/test';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROUTES = [
  { name: 'play', path: '' },
  { name: 'blueprint', path: 'blueprint/' },
  { name: 'results', path: 'results/' },
  { name: 'data', path: 'data/' },
  { name: 'about', path: 'about/' },
] as const;

const WIDTHS = [360, 768, 1280, 1920] as const;
const PROGRESS_DIR = resolve(process.cwd(), '../progress');
const BRAIN_DIR = process.env.HM_BRAIN_DIR ?? '';

function saveShot(fileName: string, outPath: string) {
  if (BRAIN_DIR) {
    mkdirSync(BRAIN_DIR, { recursive: true });
    copyFileSync(outPath, join(BRAIN_DIR, fileName));
  }
}

async function scrollBelowStickyHeader(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const targetY = rect.top + window.scrollY - 175;
    window.scrollTo({ top: Math.max(0, targetY), behavior: 'instant' as ScrollBehavior });
  });
}

test('zero horizontal overflow at 360, 768, 1280, and 1920 on all 5 routes', async ({ page }) => {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ROUTES) {
      await page.goto(route.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(200);

      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        dims.scrollWidth,
        `Horizontal overflow on /${route.path} at ${width}px (${dims.scrollWidth} > ${dims.clientWidth})`
      ).toBeLessThanOrEqual(dims.clientWidth + 1);
    }
  }
});

test('Play initial gzipped JS is below 200 KB before scrolling to lazy Explore', async ({
  page,
}) => {
  let totalGzipBytes = 0;
  const details: Array<{ url: string; gzipBytes: number }> = [];

  page.on('response', async (res) => {
    const ct = res.headers()['content-type'] ?? '';
    const url = res.url();
    if (res.status() === 200 && (/javascript/i.test(ct) || url.endsWith('.js'))) {
      try {
        const body = await res.body();
        const gz = gzipSync(body).length;
        totalGzipBytes += gz;
        details.push({ url: url.split('/').pop() ?? url, gzipBytes: gz });
      } catch {}
    }
  });

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('');
  await page.waitForLoadState('networkidle');

  const kb = totalGzipBytes / 1024;
  console.log('Play initial gzipped JS:', kb.toFixed(1), 'KB', details);
  expect(kb, `Play initial gzipped JS (${kb.toFixed(1)} KB) exceeded 200 KB`).toBeLessThan(200);
  expect(
    details.some((d) => /plotly/i.test(d.url)),
    'Plotly bundle must not download on initial Play load before scrolling'
  ).toBe(false);
});

test('zero forbidden words or manuscript status in built dist HTML, llms.txt, and valid 1200x630 og-preview.png', () => {
  const distDir = resolve(process.cwd(), 'dist');
  const htmlFiles: string[] = [];

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        if (entry === '_astro' || entry === 'download' || entry === 'figures') continue;
        walk(full);
      } else if (entry.endsWith('.html')) {
        htmlFiles.push(full);
      }
    }
  };
  walk(distDir);

  const forbidden = [
    { re: /\bmade-up\b/i, label: 'made-up' },
    { re: /\bsynthetic\b/i, label: 'synthetic' },
    { re: /\bnovel\b/i, label: 'novel' },
    { re: /\bstate of the art\b/i, label: 'state of the art' },
    { re: /\bstate-of-the-art\b/i, label: 'state-of-the-art' },
    { re: /\bcomprehensive\b/i, label: 'comprehensive' },
    { re: /\brobust\b/i, label: 'robust' },
    {
      re: /\b(?:is|are|was|were|be|as|presents|introduces|offers|provides)\s+the first\b|\bthe first\s+(?:study|survey|review|paper|work|framework|system|blueprint|tool|site|website|to)\b/i,
      label: 'novelty claim (the first)',
    },
    {
      re: /manuscript,\s*not yet peer reviewed/i,
      label: 'Manuscript, not yet peer reviewed',
    },
  ];

  const hits: string[] = [];
  for (const file of htmlFiles) {
    const rawHtml = readFileSync(file, 'utf8');
    if (/manuscript,\s*not yet peer reviewed/i.test(rawHtml)) {
      hits.push(`${file} (raw HTML/meta/JSON-LD): "Manuscript, not yet peer reviewed"`);
    }
    const textOnly = rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    for (const { re, label } of forbidden) {
      if (re.test(textOnly)) {
        hits.push(`${file}: "${label}"`);
      }
    }
  }

  const llmsPath = join(distDir, 'llms.txt');
  if (existsSync(llmsPath)) {
    const llmsText = readFileSync(llmsPath, 'utf8');
    if (/manuscript,\s*not yet peer reviewed/i.test(llmsText)) {
      hits.push(`${llmsPath}: "Manuscript, not yet peer reviewed"`);
    }
  }

  expect(hits).toEqual([]);

  for (const rel of ['public/og-preview.png', 'dist/og-preview.png']) {
    const pngBuf = readFileSync(resolve(process.cwd(), rel));
    expect(pngBuf.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    const width = pngBuf.readUInt32BE(16);
    const height = pngBuf.readUInt32BE(20);
    expect([width, height], `Invalid dimensions for ${rel}`).toEqual([1200, 630]);
  }
});

test('capture 360 and 1280 screenshots for all 5 tabs plus updated feature verification views', async ({
  page,
}) => {
  test.setTimeout(90_000);
  mkdirSync(PROGRESS_DIR, { recursive: true });
  if (BRAIN_DIR) mkdirSync(BRAIN_DIR, { recursive: true });

  for (const route of ROUTES) {
    for (const width of [360, 1280] as const) {
      const height = width === 360 ? 740 : 800;
      await page.setViewportSize({ width, height });
      await page.goto(route.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(350);

      const fileName = `${route.name}-${width}.png`;
      const outPath = join(PROGRESS_DIR, fileName);
      await page.screenshot({ path: outPath, fullPage: false });
      saveShot(fileName, outPath);
    }
  }

  // 1. Play Blueprint walkthrough screenshot (1280x900)
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('?case=refill');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await page.getByTestId('story-chip-refill').click();
  const nextBtn = page.getByTestId('player-next-step');
  if (await nextBtn.isVisible().catch(() => false)) {
    await nextBtn.click();
    await page.waitForTimeout(250);
    await nextBtn.click();
    await page.waitForTimeout(250);
  }
  const playBpPath = join(PROGRESS_DIR, 'play-blueprint-1280.png');
  await page.screenshot({ path: playBpPath, fullPage: false });
  saveShot('play-blueprint-1280.png', playBpPath);

  // 2. Play Home Explore screenshot (1280x900)
  const explore = page.getByTestId('home-explore');
  await scrollBelowStickyHeader(explore);
  await expect(explore.getByTestId('home-explore-empty')).toBeVisible();
  await explore.getByTestId('home-explore-question').selectOption({ index: 1 });
  await expect(explore.locator('.js-plotly-plot .main-svg').first()).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForTimeout(450);
  const playExpPath = join(PROGRESS_DIR, 'play-explore-1280.png');
  await explore.screenshot({ path: playExpPath });
  saveShot('play-explore-1280.png', playExpPath);

  // 3. Results Heatmap hover + World Map hover + Builder greyed-out note screenshots
  await page.goto('results/');
  await page.waitForLoadState('networkidle');

  const fig10 = page.locator('#fig-10_autonomy').first();
  await fig10.scrollIntoViewIfNeeded();
  const heatPlot = fig10.locator('.js-plotly-plot').first();
  await expect(heatPlot).toBeVisible({ timeout: 15_000 });
  await scrollBelowStickyHeader(heatPlot);
  const heatDrag = heatPlot.locator('rect.nsewdrag').first();
  await expect(heatDrag).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(400);
  const hBox = await heatDrag.boundingBox();
  if (hBox) {
    await page.mouse.move(hBox.x + hBox.width * 0.35, hBox.y + hBox.height * 0.65, { steps: 4 });
    await page.waitForTimeout(250);
  }
  const heatShotPath = join(PROGRESS_DIR, 'results-heatmap-hover.png');
  await page.screenshot({ path: heatShotPath, fullPage: false });
  saveShot('results-heatmap-hover.png', heatShotPath);

  const fig6 = page.locator('#fig-06_landscape').first();
  await fig6.scrollIntoViewIfNeeded();
  const mapPlot = fig6.locator('.js-plotly-plot').first();
  await expect(mapPlot.locator('.choroplethlocation').first()).toBeAttached({ timeout: 15_000 });
  await scrollBelowStickyHeader(mapPlot);
  await page.waitForTimeout(600);
  const chinaPt = await mapPlot.evaluate((root) => {
    const rootRect = root.getBoundingClientRect();
    const paths = Array.from(root.querySelectorAll<SVGPathElement>('.choroplethlocation'));
    const best = paths
      .map((p) => {
        const r = p.getBoundingClientRect();
        return {
          x: r.left + r.width * 0.5,
          y: r.top + r.height * 0.5,
          w: r.width,
          area: r.width * r.height,
        };
      })
      .filter((t) => t.w > 12 && t.w < rootRect.width * 0.45)
      .sort((a, b) => b.area - a.area)[0];
    return best ?? null;
  });
  if (chinaPt) {
    await page.mouse.move(chinaPt.x, chinaPt.y, { steps: 5 });
    await page.waitForTimeout(250);
  }
  const mapShotPath = join(PROGRESS_DIR, 'results-map-hover.png');
  await page.screenshot({ path: mapShotPath, fullPage: false });
  saveShot('results-map-hover.png', mapShotPath);

  const builder = page.getByTestId('graph-builder');
  await builder.scrollIntoViewIfNeeded();
  const galleryPanel = builder.locator('.hmb-gallery-panel');
  await scrollBelowStickyHeader(galleryPanel);
  await page.waitForTimeout(350);
  const builderShotPath = join(PROGRESS_DIR, 'results-builder-note.png');
  await page.screenshot({ path: builderShotPath, fullPage: false });
  saveShot('results-builder-note.png', builderShotPath);

  // 4. About full-page screenshot showing wide Abstract + PATENT Lab Acknowledgments
  await page.goto('about/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const aboutFullPath = join(PROGRESS_DIR, 'about-full-1280.png');
  await page.screenshot({ path: aboutFullPath, fullPage: true });
  saveShot('about-full-1280.png', aboutFullPath);
});
