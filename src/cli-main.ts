import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { analyzeHtml } from './analyze.ts';
import type { Catalog } from './catalog/types.ts';
import { FreeTwinError } from './fetch/errors.ts';
import { fetchPublicPage } from './fetch/safe-fetch.ts';
import { assertPublicUrl } from './fetch/url.ts';
import { ruleExtractor } from './llm/extractor.ts';
import { formatJson, formatText } from './render/format.ts';

export const VERSION = '0.1.0';
export const USER_AGENT = `FreeTwin/${VERSION} (+open-source capability mapper; plain GET, respects robots.txt)`;
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_KB = 2048;

export const USAGE = `Usage: free-twin <url> [options]
       free-twin --file <saved-page.html> [options]

Reads the PUBLIC product page of a paid AI tool, works out what it does,
and lists open-source models that do the same job on your own hardware.

Options:
  --file <path>     Analyze a saved HTML or text file instead of fetching
  --json            Machine-readable output
  --commercial      Hide models whose license forbids commercial use
  --catalog <dir>   Use another catalog directory
  --timeout <ms>    Fetch timeout (default ${DEFAULT_TIMEOUT_MS})
  --max-kb <kb>     Max page size to read (default ${DEFAULT_MAX_KB})
  -h, --help        Show this help
  -v, --version     Show version
`;

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
}

export interface CliDeps {
  readonly fetchImpl: typeof fetch;
  readonly loadCatalog: (dir?: string) => Catalog;
}

class UsageError extends Error {}

function positiveInt(value: string | undefined, flag: string, fallback: number): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new UsageError(`${flag} must be a positive whole number`);
  return n;
}

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        file: { type: 'string' },
        json: { type: 'boolean', default: false },
        commercial: { type: 'boolean', default: false },
        catalog: { type: 'string' },
        timeout: { type: 'string' },
        'max-kb': { type: 'string' },
        help: { type: 'boolean', short: 'h', default: false },
        version: { type: 'boolean', short: 'v', default: false },
      },
    });
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
}

async function loadInput(
  url: string | undefined,
  file: string | undefined,
  deps: CliDeps,
  timeoutMs: number,
  maxBytes: number,
): Promise<{ html: string; source: string; truncated: boolean }> {
  if (file !== undefined) {
    try {
      return { html: readFileSync(file, 'utf8').slice(0, maxBytes), source: file, truncated: false };
    } catch (error) {
      throw new FreeTwinError(`Could not read ${file}: ${(error as Error).message}`);
    }
  }
  const page = await fetchPublicPage(assertPublicUrl(url ?? ''), { fetchImpl: deps.fetchImpl, timeoutMs, maxBytes, userAgent: USER_AGENT });
  return { html: page.html, source: page.finalUrl, truncated: page.truncated };
}

/** Testable CLI entry. Returns the exit code: 0 ok, 1 refused/failed, 2 usage error. */
export async function runCli(argv: string[], io: CliIo, deps: CliDeps): Promise<number> {
  try {
    const { values, positionals } = parse(argv);
    if (values.help) {
      io.stdout(USAGE);
      return 0;
    }
    if (values.version) {
      io.stdout(`${VERSION}\n`);
      return 0;
    }
    if (positionals.length === 0 && values.file === undefined) throw new UsageError('Give a URL or --file.');
    const timeoutMs = positiveInt(values.timeout, '--timeout', DEFAULT_TIMEOUT_MS);
    const maxBytes = positiveInt(values['max-kb'], '--max-kb', DEFAULT_MAX_KB) * 1024;
    const catalog = deps.loadCatalog(values.catalog);
    const input = await loadInput(positionals[0], values.file, deps, timeoutMs, maxBytes);
    const report = await analyzeHtml(input.html, {
      catalog,
      extractor: ruleExtractor,
      source: input.source,
      truncated: input.truncated,
      commercialOnly: values.commercial,
    });
    io.stdout(values.json ? `${formatJson(report)}\n` : formatText(report));
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`${error.message}\n\n${USAGE}`);
      return 2;
    }
    io.stderr(`free-twin: ${(error as Error).message}\n`);
    return 1;
  }
}
