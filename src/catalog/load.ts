import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Capability } from './types.ts';
import { CatalogError, validateCapability, validateCatalog } from './validate.ts';

/** Repo `catalog/` dir, both from src/ (dev) and dist/ (built). */
export function defaultCatalogDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, '..', '..', 'catalog');
}

export function loadCatalog(dir: string): Capability[] {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) throw new CatalogError(`No catalog files (*.json) in ${dir}`);
  const caps = files.map((file) => {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (error) {
      throw new CatalogError(`${file}: invalid JSON (${(error as Error).message})`);
    }
    const cap = validateCapability(raw, file);
    if (cap.id !== basename(file, '.json')) throw new CatalogError(`${file}: id "${cap.id}" does not match file name`);
    return cap;
  });
  return validateCatalog(caps);
}
