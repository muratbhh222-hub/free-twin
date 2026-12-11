import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadCatalog, defaultCatalogDir } from '../src/catalog/load.ts';
import { capability } from './helpers.ts';

function dirWith(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'ft-cat-'));
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return dir;
}

describe('loadCatalog', () => {
  test('loads *.json sorted by file name and ignores other files', () => {
    const b = capability({ id: 'b-cap' });
    const a = capability({ id: 'a-cap' });
    const dir = dirWith({ 'b-cap.json': JSON.stringify(b), 'a-cap.json': JSON.stringify(a), 'SCHEMA.md': '# x' });
    expect(loadCatalog(dir).map((c) => c.id)).toEqual(['a-cap', 'b-cap']);
  });

  test('id must match the file name', () => {
    const dir = dirWith({ 'other.json': JSON.stringify(capability({ id: 'a-cap' })) });
    expect(() => loadCatalog(dir)).toThrow('does not match file name');
  });

  test('reports broken JSON with the file name', () => {
    const dir = dirWith({ 'a-cap.json': '{ nope' });
    expect(() => loadCatalog(dir)).toThrow('a-cap.json');
  });

  test('empty directory is an error', () => {
    expect(() => loadCatalog(dirWith({}))).toThrow('No catalog files');
  });

  test('default dir points at the repo catalog', () => {
    expect(defaultCatalogDir()).toMatch(/catalog$/);
  });
});
