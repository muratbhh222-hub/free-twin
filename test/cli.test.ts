import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { runCli } from '../src/cli-main.ts';
import { DEMO_CATALOG } from './helpers.ts';

function setup(fetchImpl: typeof fetch = (async () => new Response('', { status: 404 })) as typeof fetch) {
  const out: string[] = [];
  const err: string[] = [];
  const io = { stdout: (s: string) => out.push(s), stderr: (s: string) => err.push(s) };
  const deps = { fetchImpl, loadCatalog: () => [...DEMO_CATALOG] };
  return { out, err, io, deps };
}

function htmlFile(html: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'ft-cli-'));
  const file = join(dir, 'page.html');
  writeFileSync(file, html);
  return file;
}

const pageFetch = (html: string) =>
  (async (input: string | URL | Request) =>
    String(input).endsWith('/robots.txt')
      ? new Response('', { status: 404 })
      : new Response(html, { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch;

describe('runCli', () => {
  test('--help prints usage and exits 0', async () => {
    const { out, io, deps } = setup();
    expect(await runCli(['--help'], io, deps)).toBe(0);
    expect(out.join('')).toContain('Usage: free-twin');
  });

  test('--version prints the version', async () => {
    const { out, io, deps } = setup();
    expect(await runCli(['--version'], io, deps)).toBe(0);
    expect(out.join('')).toMatch(/\d+\.\d+\.\d+/);
  });

  test('missing url is a usage error (exit 2)', async () => {
    const { err, io, deps } = setup();
    expect(await runCli([], io, deps)).toBe(2);
    expect(err.join('')).toContain('Usage');
  });

  test('unknown flag is a usage error', async () => {
    const { io, deps } = setup();
    expect(await runCli(['--nope'], io, deps)).toBe(2);
  });

  test('bad --timeout is a usage error', async () => {
    const { err, io, deps } = setup();
    expect(await runCli(['https://x.example', '--timeout', 'abc'], io, deps)).toBe(2);
    expect(err.join('')).toContain('--timeout');
  });

  test('fetches a URL and prints matches', async () => {
    const { out, io, deps } = setup(pageFetch('<h1>Remove background</h1>'));
    expect(await runCli(['https://cutout.example/'], io, deps)).toBe(0);
    expect(out.join('')).toContain('Background removal');
  });

  test('--json prints machine-readable output', async () => {
    const { out, io, deps } = setup(pageFetch('<h1>Text to video</h1>'));
    expect(await runCli(['https://clip.example/', '--json', '--commercial'], io, deps)).toBe(0);
    const parsed = JSON.parse(out.join(''));
    expect(parsed.matches[0].models.map((m: { id: string }) => m.id)).toEqual(['open-vid']);
  });

  test('--file analyzes a saved page without network', async () => {
    const { out, io, deps } = setup((async () => { throw new Error('no network expected'); }) as typeof fetch);
    expect(await runCli(['--file', htmlFile('<title>Saved</title><p>image to video</p>')], io, deps)).toBe(0);
    expect(out.join('')).toContain('Image to video');
  });

  test('refused fetches exit 1 with a readable message', async () => {
    const { err, io, deps } = setup();
    expect(await runCli(['http://localhost:3000'], io, deps)).toBe(1);
    expect(err.join('')).toContain('not a public');
  });

  test('missing --file exits 1', async () => {
    const { err, io, deps } = setup();
    expect(await runCli(['--file', '/definitely/not/here.html'], io, deps)).toBe(1);
    expect(err.join('')).toContain('Could not read');
  });
});
