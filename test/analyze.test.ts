import { describe, expect, test } from 'vitest';
import { analyzeHtml } from '../src/analyze.ts';
import { ruleExtractor } from '../src/llm/extractor.ts';
import { DEMO_CATALOG } from './helpers.ts';

const HTML = '<title>Clipster</title><h1>Text to video in one click</h1><p>non-commercial friendly</p>';

describe('analyzeHtml', () => {
  test('builds a report with matches and their models', async () => {
    const report = await analyzeHtml(HTML, { catalog: DEMO_CATALOG, extractor: ruleExtractor, source: 'https://clipster.example/', truncated: false });
    expect(report.source).toBe('https://clipster.example/');
    expect(report.title).toBe('Clipster');
    expect(report.matches[0]?.capability.id).toBe('text-to-video');
    expect(report.matches[0]?.models.map((m) => m.id)).toEqual(['open-vid', 'nc-vid']);
  });

  test('commercialOnly filters the models per match', async () => {
    const report = await analyzeHtml(HTML, { catalog: DEMO_CATALOG, extractor: ruleExtractor, source: 'x', truncated: true, commercialOnly: true });
    expect(report.matches[0]?.models.map((m) => m.id)).toEqual(['open-vid']);
    expect(report.truncated).toBe(true);
  });
});
