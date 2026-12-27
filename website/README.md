# Website

A static website made with Astro and React. It has no login, no tracking, and no AI that runs live.

| Folder | What it holds |
|---|---|
| `content/` | All texts, the five cases of the demo, and the address settings (`site.json`, part `release`) |
| `data/` | The studies, the numbers of the figures, and the files for download |
| `assets/` | The architecture, the figures of the paper, and the world map |
| `site/` | The code |
| `tools/verify_data.mjs` | Checks that the numbers equal the paper |

```bash
cd site
npm ci               # Node 24
npm run sync         # copies content, data, and assets into the site, repeat after each change there
npm run dev          # http://localhost:4321/half-measured-healthcare-agents/
npm run verify && npm test && npm run build
npm run e2e          # browser tests, once before: npx playwright install chromium
```
