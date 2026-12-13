// Copies the browser-safe compiled modules and the catalog into web/.
// Run via `npm run build:web` (it builds dist/ first).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from '../src/catalog/load.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BROWSER_MODULES = [
  'match/matcher.js',
  'match/normalize.js',
  'extract/html.js',
  'studio/fit.js',
  'studio/share.js',
  'studio/script.js',
];

for (const rel of BROWSER_MODULES) {
  const target = join(root, 'web', 'lib', rel);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, 'dist', rel), target);
}

const catalog = loadCatalog(join(root, 'catalog'));
writeFileSync(join(root, 'web', 'catalog.json'), `${JSON.stringify(catalog)}\n`);
process.stdout.write(`web/: ${BROWSER_MODULES.length} modules, ${catalog.length} capabilities\n`);
