// The Kin answers in one compact paragraph. Records are split by ";;" and fields by "|".
export function records(text) {
  return String(text || '')
    .replace(/\r?\n+/g, ' ;; ')
    .split(/\s*;;\s*/)
    .map((r) => r.split('|').map((f, i) => (i === 0 ? f.trim().replace(/^[-*•\d.)\s]+(?=\S)/, '') : f).trim()))
    .filter((f) => f.length >= 2 && f[0]);
}

export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function isNothing(s) {
  return !s || /^(none|n\/?a|nothing( new)?|no change|nothing has changed|-)\.?$/i.test(String(s).trim());
}

export function clampScore(s) {
  const n = Math.round(Number(String(s || '').match(/\d+/)?.[0]));
  return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null;
}
