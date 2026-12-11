import { describe, expect, test } from 'vitest';
import { extractPageText, sanitizeForTerminal } from '../src/extract/html.ts';

const HTML = `<!doctype html><html><head>
<title>Acme Motion &amp; Co | Make videos</title>
<meta content="Animate your photo in seconds." name="description">
<meta property="og:description" content="OG text">
<style>.x{color:red}</style>
<script>var secret = "text to video";</script>
</head><body>
<!-- remove background hidden comment -->
<h1>Image to <b>video</b></h1><h2>Pricing&nbsp;plans</h2><h4>ignored level</h4>
<p>Fast &#38; easy &#x41;I. Caf&eacute;</p>
<noscript>enable js remove background</noscript>
<svg><text>svg label</text></svg>
</body></html>`;

describe('extractPageText', () => {
  test('pulls title, description, h1-h3 headings and visible body', () => {
    const page = extractPageText(HTML);
    expect(page.title).toBe('Acme Motion & Co | Make videos');
    expect(page.description).toBe('Animate your photo in seconds.');
    expect(page.headings).toEqual(['Image to video', 'Pricing plans']);
    expect(page.body).toContain('Fast & easy AI.');
  });

  test('drops scripts, styles, comments, noscript and svg', () => {
    const page = extractPageText(HTML);
    const all = `${page.title} ${page.description} ${page.headings.join(' ')} ${page.body}`;
    expect(all).not.toContain('secret');
    expect(all).not.toContain('color:red');
    expect(all).not.toContain('remove background');
    expect(all).not.toContain('svg label');
  });

  test('falls back to og:description when meta description is missing', () => {
    const page = extractPageText('<meta property="og:description" content="Only OG">');
    expect(page.description).toBe('Only OG');
  });

  test('handles empty input', () => {
    expect(extractPageText('')).toEqual({ title: '', description: '', headings: [], body: '' });
  });

  test('caps body length', () => {
    const page = extractPageText(`<p>${'word '.repeat(1000)}</p>`, 50);
    expect(page.body.length).toBeLessThanOrEqual(50);
  });

  test('keeps unknown entities and invalid code points literal', () => {
    const page = extractPageText('<p>&bogus; &#xZZ; &#99999999;</p>');
    expect(page.body).toBe('&bogus; &#xZZ; &#99999999;');
  });
});

describe('sanitizeForTerminal', () => {
  test('removes ANSI escapes and control characters', () => {
    expect(sanitizeForTerminal('ok\u001b[31mred\u001b[0m\u0007bell‮rl')).toBe('okredbellrl');
  });

  test('truncates with ellipsis', () => {
    expect(sanitizeForTerminal('abcdefghij', 5)).toBe('abcd…');
  });
});
