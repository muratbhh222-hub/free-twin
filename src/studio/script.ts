// Turns a studio into one bash script and a short summary.
// Commands come from the reviewed catalog; every free-text field goes into a single comment
// line with newlines stripped, so a note can never become a command.
import type { Capability, CommercialUse, Model } from '../catalog/types.ts';
import { machineFit, type FitLevel, type Machine } from './fit.ts';
import type { Pick } from './share.ts';

interface Resolved {
  readonly capability: Capability;
  readonly model: Model;
}

export interface StudioSummary {
  readonly total: number;
  readonly commercial: Readonly<Record<CommercialUse, number>>;
  readonly fit: Readonly<Record<FitLevel, number>>;
}

const COMMERCIAL_LINE: Record<CommercialUse, string> = {
  yes: 'Commercial use: allowed',
  conditional: 'Commercial use: only under conditions, read the license',
  no: 'NOT for commercial use (non-commercial weights)',
};

const oneLine = (text: string): string => text.replace(/[\r\n\u2028\u2029]+/g, ' ').trim();

export function resolvePicks(picks: readonly Pick[], catalog: readonly Capability[]): Resolved[] {
  return picks.flatMap((p) => {
    const capability = catalog.find((c) => c.id === p.capabilityId);
    const model = capability?.models.find((m) => m.id === p.modelId);
    return capability && model ? [{ capability, model }] : [];
  });
}

function block({ capability, model }: Resolved): string[] {
  const lines = [
    '',
    `# ${oneLine(`${capability.name}: ${model.name}`)}`,
    `# ${oneLine(`${model.license.name}. ${COMMERCIAL_LINE[model.license.commercialUse]}`)}`,
  ];
  if (model.license.note) lines.push(`# ${oneLine(model.license.note)}`);
  lines.push(`# Source (checked ${model.verified}): ${oneLine(model.sourceUrl)}`, ...model.setup.commands);
  return lines;
}

export function buildSetupScript(picks: readonly Pick[], catalog: readonly Capability[]): string {
  const resolved = resolvePicks(picks, catalog);
  const header = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    '# Free Twin studio: open models you run on your own hardware.',
    '# Read each license before you use the output commercially.',
  ];
  const body = resolved.length ? resolved.flatMap(block) : ['', '# Nothing picked yet.'];
  return `${[...header, ...body].join('\n')}\n`;
}

export function summarizeStudio(picks: readonly Pick[], catalog: readonly Capability[], machine: Machine): StudioSummary {
  const resolved = resolvePicks(picks, catalog);
  const count = <K extends string>(keys: readonly K[], of: (r: Resolved) => K): Record<K, number> =>
    Object.fromEntries(keys.map((k) => [k, resolved.filter((r) => of(r) === k).length])) as Record<K, number>;
  return {
    total: resolved.length,
    commercial: count(['yes', 'conditional', 'no'] as const, (r) => r.model.license.commercialUse),
    fit: count(['good', 'maybe', 'no'] as const, (r) => machineFit(r.model, machine).level),
  };
}
