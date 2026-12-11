import type { PageText } from './types.ts';

export const DEFAULT_MAX_BODY_CHARS = 200_000;

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', uuml: 'ü',
  ouml: 'ö', auml: 'ä', szlig: 'ß', copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·',
};

const MAX_CODE_POINT = 0x10ffff;

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-z]+|#\d+|[a-z]+);/gi, (whole, ent: string) => {
    if (ent[0] === '#') {
      const hex = ent[1] === 'x' || ent[1] === 'X';
      const digits = ent.slice(hex ? 2 : 1);
      if (!(hex ? /^[0-9a-f]+$/i : /^\d+$/).test(digits)) return whole;
      const code = Number.parseInt(digits, hex ? 16 : 10);
      return code > 0 && code <= MAX_CODE_POINT ? String.fromCodePoint(code) : whole;
    }
    return NAMED[ent.toLowerCase()] ?? whole;
  });
}

/** Removes ANSI escapes, control and bidi-override characters, then truncates. */
export function sanitizeForTerminal(s: string, max = Number.POSITIVE_INFINITY): string {
  const clean = s
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '');
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function toText(fragment: string): string {
  const stripped = fragment
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h\d|section|article|td|tr|a|span|button)>/gi, ' ')
    .replace(/<[^>]*>/g, '');
  return sanitizeForTerminal(decodeEntities(stripped)).replace(/\s+/g, ' ').trim();
}

function metaContent(html: string, attr: 'name' | 'property', value: string): string {
  const key = new RegExp(`\\b${attr}\\s*=\\s*["']${value}["']`, 'i');
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!key.test(tag)) continue;
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (content) return toText(content[1] ?? content[2] ?? '');
  }
  return '';
}

/** Dependency-free HTML to visible text. Good enough for marketing pages, not a full parser. */
export function extractPageText(html: string, maxBodyChars = DEFAULT_MAX_BODY_CHARS): PageText {
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  const title = toText(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(cleaned)?.[1] ?? '');
  const description = metaContent(cleaned, 'name', 'description') || metaContent(cleaned, 'property', 'og:description');
  const headings = [...cleaned.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)]
    .map((m) => toText(m[2] ?? ''))
    .filter((h) => h !== '');
  const bodyHtml = cleaned.replace(/<head\b[\s\S]*?<\/head\s*>/i, ' ').replace(/<title\b[\s\S]*?<\/title>/i, ' ');
  const body = toText(bodyHtml).slice(0, maxBodyChars);
  return { title, description, headings, body };
}
