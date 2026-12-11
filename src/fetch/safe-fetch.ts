import { FreeTwinError } from './errors.ts';
import { isAllowed, parseRobots } from './robots.ts';
import { assertPublicUrl } from './url.ts';

export interface FetchOptions {
  readonly fetchImpl: typeof fetch;
  readonly timeoutMs: number;
  readonly maxBytes: number;
  readonly userAgent: string;
}

export interface FetchedPage {
  readonly finalUrl: string;
  readonly html: string;
  readonly truncated: boolean;
}

export const MAX_REDIRECTS = 3;
const ROBOTS_MAX_BYTES = 256_000;

function describe(error: unknown, url: URL, timeoutMs: number): FreeTwinError {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'TimeoutError' || name === 'AbortError') return new FreeTwinError(`Timed out after ${timeoutMs} ms loading ${url.href}`);
  return new FreeTwinError(`Could not load ${url.href}: ${(error as Error)?.message ?? String(error)}`);
}

async function plainGet(url: URL, opts: FetchOptions): Promise<Response> {
  return opts.fetchImpl(url.href, {
    method: 'GET',
    redirect: 'manual',
    credentials: 'omit',
    headers: { 'user-agent': opts.userAgent, accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5' },
    signal: AbortSignal.timeout(opts.timeoutMs),
  });
}

async function readCapped(res: Response, maxBytes: number): Promise<{ text: string; truncated: boolean }> {
  const reader = res.body?.getReader();
  if (!reader) return { text: '', truncated: false };
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const room = maxBytes - size;
    if (value.byteLength >= room) {
      chunks.push(value.subarray(0, room));
      size += room;
      truncated = value.byteLength > room;
      await reader.cancel();
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { text: new TextDecoder('utf-8', { fatal: false }).decode(merged), truncated };
}

/** robots.txt: 4xx = no rules, 2xx = parse, anything else (5xx, network) = do not fetch. */
async function assertRobotsAllow(url: URL, opts: FetchOptions): Promise<void> {
  const robotsUrl = new URL('/robots.txt', url.origin);
  let res: Response;
  try {
    res = await plainGet(robotsUrl, opts);
  } catch (error) {
    throw new FreeTwinError(`Could not read robots.txt for ${url.host} (${(error as Error).message}), so the page is not fetched.`);
  }
  if (res.status >= 400 && res.status < 500) return;
  if (res.status >= 300 && res.status < 400) return; // redirected robots: treat as no rules, page fetch re-validates
  if (!res.ok) throw new FreeTwinError(`robots.txt for ${url.host} returned HTTP ${res.status}, so the page is not fetched.`);
  const { text } = await readCapped(res, ROBOTS_MAX_BYTES);
  if (!isAllowed(parseRobots(text), opts.userAgent, `${url.pathname}${url.search}`)) {
    throw new FreeTwinError(`robots.txt of ${url.host} disallows ${url.pathname} for automated readers. Free Twin respects that.`);
  }
}

/** Plain GET of a public page: robots.txt first, manual redirects, timeout, size cap, HTML only. */
export async function fetchPublicPage(start: URL, opts: FetchOptions): Promise<FetchedPage> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    await assertRobotsAllow(url, opts);
    let res: Response;
    try {
      res = await plainGet(url, opts);
    } catch (error) {
      throw describe(error, url, opts.timeoutMs);
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new FreeTwinError(`Redirect without a Location header from ${url.href}`);
      url = assertPublicUrl(new URL(location, url).href);
      continue;
    }
    if (res.status === 401 || res.status === 403) {
      throw new FreeTwinError(`${url.href} needs a login or blocks readers (HTTP ${res.status}). Free Twin never goes behind logins.`);
    }
    if (!res.ok) throw new FreeTwinError(`${url.href} returned HTTP ${res.status}`);
    const type = res.headers.get('content-type') ?? '';
    if (!/text\/html|application\/xhtml/i.test(type)) throw new FreeTwinError(`${url.href} is not an HTML page (${type || 'no content-type'})`);
    const { text, truncated } = await readCapped(res, opts.maxBytes);
    return { finalUrl: url.href, html: text, truncated };
  }
  throw new FreeTwinError(`Too many redirects (more than ${MAX_REDIRECTS}) starting at ${start.href}`);
}
