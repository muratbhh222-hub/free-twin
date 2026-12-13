import { machineFit } from './fit.js';
const COMMERCIAL_LINE = {
    yes: 'Commercial use: allowed',
    conditional: 'Commercial use: only under conditions, read the license',
    no: 'NOT for commercial use (non-commercial weights)',
};
const oneLine = (text) => text.replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
export function resolvePicks(picks, catalog) {
    return picks.flatMap((p) => {
        const capability = catalog.find((c) => c.id === p.capabilityId);
        const model = capability?.models.find((m) => m.id === p.modelId);
        return capability && model ? [{ capability, model }] : [];
    });
}
function block({ capability, model }) {
    const lines = [
        '',
        `# ${oneLine(`${capability.name}: ${model.name}`)}`,
        `# ${oneLine(`${model.license.name}. ${COMMERCIAL_LINE[model.license.commercialUse]}`)}`,
    ];
    if (model.license.note)
        lines.push(`# ${oneLine(model.license.note)}`);
    lines.push(`# Source (checked ${model.verified}): ${oneLine(model.sourceUrl)}`, ...model.setup.commands);
    return lines;
}
export function buildSetupScript(picks, catalog) {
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
export function summarizeStudio(picks, catalog, machine) {
    const resolved = resolvePicks(picks, catalog);
    const count = (keys, of) => Object.fromEntries(keys.map((k) => [k, resolved.filter((r) => of(r) === k).length]));
    return {
        total: resolved.length,
        commercial: count(['yes', 'conditional', 'no'], (r) => r.model.license.commercialUse),
        fit: count(['good', 'maybe', 'no'], (r) => machineFit(r.model, machine).level),
    };
}
