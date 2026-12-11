import type { Catalog, Model } from './catalog/types.ts';
import { extractPageText } from './extract/html.ts';
import type { CapabilityExtractor } from './llm/extractor.ts';
import { filterModels, type CapabilityMatch } from './match/matcher.ts';

export interface ReportMatch extends CapabilityMatch {
  readonly models: readonly Model[];
}

export interface Report {
  readonly source: string;
  readonly title: string;
  readonly truncated: boolean;
  readonly matches: readonly ReportMatch[];
}

export interface AnalyzeOptions {
  readonly catalog: Catalog;
  readonly extractor: CapabilityExtractor;
  readonly source: string;
  readonly truncated: boolean;
  readonly commercialOnly?: boolean;
}

/** Page HTML (or plain text) in, report out. Pure apart from the extractor. */
export async function analyzeHtml(html: string, opts: AnalyzeOptions): Promise<Report> {
  const page = extractPageText(html);
  const matches = await opts.extractor.extract(page, opts.catalog);
  return {
    source: opts.source,
    title: page.title,
    truncated: opts.truncated,
    matches: matches.map((m) => ({ ...m, models: filterModels(m.capability.models, { commercialOnly: opts.commercialOnly }) })),
  };
}
