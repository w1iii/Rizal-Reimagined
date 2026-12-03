/**
 * Deterministic identification-answer normalization (documented in PLAN.md Section 9):
 * Unicode NFKC, trim, collapse whitespace, case-fold. Diacritics and punctuation are NOT
 * stripped; variants without accents must be listed as curated aliases.
 */
export function normalizeAnswer(input: string): string {
  return input.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}
