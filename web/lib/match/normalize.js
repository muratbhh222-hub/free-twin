/** Lowercase, strip accents, turn every non-alphanumeric run into one space. */
export function normalize(input) {
    return input
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}
/** Whole-word phrase match after normalization of both sides. */
export function containsPhrase(text, phrase) {
    const p = normalize(phrase);
    if (p === '')
        return false;
    return ` ${normalize(text)} `.includes(` ${p} `);
}
