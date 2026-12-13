import type { Capability, Model } from '../src/catalog/types.ts';

export function model(overrides: Partial<Model> = {}): Model {
  return {
    id: 'demo-model',
    name: 'Demo Model',
    org: 'Demo Org',
    sourceUrl: 'https://huggingface.co/demo/model',
    repoUrl: 'https://github.com/demo/model',
    license: { name: 'Apache-2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0', commercialUse: 'yes', note: '' },
    hardware: { appleSilicon: 'Runs on M-series', nvidia: '8 GB VRAM', minVramGb: 8, cpuOnly: false, macSupport: 'native', macMinMemoryGb: null },
    quality: 'Decent.',
    setup: { via: 'pip', commands: ['pip install demo'] },
    verified: '2026-12-10',
    ...overrides,
  };
}

export function capability(overrides: Partial<Capability> = {}): Capability {
  return {
    id: 'demo-cap',
    name: 'Demo capability',
    description: 'Does demo things.',
    signals: { strong: ['demo thing'], weak: ['demo'] },
    models: [model()],
    ...overrides,
  };
}

export const T2V = capability({
  id: 'text-to-video',
  name: 'Text to video',
  signals: { strong: ['text to video', 'text-to-video'], weak: ['video generator', 'ai video'] },
  models: [
    model({ id: 'open-vid', name: 'OpenVid' }),
    model({
      id: 'nc-vid',
      name: 'NcVid',
      license: { name: 'CC-BY-NC-4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/', commercialUse: 'no', note: 'Non-commercial weights.' },
    }),
  ],
});

export const I2V = capability({
  id: 'image-to-video',
  name: 'Image to video',
  signals: { strong: ['image to video', 'animate your photo'], weak: ['video generator', 'ai video'] },
});

export const BG = capability({
  id: 'background-removal',
  name: 'Background removal',
  signals: { strong: ['remove background', 'background remover'], weak: ['transparent png', 'cutout'] },
});

export const DEMO_CATALOG = [T2V, I2V, BG] as const;
