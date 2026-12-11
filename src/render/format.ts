import type { Model } from '../catalog/types.ts';
import type { Report, ReportMatch } from '../analyze.ts';
import { sanitizeForTerminal } from '../extract/html.ts';
import type { Evidence } from '../match/matcher.ts';

const TITLE_MAX = 120;

export const BOUNDARY_NOTE =
  'Free Twin describes functions and points to open models. It does not copy the paid tool, its UI, prompts or code, and never calls its API.';

function evidenceLabel(e: Evidence): string {
  if (e.weight === 'llm') return 'suggested by LLM';
  return `"${e.phrase}"${e.inHeadline ? ' (headline)' : ''}`;
}

function commercialLabel(m: Model): string {
  const { commercialUse, note } = m.license;
  if (commercialUse === 'yes') return 'commercial use: yes';
  if (commercialUse === 'no') return `commercial use: NO${note ? ` (${note})` : ''}`;
  return `commercial use: conditional${note ? ` (${note})` : ''}`;
}

function formatModel(m: Model): string[] {
  return [
    `   - ${m.name} (${m.org})`,
    `     License: ${m.license.name}, ${commercialLabel(m)}`,
    `     Mac: ${m.hardware.appleSilicon}`,
    `     NVIDIA: ${m.hardware.nvidia}${m.hardware.cpuOnly ? ' | also runs on CPU' : ''}`,
    `     Quality: ${m.quality}`,
    '     Setup:',
    ...m.setup.commands.map((c) => `       $ ${c}`),
    `     Source: ${m.sourceUrl} (checked ${m.verified})`,
  ];
}

function formatMatch(m: ReportMatch, index: number): string[] {
  const head = `${index + 1}. ${m.capability.name}  [${m.confidence} confidence${m.score > 0 ? `, score ${m.score}` : ''}]`;
  const why = `   Why: ${m.evidence.map(evidenceLabel).join(', ')}`;
  const models = m.models.length === 0 ? ['   No model left after filters.'] : m.models.flatMap(formatModel);
  return [head, `   ${m.capability.description}`, why, ...models, ''];
}

export function formatText(report: Report): string {
  const lines = [
    `Free Twin: ${sanitizeForTerminal(report.title, TITLE_MAX) || '(no title)'}`,
    `Source: ${sanitizeForTerminal(report.source)}`,
    '',
  ];
  if (report.truncated) lines.push('Note: the page was large, only the first part was read.', '');
  if (report.matches.length === 0) {
    lines.push('No known capability found on this page. Try a more specific product page, or --file with saved text.', '');
  } else {
    lines.push(...report.matches.flatMap(formatMatch));
  }
  lines.push(BOUNDARY_NOTE);
  return `${lines.join('\n')}\n`;
}

export function formatJson(report: Report): string {
  return JSON.stringify(
    {
      source: report.source,
      title: sanitizeForTerminal(report.title, TITLE_MAX),
      truncated: report.truncated,
      matches: report.matches.map((m) => ({
        capability: { id: m.capability.id, name: m.capability.name },
        score: m.score,
        confidence: m.confidence,
        evidence: m.evidence,
        models: m.models,
      })),
    },
    null,
    2,
  );
}
