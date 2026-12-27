// npm run sync   Copies the checked material into site/. Never edit the copies.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = new URL('../../', import.meta.url);
const to = new URL('../', import.meta.url);

const copy = (src, dest) => {
  const destUrl = new URL(dest, to);
  mkdirSync(dirname(fileURLToPath(destUrl)), { recursive: true });
  cpSync(new URL(src, from), destUrl, { recursive: true, force: true });
};

copy('content', 'src/content-in');
for (const f of ['studies', 'fields', 'chart_types', 'country_iso3', 'expected_counts']) {
  copy(`data/${f}.json`, `src/data/${f}.json`);
}
copy('data/figures', 'src/data/figures');
copy('data/download', 'public/download');
copy('assets/architecture.svg', 'public/architecture.svg');
copy('assets/figures', 'public/figures');
copy('assets/geo', 'public/geo');

console.log('Material copied into site/.');
