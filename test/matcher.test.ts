import { describe, expect, test } from 'vitest';
import { matchCapabilities, filterModels } from '../src/match/matcher.ts';
import { DEMO_CATALOG, T2V } from './helpers.ts';

const page = (over: Partial<{ title: string; description: string; headings: string[]; body: string }> = {}) => ({
  title: '',
  description: '',
  headings: [],
  body: '',
  ...over,
});

describe('matchCapabilities', () => {
  test('a strong phrase in the body is enough (medium confidence)', () => {
    const result = matchCapabilities(page({ body: 'Our text-to-video engine.' }), DEMO_CATALOG);
    expect(result.map((m) => m.capability.id)).toEqual(['text-to-video']);
    expect(result[0]?.score).toBe(3);
    expect(result[0]?.confidence).toBe('medium');
  });

  test('headline hits count double and reach high confidence', () => {
    const result = matchCapabilities(page({ title: 'Text to Video AI', body: 'ai video' }), DEMO_CATALOG);
    const t2v = result.find((m) => m.capability.id === 'text-to-video');
    expect(t2v?.score).toBe(3 * 2 + 1);
    expect(t2v?.confidence).toBe('high');
    expect(t2v?.evidence).toEqual([
      { phrase: 'text to video', weight: 'strong', inHeadline: true },
      { phrase: 'ai video', weight: 'weak', inHeadline: false },
    ]);
  });

  test('synonym phrases that normalize the same are counted once', () => {
    const result = matchCapabilities(page({ body: 'text to video and text-to-video' }), DEMO_CATALOG);
    expect(result[0]?.score).toBe(3);
  });

  test('weak hints alone stay below the threshold', () => {
    expect(matchCapabilities(page({ body: 'ai video generator' }), DEMO_CATALOG)).toEqual([]);
  });

  test('sorts by score, then id, and respects a custom threshold', () => {
    const result = matchCapabilities(
      page({ headings: ['Remove background'], body: 'image to video, video generator' }),
      DEMO_CATALOG,
      { minScore: 1 },
    );
    expect(result.map((m) => m.capability.id)).toEqual(['background-removal', 'image-to-video', 'text-to-video']);
  });

  test('no text, no matches', () => {
    expect(matchCapabilities(page(), DEMO_CATALOG)).toEqual([]);
  });
});

describe('filterModels', () => {
  test('commercialOnly drops non-commercial models without mutating input', () => {
    const before = T2V.models.length;
    const kept = filterModels(T2V.models, { commercialOnly: true });
    expect(kept.map((m) => m.id)).toEqual(['open-vid']);
    expect(T2V.models.length).toBe(before);
  });

  test('defaults keep everything', () => {
    expect(filterModels(T2V.models)).toHaveLength(2);
  });
});
