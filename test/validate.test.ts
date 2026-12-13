import { describe, expect, test } from 'vitest';
import { validateCapability, validateCatalog } from '../src/catalog/validate.ts';
import { capability, model } from './helpers.ts';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe('validateCapability', () => {
  test('accepts a well-formed capability', () => {
    const cap = capability();
    expect(validateCapability(clone(cap))).toEqual(cap);
  });

  test.each([
    ['not an object', null, 'capability: expected an object'],
    ['bad id', { ...clone(capability()), id: 'Bad Id' }, 'id: expected kebab-case'],
    ['no models', { ...clone(capability()), models: [] }, 'models: expected at least one'],
    ['no strong signals', { ...clone(capability()), signals: { strong: [], weak: [] } }, 'signals.strong: expected at least one'],
    ['http source', { ...clone(capability()), models: [model({ sourceUrl: 'http://x.example' })] }, 'models[0].sourceUrl: expected an https URL'],
    [
      'bad commercialUse',
      { ...clone(capability()), models: [{ ...clone(model()), license: { ...model().license, commercialUse: 'maybe' } }] },
      'models[0].license.commercialUse',
    ],
    ['bad vram', { ...clone(capability()), models: [{ ...clone(model()), hardware: { ...model().hardware, minVramGb: 'lots' } }] }, 'minVramGb'],
    ['bad cpuOnly', { ...clone(capability()), models: [{ ...clone(model()), hardware: { ...model().hardware, cpuOnly: 'no' } }] }, 'cpuOnly'],
    ['bad macSupport', { ...clone(capability()), models: [{ ...clone(model()), hardware: { ...model().hardware, macSupport: 'kinda' } }] }, 'macSupport'],
    ['bad macMinMemoryGb', { ...clone(capability()), models: [{ ...clone(model()), hardware: { ...model().hardware, macMinMemoryGb: 0 } }] }, 'macMinMemoryGb'],
    ['empty commands', { ...clone(capability()), models: [{ ...clone(model()), setup: { via: 'pip', commands: [] } }] }, 'setup.commands'],
    ['bad date', { ...clone(capability()), models: [model({ verified: 'yesterday' })] }, 'verified: expected YYYY-MM-DD'],
    ['signals not object', { ...clone(capability()), signals: 'x' }, 'signals: expected an object'],
    ['weak not array', { ...clone(capability()), signals: { strong: ['a'], weak: 'b' } }, 'signals.weak: expected an array'],
    ['blank name', { ...clone(capability()), name: '  ' }, 'name: expected a non-empty string'],
  ])('rejects %s', (_label, input, message) => {
    expect(() => validateCapability(input, 'file.json')).toThrow(message);
  });

  test('error names the file', () => {
    expect(() => validateCapability(null, 'x.json')).toThrow('x.json');
  });

  test('accepts null minVramGb', () => {
    const cap = capability({ models: [model({ hardware: { appleSilicon: '-', nvidia: '-', minVramGb: null, cpuOnly: true, macSupport: 'cpu', macMinMemoryGb: null } })] });
    expect(validateCapability(clone(cap)).models[0]?.hardware.minVramGb).toBeNull();
  });
});

describe('validateCatalog', () => {
  test('rejects duplicate capability ids and duplicate model ids in one capability', () => {
    expect(() => validateCatalog([clone(capability()), clone(capability())])).toThrow('Duplicate capability id');
    expect(() => validateCatalog([{ ...clone(capability()), models: [model(), model()] }])).toThrow('Duplicate model id');
  });

  test('returns the validated list', () => {
    expect(validateCatalog([clone(capability())])).toHaveLength(1);
  });
});
