import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(__dirname, '..');

const bricolagePath = resolve(
  siteRoot,
  'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'
);
const publicSansPath = resolve(
  siteRoot,
  'node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2'
);

const bricolageB64 = readFileSync(bricolagePath).toString('base64');
const publicSansB64 = readFileSync(publicSansPath).toString('base64');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    @font-face {
      font-family: 'Bricolage';
      src: url('data:font/woff2;base64,${bricolageB64}') format('woff2-variations');
      font-weight: 200 800;
      font-style: normal;
    }
    @font-face {
      font-family: 'PublicSans';
      src: url('data:font/woff2;base64,${publicSansB64}') format('woff2-variations');
      font-weight: 100 900;
      font-style: normal;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      width: 1200px;
      height: 630px;
      overflow: hidden;
      font-family: 'PublicSans', system-ui, sans-serif;
      color: #0E1A2B;
      background-color: #F4F7FA;
      background-image:
        linear-gradient(to right, rgba(14, 26, 43, 0.042) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(14, 26, 43, 0.042) 1px, transparent 1px);
      background-size: 24px 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 54px 72px 48px;
      -webkit-font-smoothing: antialiased;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .kicker {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 22px;
      font-weight: 600;
      color: #35475E;
      letter-spacing: -0.01em;
    }
    .shapes {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dot-circle {
      width: 13px;
      height: 13px;
      border-radius: 999px;
      background: #1858B8;
    }
    .dot-square {
      width: 13px;
      height: 13px;
      border-radius: 3px;
      background: #0E7C66;
    }
    .dot-diamond {
      width: 12px;
      height: 12px;
      background: #B45714;
      transform: rotate(45deg);
      border-radius: 2px;
    }
    .hero {
      margin-top: 6px;
    }
    h1 {
      font-family: 'Bricolage', system-ui, sans-serif;
      font-size: 62px;
      font-weight: 760;
      letter-spacing: -0.03em;
      line-height: 1.06;
      color: #0E1A2B;
      margin-bottom: 18px;
    }
    .tagline {
      font-size: 28px;
      line-height: 1.38;
      font-weight: 430;
      color: #35475E;
      max-width: 860px;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      margin-top: 12px;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #D5E0EC;
      border-radius: 18px;
      padding: 24px 28px 26px;
      box-shadow: 0 6px 20px rgba(14, 26, 43, 0.045);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .card-head {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 19px;
      font-weight: 650;
    }
    .card-num {
      font-family: 'Bricolage', system-ui, sans-serif;
      font-size: 54px;
      font-weight: 760;
      line-height: 1.02;
      letter-spacing: -0.025em;
    }
    .track {
      width: 100%;
      height: 11px;
      border-radius: 999px;
      background: #E6EDF5;
      overflow: hidden;
      margin-top: 4px;
    }
    .fill {
      height: 100%;
      border-radius: 999px;
    }
    .c-cando { color: #1858B8; }
    .bg-cando { background: #1858B8; }
    .c-tested { color: #0E7C66; }
    .bg-tested { background: #0E7C66; }
    .c-safe { color: #8F420C; }
    .bg-safe { background: #B45714; }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 19px;
      font-weight: 480;
      color: #35475E;
      padding-top: 4px;
    }
    .footer-left, .footer-right {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .sep {
      color: #B4C3D4;
    }
  </style>
</head>
<body>
  <div class="top-bar">
    <div class="kicker">
      <span class="shapes">
        <span class="dot-circle"></span>
        <span class="dot-square"></span>
        <span class="dot-diamond"></span>
      </span>
      <span>147 healthcare agent studies</span>
    </div>
  </div>

  <div class="hero">
    <h1>The Half-Measured Healthcare Agent</h1>
    <p class="tagline">
      AI agents in healthcare can do a lot. Far fewer studies show who checks them.
    </p>
  </div>

  <div class="cards">
    <div class="card">
      <div class="card-head c-cando">
        <span class="dot-circle"></span>
        <span>Can do</span>
      </div>
      <div class="card-num c-cando">71%</div>
      <div class="track"><div class="fill bg-cando" style="width: 71%;"></div></div>
    </div>
    <div class="card">
      <div class="card-head c-tested">
        <span class="dot-square"></span>
        <span>Tested</span>
      </div>
      <div class="card-num c-tested">40%</div>
      <div class="track"><div class="fill bg-tested" style="width: 40%;"></div></div>
    </div>
    <div class="card">
      <div class="card-head c-safe">
        <span class="dot-diamond"></span>
        <span>Safe</span>
      </div>
      <div class="card-num c-safe">25%</div>
      <div class="track"><div class="fill bg-safe" style="width: 25%;"></div></div>
    </div>
  </div>

  <div class="footer">
    <div class="footer-left">
      <span>71% Can do</span>
      <span class="sep">|</span>
      <span>40% Tested</span>
      <span class="sep">|</span>
      <span>25% Safe</span>
    </div>
    <div class="footer-right">
      <span>Play</span>
      <span class="sep">&middot;</span>
      <span>Blueprint</span>
      <span class="sep">&middot;</span>
      <span>Results</span>
      <span class="sep">&middot;</span>
      <span>Data</span>
      <span class="sep">&middot;</span>
      <span>About</span>
    </div>
  </div>
</body>
</html>`;

const outPath = resolve(siteRoot, 'public/og-preview.png');

const browser = await chromium.launch({
  headless: true,
  args: [
    '--disable-gpu',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});

try {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const pngBuffer = await page.screenshot({ type: 'png' });
  writeFileSync(outPath, pngBuffer);
  console.log(`Generated ${outPath} (${pngBuffer.length} bytes, 1200x630).`);
  await context.close();
} finally {
  await browser.close();
}
