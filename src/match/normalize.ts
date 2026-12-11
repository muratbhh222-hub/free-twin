/** Lowercase, strip accents, turn every non-alphanumeric run into one space. */
export function normalize(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Whole-word phrase match after normalization of both sides. */
export function containsPhrase(text: string, phrase: string): boolean {
  const p = normalize(phrase);
  if (p === '') return false;
  return ` ${normalize(text)} `.includes(` ${p} `);
}
