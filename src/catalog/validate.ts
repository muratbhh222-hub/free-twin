import type { Capability, CommercialUse, Hardware, MacSupport, License, Model, Setup, Signals } from './types.ts';

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MODEL_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const COMMERCIAL: readonly CommercialUse[] = ['yes', 'no', 'conditional'];
const MAC_SUPPORT: readonly MacSupport[] = ['native', 'cpu', 'untested', 'no'];

export class CatalogError extends Error {
  override name = 'CatalogError';
}

type Obj = Record<string, unknown>;

function fail(where: string, path: string, message: string): never {
  throw new CatalogError(`${where}: ${path}: ${message}`);
}

function obj(v: unknown, where: string, path: string): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(where, path, 'expected an object');
  return v as Obj;
}

function str(v: unknown, where: string, path: string): string {
  if (typeof v !== 'string' || v.trim() === '') fail(where, path, 'expected a non-empty string');
  return v;
}

function text(v: unknown, where: string, path: string): string {
  if (typeof v !== 'string') fail(where, path, 'expected a string');
  return v;
}

function httpsUrl(v: unknown, where: string, path: string): string {
  const s = str(v, where, path);
  if (!s.startsWith('https://')) fail(where, path, 'expected an https URL');
  return s;
}

function strList(v: unknown, where: string, path: string, min: number): string[] {
  if (!Array.isArray(v)) fail(where, path, 'expected an array');
  if (v.length < min) fail(where, path, `expected at least ${min === 1 ? 'one' : min} entr${min === 1 ? 'y' : 'ies'}`);
  return v.map((item, i) => str(item, where, `${path}[${i}]`));
}

function license(v: unknown, where: string, path: string): License {
  const o = obj(v, where, path);
  const commercialUse = o.commercialUse as CommercialUse;
  if (!COMMERCIAL.includes(commercialUse)) fail(where, `${path}.commercialUse`, `expected one of ${COMMERCIAL.join(', ')}`);
  return {
    name: str(o.name, where, `${path}.name`),
    url: httpsUrl(o.url, where, `${path}.url`),
    commercialUse,
    note: text(o.note, where, `${path}.note`),
  };
}

function hardware(v: unknown, where: string, path: string): Hardware {
  const o = obj(v, where, path);
  const vram = o.minVramGb;
  if (vram !== null && (typeof vram !== 'number' || !Number.isFinite(vram) || vram < 0)) {
    fail(where, `${path}.minVramGb`, 'expected a non-negative number or null');
  }
  if (typeof o.cpuOnly !== 'boolean') fail(where, `${path}.cpuOnly`, 'expected a boolean');
  const macSupport = o.macSupport as MacSupport;
  if (!MAC_SUPPORT.includes(macSupport)) fail(where, `${path}.macSupport`, `expected one of ${MAC_SUPPORT.join(', ')}`);
  const macMem = o.macMinMemoryGb;
  if (macMem !== null && (typeof macMem !== 'number' || !Number.isFinite(macMem) || macMem <= 0)) {
    fail(where, `${path}.macMinMemoryGb`, 'expected a positive number or null');
  }
  return {
    appleSilicon: str(o.appleSilicon, where, `${path}.appleSilicon`),
    nvidia: str(o.nvidia, where, `${path}.nvidia`),
    minVramGb: vram as number | null,
    cpuOnly: o.cpuOnly,
    macSupport,
    macMinMemoryGb: macMem as number | null,
  };
}

function setup(v: unknown, where: string, path: string): Setup {
  const o = obj(v, where, path);
  return { via: str(o.via, where, `${path}.via`), commands: strList(o.commands, where, `${path}.commands`, 1) };
}

function model(v: unknown, where: string, path: string): Model {
  const o = obj(v, where, path);
  const id = str(o.id, where, `${path}.id`);
  if (!MODEL_ID.test(id)) fail(where, `${path}.id`, 'expected kebab-case (dots allowed)');
  const verified = str(o.verified, where, `${path}.verified`);
  if (!DATE.test(verified)) fail(where, `${path}.verified`, 'expected YYYY-MM-DD');
  return {
    id,
    name: str(o.name, where, `${path}.name`),
    org: str(o.org, where, `${path}.org`),
    sourceUrl: httpsUrl(o.sourceUrl, where, `${path}.sourceUrl`),
    repoUrl: httpsUrl(o.repoUrl, where, `${path}.repoUrl`),
    license: license(o.license, where, `${path}.license`),
    hardware: hardware(o.hardware, where, `${path}.hardware`),
    quality: str(o.quality, where, `${path}.quality`),
    setup: setup(o.setup, where, `${path}.setup`),
    verified,
  };
}

function signals(v: unknown, where: string): Signals {
  const o = obj(v, where, 'signals');
  return { strong: strList(o.strong, where, 'signals.strong', 1), weak: strList(o.weak, where, 'signals.weak', 0) };
}

/** Validates untrusted JSON and returns a fresh, typed copy. */
export function validateCapability(raw: unknown, where = 'catalog'): Capability {
  const o = obj(raw, where, 'capability');
  const id = str(o.id, where, 'id');
  if (!KEBAB.test(id)) fail(where, 'id', 'expected kebab-case');
  if (!Array.isArray(o.models) || o.models.length === 0) fail(where, 'models', 'expected at least one model');
  return {
    id,
    name: str(o.name, where, 'name'),
    description: str(o.description, where, 'description'),
    signals: signals(o.signals, where),
    models: o.models.map((m, i) => model(m, where, `models[${i}]`)),
  };
}

export function validateCatalog(raws: readonly unknown[]): Capability[] {
  const caps = raws.map((raw, i) => validateCapability(raw, `catalog[${i}]`));
  const seen = new Set<string>();
  for (const cap of caps) {
    if (seen.has(cap.id)) throw new CatalogError(`Duplicate capability id: ${cap.id}`);
    seen.add(cap.id);
    const modelIds = new Set<string>();
    for (const m of cap.models) {
      if (modelIds.has(m.id)) throw new CatalogError(`Duplicate model id in ${cap.id}: ${m.id}`);
      modelIds.add(m.id);
    }
  }
  return caps;
}
