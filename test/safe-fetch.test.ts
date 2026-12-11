import { describe, expect, test } from 'vitest';
import { fetchPublicPage } from '../src/fetch/safe-fetch.ts';

type Route = { status: number; body?: string; headers?: Record<string, string> };

function fakeFetch(routes: Record<string, Route | Error>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const route = routes[url];
    if (route instanceof Error) throw route;
    if (!route) return new Response('missing', { status: 404 });
    return new Response(route.body ?? '', { status: route.status, headers: route.headers });
  }) as typeof fetch;
  return { impl, calls };
}

const HTML = { 'content-type': 'text/html; charset=utf-8' };
const deps = (impl: typeof fetch, over = {}) => ({ fetchImpl: impl, timeoutMs: 1000, maxBytes: 1_000_000, userAgent: 'FreeTwin/0.1', ...over });

describe('fetchPublicPage', () => {
  test('checks robots.txt, then does a plain GET with our user agent', async () => {
    const { impl, calls } = fakeFetch({
      'https://tool.example/robots.txt': { status: 200, body: 'User-agent: *\nDisallow: /app' },
      'https://tool.example/': { status: 200, body: '<h1>Hi</h1>', headers: HTML },
    });
    const page = await fetchPublicPage(new URL('https://tool.example/'), deps(impl));
    expect(page).toEqual({ finalUrl: 'https://tool.example/', html: '<h1>Hi</h1>', truncated: false });
    expect(calls.map((c) => c.url)).toEqual(['https://tool.example/robots.txt', 'https://tool.example/']);
    const headers = new Headers(calls[1]?.init?.headers);
    expect(headers.get('user-agent')).toBe('FreeTwin/0.1');
    expect(headers.get('cookie')).toBeNull();
    expect(calls[1]?.init?.method).toBe('GET');
  });

  test('refuses pages disallowed by robots.txt', async () => {
    const { impl } = fakeFetch({ 'https://tool.example/robots.txt': { status: 200, body: 'User-agent: *\nDisallow: /' } });
    await expect(fetchPublicPage(new URL('https://tool.example/'), deps(impl))).rejects.toThrow('robots.txt');
  });

  test('a missing robots.txt (4xx) means allowed', async () => {
    const { impl } = fakeFetch({ 'https://tool.example/p': { status: 200, body: 'ok', headers: HTML } });
    await expect(fetchPublicPage(new URL('https://tool.example/p'), deps(impl))).resolves.toMatchObject({ html: 'ok' });
  });

  test('robots.txt server error or network error means do not fetch', async () => {
    const five = fakeFetch({ 'https://tool.example/robots.txt': { status: 503 } });
    await expect(fetchPublicPage(new URL('https://tool.example/'), deps(five.impl))).rejects.toThrow('robots.txt');
    const net = fakeFetch({ 'https://tool.example/robots.txt': new Error('ECONNRESET') });
    await expect(fetchPublicPage(new URL('https://tool.example/'), deps(net.impl))).rejects.toThrow('robots.txt');
  });

  test('refuses login walls and other HTTP errors', async () => {
    const { impl } = fakeFetch({
      'https://tool.example/robots.txt': { status: 404 },
      'https://tool.example/dash': { status: 401 },
      'https://tool.example/gone': { status: 500 },
    });
    await expect(fetchPublicPage(new URL('https://tool.example/dash'), deps(impl))).rejects.toThrow('login');
    await expect(fetchPublicPage(new URL('https://tool.example/gone'), deps(impl))).rejects.toThrow('HTTP 500');
  });

  test('refuses non-HTML content', async () => {
    const { impl } = fakeFetch({ 'https://tool.example/f': { status: 200, body: '{}', headers: { 'content-type': 'application/json' } } });
    await expect(fetchPublicPage(new URL('https://tool.example/f'), deps(impl))).rejects.toThrow('not an HTML page');
  });

  test('follows a few redirects, re-checking each hop', async () => {
    const { impl } = fakeFetch({
      'https://a.example/': { status: 301, headers: { location: 'https://b.example/home' } },
      'https://b.example/robots.txt': { status: 200, body: 'User-agent: *\nAllow: /' },
      'https://b.example/home': { status: 200, body: 'B', headers: HTML },
    });
    const page = await fetchPublicPage(new URL('https://a.example/'), deps(impl));
    expect(page.finalUrl).toBe('https://b.example/home');
  });

  test('refuses redirects to private hosts and redirect loops', async () => {
    const priv = fakeFetch({ 'https://a.example/': { status: 302, headers: { location: 'http://127.0.0.1/admin' } } });
    await expect(fetchPublicPage(new URL('https://a.example/'), deps(priv.impl))).rejects.toThrow('not a public');
    const loop = fakeFetch({ 'https://a.example/': { status: 302, headers: { location: '/' } } });
    await expect(fetchPublicPage(new URL('https://a.example/'), deps(loop.impl))).rejects.toThrow('Too many redirects');
    const noLoc = fakeFetch({ 'https://a.example/': { status: 302 } });
    await expect(fetchPublicPage(new URL('https://a.example/'), deps(noLoc.impl))).rejects.toThrow('without a Location');
  });

  test('caps the download size', async () => {
    const { impl } = fakeFetch({ 'https://tool.example/big': { status: 200, body: 'x'.repeat(5000), headers: HTML } });
    const page = await fetchPublicPage(new URL('https://tool.example/big'), deps(impl, { maxBytes: 100 }));
    expect(page.truncated).toBe(true);
    expect(page.html.length).toBe(100);
  });

  test('wraps network failures and timeouts in a readable error', async () => {
    const { impl } = fakeFetch({
      'https://tool.example/robots.txt': { status: 404 },
      'https://tool.example/slow': Object.assign(new Error('timed out'), { name: 'TimeoutError' }),
      'https://tool.example/down': new Error('ENOTFOUND'),
    });
    await expect(fetchPublicPage(new URL('https://tool.example/slow'), deps(impl))).rejects.toThrow('Timed out');
    await expect(fetchPublicPage(new URL('https://tool.example/down'), deps(impl))).rejects.toThrow('Could not load');
  });
});
