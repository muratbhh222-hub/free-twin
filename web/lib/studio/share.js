const PREFIX = '#studio=';
const MAX_PICKS = 40;
const sameAs = (a) => (b) => a.capabilityId === b.capabilityId && a.modelId === b.modelId;
export function encodeStudio(picks) {
    if (picks.length === 0)
        return '';
    return PREFIX + picks.map((p) => `${encodeURIComponent(p.capabilityId)}:${encodeURIComponent(p.modelId)}`).join(',');
}
function parseEntry(entry) {
    const parts = entry.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1])
        return null;
    try {
        return { capabilityId: decodeURIComponent(parts[0]), modelId: decodeURIComponent(parts[1]) };
    }
    catch {
        return null;
    }
}
export function decodeStudio(hash, catalog) {
    if (!hash.startsWith(PREFIX))
        return [];
    const known = (p) => catalog.some((c) => c.id === p.capabilityId && c.models.some((m) => m.id === p.modelId));
    return hash
        .slice(PREFIX.length)
        .split(',')
        .slice(0, MAX_PICKS)
        .map(parseEntry)
        .filter((p) => p !== null && known(p))
        .reduce((acc, p) => (acc.some(sameAs(p)) ? acc : [...acc, p]), []);
}
export function togglePick(picks, pick) {
    return picks.some(sameAs(pick)) ? picks.filter((p) => !sameAs(pick)(p)) : [...picks, pick];
}
