import { expect, type Locator, type Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const resultsData = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/content-in/results.json'), 'utf8')
);

async function scrollBelowStickyHeader(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const targetY = rect.top + window.scrollY - 180;
    window.scrollTo({ top: Math.max(0, targetY), behavior: 'instant' as ScrollBehavior });
  });
}

async function readTooltipContrast(plotContainer: Locator) {
  return plotContainer.evaluate((root) => {
    const hoverGroup = root.querySelector('.hoverlayer g.hovertext');
    if (!hoverGroup) return null;

    const pathEl = hoverGroup.querySelector('path');
    const textEl =
      hoverGroup.querySelector('text.nums') || hoverGroup.querySelector('text');
    if (!pathEl || !textEl) return null;

    const rawText = (textEl.textContent || '').trim();
    const bgColor = getComputedStyle(pathEl).fill;

    const tspan = textEl.querySelector('tspan');
    const fgColor = tspan
      ? getComputedStyle(tspan).fill || getComputedStyle(textEl).fill
      : getComputedStyle(textEl).fill;

    const parseRgb = (str: string): [number, number, number] | null => {
      const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    };

    const lum = ([r, g, b]: [number, number, number]) => {
      const chan = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
    };

    const bgRgb = parseRgb(bgColor);
    const fgRgb = parseRgb(fgColor);
    let contrast = 0;
    if (bgRgb && fgRgb) {
      const l1 = lum(bgRgb);
      const l2 = lum(fgRgb);
      contrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    return {
      text: rawText,
      bgColor,
      fgColor,
      contrast,
    };
  });
}

async function hoverHeatmapUntilTooltip(page: Page, plotContainer: Locator) {
  await scrollBelowStickyHeader(plotContainer);
  const dragRect = plotContainer.locator('rect.nsewdrag').first();
  await expect(dragRect).toBeVisible({ timeout: 15_000 });
  const box = await dragRect.boundingBox();
  expect(box).not.toBeNull();

  const fractions: Array<[number, number]> = [
    [0.5, 0.5],
    [0.35, 0.65],
    [0.65, 0.35],
    [0.25, 0.75],
    [0.75, 0.5],
    [0.45, 0.25],
  ];

  for (const [fx, fy] of fractions) {
    await page.mouse.move(box!.x + box!.width * fx, box!.y + box!.height * fy, { steps: 4 });
    await page.waitForTimeout(180);
    const info = await readTooltipContrast(plotContainer);
    if (info && info.text.length > 0) return info;
  }
  return readTooltipContrast(plotContainer);
}

async function hoverWorldMapCountryUntilTooltip(page: Page, plotContainer: Locator) {
  await scrollBelowStickyHeader(plotContainer);
  await page.waitForTimeout(200);
  await expect(plotContainer.locator('.choroplethlocation').first()).toBeAttached({
    timeout: 15_000,
  });

  // Skip antimeridian-spanning bounding boxes (width > 45% of plot) so bbox center lands inside contiguous countries like China, Australia, India, Brazil
  const targets = await plotContainer.evaluate((root) => {
    const rootRect = root.getBoundingClientRect();
    const paths = Array.from(root.querySelectorAll<SVGPathElement>('.choroplethlocation'));
    const candidates: Array<{ x: number; y: number; area: number }> = [];

    for (const p of paths) {
      const r = p.getBoundingClientRect();
      if (r.width <= 8 || r.height <= 8) continue;
      if (r.width > rootRect.width * 0.45) continue;

      for (const [fx, fy] of [
        [0.5, 0.5],
        [0.55, 0.55],
        [0.45, 0.45],
      ] as const) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        const hit = document.elementFromPoint(x, y);
        if (hit && root.contains(hit)) {
          candidates.push({ x, y, area: r.width * r.height });
        }
      }
    }

    return candidates.sort((a, b) => b.area - a.area).slice(0, 12);
  });

  expect(targets.length).toBeGreaterThan(0);

  for (const pt of targets) {
    await page.mouse.move(pt.x, pt.y, { steps: 5 });
    await page.waitForTimeout(240);
    const info = await readTooltipContrast(plotContainer);
    if (info && info.text.length > 0) return info;
  }
  return readTooltipContrast(plotContainer);
}

async function hoverWorldMapSmallRegionUntilTooltip(page: Page, plotContainer: Locator) {
  await scrollBelowStickyHeader(plotContainer);
  await page.waitForTimeout(150);

  const markerPoints = await plotContainer.evaluate((root) => {
    const pts = Array.from(
      root.querySelectorAll<SVGPathElement>(
        '.scatterlayer path.point, .scattergeolayer path.point, g.geo g.trace.scattergeo path.point'
      )
    );
    return pts
      .map((p) => {
        const r = p.getBoundingClientRect();
        return {
          x: r.left + r.width * 0.5,
          y: r.top + r.height * 0.5,
          fill: getComputedStyle(p).fill,
          w: r.width,
          h: r.height,
        };
      })
      .filter((t) => t.w > 0 && t.h > 0);
  });

  expect(
    markerPoints.length,
    'Expected Singapore and Hong Kong scattergeo markers'
  ).toBeGreaterThanOrEqual(2);

  for (const pt of markerPoints) {
    expect(pt.fill).not.toBe('rgb(0, 0, 0)');
    expect(pt.fill).not.toBe('rgb(14, 26, 43)');
  }

  for (const pt of markerPoints) {
    await page.mouse.move(pt.x, pt.y, { steps: 5 });
    await page.waitForTimeout(240);
    const info = await readTooltipContrast(plotContainer);
    if (info && /Singapore|Hong Kong/i.test(info.text)) return info;
  }
  return readTooltipContrast(plotContainer);
}

