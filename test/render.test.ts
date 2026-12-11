import { describe, expect, test } from 'vitest';
import { formatText, formatJson } from '../src/render/format.ts';
import type { Report } from '../src/analyze.ts';
import { T2V } from './helpers.ts';

const report: Report = {
  source: 'https://clipster.example/',
  title: 'Clipster\u001b[31m evil',
  truncated: true,
  matches: [
    {
      capability: T2V,
      score: 7,
      confidence: 'high',
      evidence: [
        { phrase: 'text to video', weight: 'strong', inHeadline: true },
        { phrase: 'ai video', weight: 'weak', inHeadline: false },
      ],
      models: T2V.models,
    },
  ],
};

describe('formatText', () => {
  const out = formatText(report);

  test('shows title (sanitized), source and each capability with evidence', () => {
    expect(out).toContain('Clipster evil');
    expect(out).not.toContain('\u001b');
    expect(out).toContain('https://clipster.example/');
    expect(out).toContain('Text to video');
    expect(out).toContain('high confidence');
    expect(out).toContain('"text to video" (headline)');
  });

  test('lists models with license, commercial flag, hardware and setup', () => {
    expect(out).toContain('OpenVid');
    expect(out).toContain('commercial use: yes');
    expect(out).toContain('commercial use: NO');
    expect(out).toContain('$ pip install demo');
    expect(out).toContain('https://huggingface.co/demo/model');
    expect(out).toContain('Mac:');
    expect(out).toContain('NVIDIA:');
  });

  test('warns about truncation and states the boundary', () => {
    expect(out).toContain('only the first part');
    expect(out).toContain('does not copy');
  });

  test('says so when nothing matched or all models were filtered', () => {
    expect(formatText({ ...report, truncated: false, matches: [] })).toContain('No known capability');
    const filtered = formatText({ ...report, matches: [{ ...report.matches[0]!, models: [] }] });
    expect(filtered).toContain('No model left after filters');
  });

  test('marks llm-only evidence and conditional licenses', () => {
    const cond = { ...T2V.models[0]!, license: { ...T2V.models[0]!.license, commercialUse: 'conditional' as const, note: 'Revenue cap.' } };
    const out2 = formatText({
      ...report,
      matches: [{ ...report.matches[0]!, confidence: 'low', evidence: [{ phrase: 'llm', weight: 'llm', inHeadline: false }], models: [cond] }],
    });
    expect(out2).toContain('suggested by LLM');
    expect(out2).toContain('commercial use: conditional (Revenue cap.)');
  });
});

describe('formatJson', () => {
  test('is parseable and flattens capability info', () => {
    const parsed = JSON.parse(formatJson(report));
    expect(parsed.matches[0].capability).toEqual({ id: 'text-to-video', name: 'Text to video' });
    expect(parsed.matches[0].models).toHaveLength(2);
    expect(parsed.title).not.toContain('\u001b');
  });
});
