// The studio lives in the URL hash so a pick list can be shared as a plain link.
// Format: #studio=<capabilityId>:<modelId>,<capabilityId>:<modelId>
// Decoding treats the hash as untrusted input: only ids that exist in the catalog survive.
import type { Capability } from '../catalog/types.ts';

export interface Pick {
  readonly capabilityId: string;
  readonly modelId: string;
}

const PREFIX = '#studio=';
const MAX_PICKS = 40;

const sameAs = (a: Pick) => (b: Pick): boolean => a.capabilityId === b.capabilityId && a.modelId === b.modelId;

export function encodeStudio(picks: readonly Pick[]): string {
  if (picks.length === 0) return '';
  return PREFIX + picks.map((p) => `${encodeURIComponent(p.capabilityId)}:${encodeURIComponent(p.modelId)}`).join(',');
}

function parseEntry(entry: string): Pick | null {
  const parts = entry.split(':');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  try {
    return { capabilityId: decodeURIComponent(parts[0]), modelId: decodeURIComponent(parts[1]) };
  } catch {
    return null;
  }
}

export function decodeStudio(hash: string, catalog: readonly Capability[]): Pick[] {
  if (!hash.startsWith(PREFIX)) return [];
  const known = (p: Pick): boolean =>
    catalog.some((c) => c.id === p.capabilityId && c.models.some((m) => m.id === p.modelId));
  return hash
    .slice(PREFIX.length)
    .split(',')
    .slice(0, MAX_PICKS)
    .map(parseEntry)
    .filter((p): p is Pick => p !== null && known(p))
    .reduce<Pick[]>((acc, p) => (acc.some(sameAs(p)) ? acc : [...acc, p]), []);
}

export function togglePick(picks: readonly Pick[], pick: Pick): Pick[] {
  return picks.some(sameAs(pick)) ? picks.filter((p) => !sameAs(pick)(p)) : [...picks, pick];
}
