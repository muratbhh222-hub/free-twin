import { describe, expect, test } from 'vitest';
import { machineFit } from '../src/studio/fit.ts';
import { decodeStudio, encodeStudio, togglePick } from '../src/studio/share.ts';
import { buildSetupScript, summarizeStudio } from '../src/studio/script.ts';
import type { Hardware } from '../src/catalog/types.ts';
import { BG, DEMO_CATALOG, T2V, model } from './helpers.ts';

const hw = (over: Partial<Hardware> = {}): Hardware => ({
  appleSilicon: '-',
  nvidia: '-',
  minVramGb: null,
  cpuOnly: false,
  macSupport: 'untested',
  macMinMemoryGb: null,
  ...over,
});

describe('machineFit on a Mac', () => {
  test('a native model with no memory floor fits', () => {
    expect(machineFit(model({ hardware: hw({ macSupport: 'native' }) }), { kind: 'mac', memoryGb: 8 }).level).toBe('good');
  });

  test('a native model above the memory of this Mac does not fit and says how much it needs', () => {
    const fit = machineFit(model({ hardware: hw({ macSupport: 'native', macMinMemoryGb: 24 }) }), { kind: 'mac', memoryGb: 16 });
    expect(fit.level).toBe('no');
    expect(fit.reason).toContain('24 GB');
  });

  test('a native model at exactly the memory floor fits', () => {
    expect(machineFit(model({ hardware: hw({ macSupport: 'native', macMinMemoryGb: 16 }) }), { kind: 'mac', memoryGb: 16 }).level).toBe('good');
  });

  test('CPU-only on a Mac works but is flagged as slower', () => {
    const fit = machineFit(model({ hardware: hw({ macSupport: 'cpu' }) }), { kind: 'mac', memoryGb: 16 });
    expect(fit.level).toBe('good');
    expect(fit.reason).toMatch(/CPU/);
  });

  test('untested on Mac is a maybe', () => {
    expect(machineFit(model({ hardware: hw({ macSupport: 'untested' }) }), { kind: 'mac', memoryGb: 32 }).level).toBe('maybe');
  });

  test('documented as unsupported on Mac is a no', () => {
    expect(machineFit(model({ hardware: hw({ macSupport: 'no' }) }), { kind: 'mac', memoryGb: 64 }).level).toBe('no');
  });
});

describe('machineFit on an NVIDIA GPU', () => {
  test('enough VRAM fits', () => {
    expect(machineFit(model({ hardware: hw({ minVramGb: 12 }) }), { kind: 'nvidia', vramGb: 12 }).level).toBe('good');
  });

  test('too little VRAM does not fit and names the requirement', () => {
    const fit = machineFit(model({ hardware: hw({ minVramGb: 24 }) }), { kind: 'nvidia', vramGb: 12 });
    expect(fit.level).toBe('no');
    expect(fit.reason).toContain('24 GB');
  });

  test('unknown VRAM is a maybe unless the model runs on CPU', () => {
    expect(machineFit(model({ hardware: hw({ minVramGb: null }) }), { kind: 'nvidia', vramGb: 8 }).level).toBe('maybe');
    expect(machineFit(model({ hardware: hw({ minVramGb: null, cpuOnly: true }) }), { kind: 'nvidia', vramGb: 8 }).level).toBe('good');
  });
});

describe('machineFit without a GPU', () => {
  test('only models usable on CPU fit', () => {
    expect(machineFit(model({ hardware: hw({ cpuOnly: true }) }), { kind: 'cpu' }).level).toBe('good');
    expect(machineFit(model({ hardware: hw({ cpuOnly: false }) }), { kind: 'cpu' }).level).toBe('no');
  });
});

describe('share link', () => {
  test('round-trips picks through the hash', () => {
    const picks = [
      { capabilityId: 'text-to-video', modelId: 'open-vid' },
      { capabilityId: 'background-removal', modelId: 'demo-model' },
    ];
    expect(decodeStudio(encodeStudio(picks), DEMO_CATALOG)).toEqual(picks);
  });

  test('drops unknown, duplicate and malformed entries instead of failing', () => {
    const hash = '#studio=text-to-video:open-vid,text-to-video:open-vid,nope:x,text-to-video:ghost,garbage,,a:b:c';
    expect(decodeStudio(hash, DEMO_CATALOG)).toEqual([{ capabilityId: 'text-to-video', modelId: 'open-vid' }]);
  });

  test('ignores hashes that are not a studio and caps the number of picks', () => {
    expect(decodeStudio('#other=1', DEMO_CATALOG)).toEqual([]);
    expect(decodeStudio('', DEMO_CATALOG)).toEqual([]);
    const many = `#studio=${Array.from({ length: 80 }, () => 'text-to-video:open-vid').join(',')}`;
    expect(decodeStudio(many, DEMO_CATALOG).length).toBeLessThanOrEqual(1);
  });

  test('an empty studio encodes to an empty hash', () => {
    expect(encodeStudio([])).toBe('');
  });

  test('togglePick adds, then removes, without changing the input', () => {
    const start = [{ capabilityId: 'text-to-video', modelId: 'open-vid' }];
    const added = togglePick(start, { capabilityId: 'background-removal', modelId: 'demo-model' });
    expect(added).toHaveLength(2);
    expect(start).toHaveLength(1);
    expect(togglePick(added, { capabilityId: 'text-to-video', modelId: 'open-vid' })).toEqual([
      { capabilityId: 'background-removal', modelId: 'demo-model' },
    ]);
  });
});

describe('setup script', () => {
  const picks = [
    { capabilityId: 'text-to-video', modelId: 'nc-vid' },
    { capabilityId: 'background-removal', modelId: 'demo-model' },
  ];

  test('starts with a bash shebang, stops on errors and lists every pick with its source', () => {
    const script = buildSetupScript(picks, DEMO_CATALOG);
    expect(script.startsWith('#!/usr/bin/env bash\nset -euo pipefail\n')).toBe(true);
    expect(script).toContain('# Text to video: NcVid');
    expect(script).toContain('# Background removal: Demo Model');
    expect(script).toContain('pip install demo');
    expect(script).toContain(T2V.models[1]?.sourceUrl);
  });

  test('warns loudly about non-commercial weights', () => {
    expect(buildSetupScript(picks, DEMO_CATALOG)).toContain('NOT for commercial use');
  });

  test('keeps notes on one comment line so they cannot turn into commands', () => {
    const sneaky = {
      ...BG,
      models: [model({ license: { name: 'X', url: 'https://x.example', commercialUse: 'conditional', note: 'line one\nrm -rf ~' } })],
    };
    const script = buildSetupScript([{ capabilityId: 'background-removal', modelId: 'demo-model' }], [sneaky]);
    expect(script.split('\n').some((line) => line.trim() === 'rm -rf ~')).toBe(false);
  });

  test('summarizes licenses and machine fit', () => {
    const summary = summarizeStudio(picks, DEMO_CATALOG, { kind: 'cpu' });
    expect(summary.total).toBe(2);
    expect(summary.commercial).toEqual({ yes: 1, conditional: 0, no: 1 });
    expect(summary.fit.good + summary.fit.maybe + summary.fit.no).toBe(2);
  });

  test('an empty studio produces no script lines beyond the header', () => {
    expect(buildSetupScript([], DEMO_CATALOG)).toContain('Nothing picked yet');
  });
});
