import { describe, expect, test } from 'vitest';
import { normalize, containsPhrase } from '../src/match/normalize.ts';

describe('normalize', () => {
  test('lowercases, strips diacritics and punctuation, collapses spaces', () => {
    expect(normalize('  Text-to-Vídeo!!  AI_Studio ')).toBe('text to video ai studio');
  });

  test('returns empty string for blank input', () => {
    expect(normalize('   \n\t ')).toBe('');
  });
});

describe('containsPhrase', () => {
  test('matches whole words only', () => {
    expect(containsPhrase('Turn text into video with text-to-video AI', 'text to video')).toBe(true);
    expect(containsPhrase('pretext to videos', 'text to video')).toBe(false);
  });

  test('empty phrase never matches', () => {
    expect(containsPhrase('anything', '  ')).toBe(false);
  });
});
