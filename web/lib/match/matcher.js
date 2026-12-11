import { normalize } from './normalize.js';
export const STRONG_POINTS = 3;
export const WEAK_POINTS = 1;
export const HEADLINE_MULTIPLIER = 2;
export const DEFAULT_MIN_SCORE = 3;
export const HIGH_CONFIDENCE_SCORE = 6;
function scoreCapability(cap, headline, body) {
    const seen = new Set();
    const evidence = [];
    let score = 0;
    const weighted = [
        ...cap.signals.strong.map((p) => ({ p, weight: 'strong', points: STRONG_POINTS })),
        ...cap.signals.weak.map((p) => ({ p, weight: 'weak', points: WEAK_POINTS })),
    ];
    for (const { p, weight, points } of weighted) {
        const norm = normalize(p);
        if (norm === '' || seen.has(norm))
            continue;
        seen.add(norm);
        const needle = ` ${norm} `;
        const inHeadline = headline.includes(needle);
        if (!inHeadline && !body.includes(needle))
            continue;
        score += inHeadline ? points * HEADLINE_MULTIPLIER : points;
        evidence.push({ phrase: norm, weight, inHeadline });
    }
    return { score, evidence };
}
/** Deterministic keyword scoring of a page against every capability in the catalog. */
export function matchCapabilities(page, catalog, opts = {}) {
    const minScore = opts.minScore ?? DEFAULT_MIN_SCORE;
    const headline = ` ${normalize([page.title, page.description, ...page.headings].join(' \n '))} `;
    const body = ` ${normalize(page.body)} `;
    return catalog
        .map((capability) => {
        const { score, evidence } = scoreCapability(capability, headline, body);
        const confidence = score >= HIGH_CONFIDENCE_SCORE ? 'high' : 'medium';
        return { capability, score, confidence, evidence };
    })
        .filter((m) => m.score > 0 && m.score >= minScore)
        .sort((a, b) => b.score - a.score || a.capability.id.localeCompare(b.capability.id));
}
export function filterModels(models, filter = {}) {
    return models.filter((m) => !(filter.commercialOnly && m.license.commercialUse === 'no'));
}
