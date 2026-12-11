export interface RobotsRule {
  readonly allow: boolean;
  readonly path: string;
}

export interface RobotsGroup {
  readonly agents: readonly string[];
  readonly rules: readonly RobotsRule[];
}

export interface RobotsRules {
  readonly groups: readonly RobotsGroup[];
}

/** Parses robots.txt (RFC 9309 subset: User-agent, Allow, Disallow, * and $). */
export function parseRobots(txt: string): RobotsRules {
  const groups: { agents: string[]; rules: RobotsRule[] }[] = [];
  let current: { agents: string[]; rules: RobotsRule[] } | null = null;
  let lastWasAgent = false;
  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    const sep = line.indexOf(':');
    if (sep < 0) continue;
    const key = line.slice(0, sep).trim().toLowerCase();
    const value = line.slice(sep + 1).trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current || (key !== 'allow' && key !== 'disallow')) continue;
    if (value === '') continue; // empty Disallow = allow everything
    current.rules.push({ allow: key === 'allow', path: value });
  }
  return { groups };
}

function productToken(userAgent: string): string {
  return (userAgent.split('/')[0] ?? '').trim().toLowerCase();
}

function selectGroup(rules: RobotsRules, userAgent: string): RobotsGroup | undefined {
  const token = productToken(userAgent);
  return (
    rules.groups.find((g) => g.agents.some((a) => a !== '*' && a === token)) ??
    rules.groups.find((g) => g.agents.includes('*'))
  );
}

function patternToRegExp(pattern: string): RegExp {
  const anchored = pattern.endsWith('$');
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

/** Longest matching rule wins; on a tie Allow wins; no match means allowed. */
export function isAllowed(rules: RobotsRules, userAgent: string, path: string): boolean {
  const group = selectGroup(rules, userAgent);
  if (!group) return true;
  let best: RobotsRule | undefined;
  for (const rule of group.rules) {
    if (!patternToRegExp(rule.path).test(path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return best ? best.allow : true;
}