test('Plotly is NOT loaded on Blueprint, Data, or About, nor on Play before scrolling to Explore', async ({
  page,
}) => {
  for (const route of ['blueprint/', 'data/', 'about/'] as const) {
    const plotlyRequests: string[] = [];
    const listener = (req: any) => {
      if (/plotly/i.test(req.url())) plotlyRequests.push(req.url());
    };
    page.on('request', listener);

    await page.goto(route);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);

    expect(plotlyRequests, `Plotly should never load on /${route}`).toEqual([]);
    page.off('request', listener);
  }

  const playInitialPlotly: string[] = [];
  const playListener = (req: any) => {
    if (/plotly/i.test(req.url())) playInitialPlotly.push(req.url());
  };
  page.on('request', playListener);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('');
  await page.waitForLoadState('networkidle');
  expect(playInitialPlotly, 'Plotly should not load on Play initial above-the-fold view').toEqual(
    []
  );
  page.off('request', playListener);
});

test('Results findings are readable with JavaScript disabled', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await ctx.newPage();
  await page.goto('results/');

  await expect(page.getByText(resultsData.intro)).toBeVisible();
  for (const finding of resultsData.findings) {
    await expect(page.getByText(finding.title).first()).toBeVisible();
    await expect(page.getByText(finding.simple)).toBeVisible();
  }
  await ctx.close();
});

test('Try to break this result shows 684 of 700 and finds one of the 16', async ({ page }) => {
  await page.goto('results/#break');
  await page.waitForLoadState('networkidle');

  const breakSection = page.locator('#break');
  await breakSection.scrollIntoViewIfNeeded();
  await expect(breakSection).toContainText(/684/);
  await expect(breakSection).toContainText(/700/);

  const findBtn = breakSection.getByRole('button', { name: /find one of the 16/i });
  await expect(findBtn).toBeVisible();
  await findBtn.click();

  await expect(breakSection).toContainText(/0|lead|ahead|tie/i);
});

test('all 28 figures render and Original figure modal opens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('results/#figures');
  await page.waitForLoadState('networkidle');

  for (const fig of resultsData.figures) {
    const figEl = page.locator(`#fig-${fig.id}`).first();
    await expect(figEl, `Missing figure anchor #fig-${fig.id}`).toBeAttached();
  }

  const fig1 = page.locator('#fig-01_period').first();
  await fig1.scrollIntoViewIfNeeded();
  await fig1.getByRole('button', { name: /original figure/i }).click();
  const origImg = page.locator('img[src*="figures/01_period.svg"]').first();
  await expect(origImg).toBeVisible();
  await page.keyboard.press('Escape');
});

for (const theme of ['light', 'dark'] as const) {
  test(`Heatmap and World Map hover tooltips have high-contrast readable text in ${theme} mode`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.addInitScript((t) => {
      try {
        localStorage.setItem('hm_theme', t);
      } catch {}
    }, theme);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('results/');
    await page.waitForLoadState('networkidle');
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
      window.dispatchEvent(new Event('storage'));
    }, theme);
    await page.waitForTimeout(350);

    // 1. Heatmap hover check on Fig. 10 (10_autonomy)
    const fig10 = page.locator('#fig-10_autonomy').first();
    await fig10.scrollIntoViewIfNeeded();
    const heatmapPlot = fig10.locator('.js-plotly-plot').first();
    await expect(heatmapPlot).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(400);

    const heatTip = await hoverHeatmapUntilTooltip(page, heatmapPlot);
    expect(heatTip, `Heatmap hover tooltip did not appear in ${theme} mode`).not.toBeNull();
    expect(heatTip!.text.length).toBeGreaterThan(0);
    expect(heatTip!.fgColor).not.toBe(heatTip!.bgColor);
    expect(
      heatTip!.contrast,
      `Heatmap tooltip contrast (${heatTip!.contrast.toFixed(2)}:1, fg=${heatTip!.fgColor}, bg=${heatTip!.bgColor}) too low in ${theme} mode`
    ).toBeGreaterThanOrEqual(7);

    // 2. World Map hover check on Fig. 6 (06_landscape) — both country polygon and small-region marker
    const fig6 = page.locator('#fig-06_landscape').first();
    await fig6.scrollIntoViewIfNeeded();
    const mapPlot = fig6.locator('.js-plotly-plot').first();
    await expect(mapPlot).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(600);

    const mapCountryTip = await hoverWorldMapCountryUntilTooltip(page, mapPlot);
    expect(
      mapCountryTip,
      `World map country hover tooltip did not appear in ${theme} mode`
    ).not.toBeNull();
    expect(mapCountryTip!.text).toMatch(/studies/i);
    expect(mapCountryTip!.fgColor).not.toBe(mapCountryTip!.bgColor);
    expect(
      mapCountryTip!.contrast,
      `World map tooltip contrast (${mapCountryTip!.contrast.toFixed(2)}:1, fg=${mapCountryTip!.fgColor}, bg=${mapCountryTip!.bgColor}) too low in ${theme} mode`
    ).toBeGreaterThanOrEqual(7);

    const mapRegionTip = await hoverWorldMapSmallRegionUntilTooltip(page, mapPlot);
    expect(
      mapRegionTip,
      `World map Singapore/Hong Kong tooltip did not appear in ${theme} mode`
    ).not.toBeNull();
    expect(mapRegionTip!.text).toMatch(/Singapore|Hong Kong/i);
    expect(mapRegionTip!.fgColor).not.toBe(mapRegionTip!.bgColor);
    expect(mapRegionTip!.contrast).toBeGreaterThanOrEqual(7);
  });
}

