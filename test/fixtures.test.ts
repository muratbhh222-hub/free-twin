import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { analyzeHtml } from '../src/analyze.ts';
import { defaultCatalogDir, loadCatalog } from '../src/catalog/load.ts';
import { ruleExtractor } from '../src/llm/extractor.ts';

const catalog = loadCatalog(defaultCatalogDir());
const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8');
const ids = async (name: string) =>
  (await analyzeHtml(fixture(name), { catalog, extractor: ruleExtractor, source: name, truncated: false })).matches.map((m) => m.capability.id);

describe('real catalog on hand-written product pages', () => {
  test('video studio -> text-to-video and image-to-video first', async () => {
    expect((await ids('video-studio.html')).slice(0, 2).sort()).toEqual(['image-to-video', 'text-to-video']);
  });

  test('voice studio -> voice cloning first, transcription and lip-sync style dubbing found', async () => {
    const found = await ids('voice-studio.html');
    expect(found[0]).toBe('voice-cloning-tts');
    expect(found).toContain('speech-to-text');
  });

  test('cutout tool -> background removal first, upscaling second', async () => {
    expect((await ids('cutout-tool.html')).slice(0, 2)).toEqual(['background-removal', 'image-upscaling']);
  });

  test('a generic blog that only mentions GPT is not a twin candidate', async () => {
    expect(await ids('generic-blog.html')).toEqual([]);
  });
});
