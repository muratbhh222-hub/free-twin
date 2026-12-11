import { describe, expect, test } from 'vitest';
import { parseRobots, isAllowed } from '../src/fetch/robots.ts';

const ROBOTS = `
# comment
User-agent: *
Disallow: /private
Allow: /private/press
Disallow: /*.pdf$

User-agent: GPTBot
User-agent: FreeTwin
Disallow: /

Sitemap: https://example.com/sitemap.xml
`;

describe('robots.txt', () => {
  test('falls back to the * group for unknown agents', () => {
    const rules = parseRobots(ROBOTS);
    expect(isAllowed(rules, 'SomeBot/1.0', '/')).toBe(true);
    expect(isAllowed(rules, 'SomeBot/1.0', '/private/x')).toBe(false);
  });

  test('longest match wins, Allow beats equal-length Disallow', () => {
    const rules = parseRobots(ROBOTS);
    expect(isAllowed(rules, 'SomeBot', '/private/press/kit')).toBe(true);
    const tie = parseRobots('User-agent: *\nDisallow: /a\nAllow: /a');
    expect(isAllowed(tie, 'x', '/a')).toBe(true);
  });

  test('supports * wildcards and $ anchors', () => {
    const rules = parseRobots(ROBOTS);
    expect(isAllowed(rules, 'x', '/docs/file.pdf')).toBe(false);
    expect(isAllowed(rules, 'x', '/docs/file.pdf?x=1')).toBe(true);
  });

  test('a named group overrides * (case-insensitive, product token match)', () => {
    const rules = parseRobots(ROBOTS);
    expect(isAllowed(rules, 'freetwin/0.1 (+https://example.org)', '/')).toBe(false);
  });

  test('empty Disallow and empty file allow everything', () => {
    expect(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'x', '/any')).toBe(true);
    expect(isAllowed(parseRobots(''), 'x', '/any')).toBe(true);
  });

  test('rules before any User-agent line are ignored', () => {
    expect(isAllowed(parseRobots('Disallow: /\nUser-agent: *\nAllow: /'), 'x', '/')).toBe(true);
  });
});
