import { FreeTwinError } from './errors.ts';

const PRIVATE_V4: readonly [number, number, number][] = [
  // [first octet, second octet min, second octet max]
  [0, 0, 255],
  [10, 0, 255],
  [127, 0, 255],
  [169, 254, 254],
  [172, 16, 31],
  [192, 168, 168],
  [100, 64, 127],
];

function isPrivateIpv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return PRIVATE_V4.some(([first, min, max]) => a === first && b >= min && b <= max);
}

function isPrivateIpv6(host: string): boolean {
  if (!host.startsWith('[')) return false;
  const h = host.slice(1, -1).toLowerCase();
  return h === '::1' || h === '::' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || h.startsWith('::ffff:');
}

function isLocalName(host: string): boolean {
  return host === 'localhost' || !host.includes('.') || /\.(local|localhost|internal|lan|home|arpa)$/.test(host);
}

/**
 * Accepts only public http(s) URLs. Blocks credentials, localhost, private ranges and
 * single-label hosts. Does not resolve DNS, so it cannot stop DNS rebinding.
 */
export function assertPublicUrl(input: string): URL {
  const trimmed = input.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new FreeTwinError(`Not a valid URL: ${input}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new FreeTwinError('Only http and https URLs are supported.');
  if (url.username || url.password) throw new FreeTwinError('URLs with credentials are refused: Free Twin only reads public pages.');
  const host = url.hostname.toLowerCase();
  if (isLocalName(host) || isPrivateIpv4(host) || isPrivateIpv6(host)) {
    throw new FreeTwinError(`${host} is not a public host. Free Twin only reads public product pages.`);
  }
  return url;
}
