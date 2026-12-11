import { describe, expect, test } from 'vitest';
import { loadCatalog, defaultCatalogDir } from '../src/catalog/load.ts';

const catalog = loadCatalog(defaultCatalogDir());

describe('shipped catalog', () => {
  test('has at least 8 capabilities with 2-4 models each', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(8);
    for (const cap of catalog) {
      expect(cap.models.length, cap.id).toBeGreaterThanOrEqual(2);
      expect(cap.models.length, cap.id).toBeLessThanOrEqual(4);
    }
  });

  test('includes LTX-Video for text-to-video and image-to-video', () => {
    for (const id of ['text-to-video', 'image-to-video']) {
      const cap = catalog.find((c) => c.id === id);
      expect(cap?.models.some((m) => /ltx/i.test(m.id)), id).toBe(true);
    }
  });

  test('every non-commercial model explains why in its license note', () => {
    for (const cap of catalog) {
      for (const m of cap.models) {
        if (m.license.commercialUse !== 'yes') expect(m.license.note.length, `${cap.id}/${m.id}`).toBeGreaterThan(10);
      }
    }
  });
});
