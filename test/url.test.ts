import { describe, expect, test } from 'vitest';
import { assertPublicUrl } from '../src/fetch/url.ts';

describe('assertPublicUrl', () => {
  test('accepts public https URLs and adds https when missing', () => {
    expect(assertPublicUrl('https://example.com/tool').href).toBe('https://example.com/tool');
    expect(assertPublicUrl('example.com').href).toBe('https://example.com/');
  });

  test.each([
    ['ftp://example.com', 'Only http and https'],
    ['https://user:pw@example.com', 'credentials'],
    ['http://localhost:3000', 'not a public'],
    ['http://127.0.0.1', 'not a public'],
    ['http://10.1.2.3', 'not a public'],
    ['http://172.16.0.1', 'not a public'],
    ['http://192.168.1.1', 'not a public'],
    ['http://169.254.169.254/latest', 'not a public'],
    ['http://0.0.0.0', 'not a public'],
    ['http://[::1]/', 'not a public'],
    ['http://[fd00::1]/', 'not a public'],
    ['http://printer.local', 'not a public'],
    ['http://intranet', 'not a public'],
    ['not a url at all', 'Not a valid URL'],
  ])('rejects %s', (input, message) => {
    expect(() => assertPublicUrl(input)).toThrow(message);
  });

  test('allows public IPs such as 172.32.x', () => {
    expect(assertPublicUrl('http://172.32.0.1').hostname).toBe('172.32.0.1');
  });
});