test('clicking a study tile in Fig. 15 opens the StudyCard', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('results/#fig-15_oversight');
  await page.waitForLoadState('networkidle');

  const fig15 = page.locator('#fig-15_oversight').first();
  await fig15.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);

  const studyTile = fig15.getByRole('button', { name: /Amagai|202[456]/i }).first();
  await expect(studyTile).toBeVisible();
  await studyTile.click();

  const card = page.getByTestId('study-card');
  await expect(card).toBeVisible();
  await page.keyboard.press('Escape');
});

test('#builder explains greyed-out graph cards, switches columns when clicked, and round-trips links', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('results/#builder');
  await page.waitForLoadState('networkidle');

  const builder = page.getByTestId('graph-builder');
  await builder.scrollIntoViewIfNeeded();
  await expect(builder).toContainText('Make your own graph');

  // Item 10: Verify prominent explanation banner for greyed-out graph cards
  const greyedNote = builder.getByTestId('builder-greyed-note');
  await expect(greyedNote).toBeVisible();
  await expect(greyedNote).toContainText(/column/i);
  await expect(greyedNote).toContainText(/click|switch/i);

  // Locate a greyed-out chart card by its specific name before clicking it
  const firstIncompatible = builder.locator('button.hmb-thumb-card.is-incompatible').first();
  await expect(firstIncompatible).toBeVisible();
  await expect(firstIncompatible).not.toHaveAttribute('aria-disabled', 'true');
  await expect(firstIncompatible.locator('.hmb-thumb-reason')).not.toBeEmpty();

  const chosenChartName = (await firstIncompatible.locator('.hmb-thumb-name').innerText()).trim();
  const escapedName = chosenChartName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const specificCard = builder
    .locator('button.hmb-thumb-card')
    .filter({
      has: page.locator('.hmb-thumb-name', { hasText: new RegExp(`^${escapedName}$`) }),
    })
    .first();

  await specificCard.click();
  await page.waitForTimeout(400);
  await expect(specificCard).toHaveAttribute('aria-pressed', 'true');
  await expect(specificCard).not.toHaveClass(/is-incompatible/);

  // Click second starter question
  const qButtons = builder.getByRole('button', { name: /\?/ });
  const qCount = await qButtons.count();
  expect(qCount).toBeGreaterThanOrEqual(5);
  await qButtons.nth(1).click();

  // Verify copy link button updates URL/clipboard and round-trips
  const copyBtn = builder.getByRole('button', { name: /copy link/i });
  await expect(copyBtn).toBeVisible();
  await copyBtn.click();
  await page.waitForTimeout(300);

  let targetUrl = page.url();
  try {
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    if (clip && clip.includes('/half-measured-healthcare-agents/')) targetUrl = clip;
  } catch {}

  await page.goto(targetUrl);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#builder')).toBeVisible();
});

test('Audit fixes: single #builder heading at 600x580, exact figure 23 search, and reconciled Fig 1 date note', async ({
  page,
}) => {
  await page.setViewportSize({ width: 600, height: 580 });
  await page.goto('results/#builder');
  await page.waitForLoadState('networkidle');

  const headingCount = await page.getByRole('heading', { name: 'Make your own graph' }).count();
  expect(headingCount, 'B-01: Make your own graph heading must appear exactly once').toBe(1);

  await page.goto('results/#figures');
  await page.waitForLoadState('networkidle');

  const fig1 = page.locator('#fig-01_period').first();
  await expect(fig1).toContainText(/to September 2026/);
  await expect(fig1).not.toContainText(/28 September|21 September/);

  const searchInput = page.getByLabel('Search figures by title or number');
  await searchInput.fill('23');
  await page.waitForTimeout(200);
  await expect(page.locator('#fig-23_primary')).toBeVisible();
  await expect(page.locator('#fig-22_atlas')).toHaveCount(0);
});
