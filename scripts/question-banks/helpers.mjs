/**
 * Deterministic educational question-generation helpers with exact validation.
 */
import { getCompatibleExamIdsForSubject } from '../../src/lib/examPatterns.js';

export function createRng(seedInput = 4042026) {
  let a = Number(seedInput) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gcd(a, b) {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

/**
 * Given a canonical correct value + candidate wrong values (EN, and optional HI mirror),
 * ensures 4 strictly unique case-insensitive options and returns { options_en, options_hi, correctIndex }.
 */
export function buildMcq(seed, correctEn, distractorsEn, formatHi = null) {
  const corr = String(correctEn).trim();
  const uniqueWrong = [];
  const seen = new Set([corr.toLowerCase()]);

  for (const d of distractorsEn) {
    const s = String(d).trim();
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    uniqueWrong.push(s);
    if (uniqueWrong.length === 3) break;
  }

  // Fallback numeric offset perturbation if any candidate collided (e.g. when param=2 yields same a+b & a*b)
  const numeric = Number(corr.replace(/[^0-9.-]/g, ''));
  let step = 1;
  while (uniqueWrong.length < 3) {
    let candidate;
    if (Number.isFinite(numeric) && /^-?\d+(\.\d+)?$/.test(corr)) {
      candidate = String(numeric + (step % 2 === 0 ? step : -step) + (step > 4 ? 10 : 0));
    } else {
      candidate = `${corr} (${step + 1})`;
    }
    if (!seen.has(candidate.toLowerCase())) {
      seen.add(candidate.toLowerCase());
      uniqueWrong.push(candidate);
    }
    step += 1;
  }

  const rng = createRng(seed);
  const items = [corr, ...uniqueWrong.slice(0, 3)];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const correctIndex = items.indexOf(corr);
  const options_en = items;
  const options_hi = formatHi ? items.map((opt) => formatHi(opt)) : [...items];
  return { options_en, options_hi, correctIndex };
}

/**
 * Picks 3 unique plausible distractors from a same-category pool excluding the correct answer.
 */
export function pickPoolDistractors(seed, correctValue, poolValues, formatHi = null) {
  const corr = String(correctValue).trim().toLowerCase();
  const corrHi = formatHi ? String(formatHi(correctValue)).trim().toLowerCase() : null;
  const candidates = poolValues.filter((v) => {
    const en = String(v).trim().toLowerCase();
    if (en === corr) return false;
    if (corrHi && String(formatHi(v)).trim().toLowerCase() === corrHi) return false;
    return true;
  });
  const rng = createRng(seed);
  const copy = [...new Set(candidates)];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const selected = [];
  const seenEn = new Set([corr]);
  const seenHi = new Set(corrHi ? [corrHi] : []);
  for (const item of copy) {
    const enLow = String(item).trim().toLowerCase();
    const hiLow = formatHi ? String(formatHi(item)).trim().toLowerCase() : enLow;
    if (seenEn.has(enLow) || seenHi.has(hiLow)) continue;
    seenEn.add(enLow);
    seenHi.add(hiLow);
    selected.push(item);
    if (selected.length === 3) break;
  }
  return selected;
}

export function makeQuestionRecord({
  id,
  subjectPool,
  topic,
  subtopic = '',
  difficulty,
  question_en,
  question_hi,
  options_en,
  options_hi,
  correctIndex,
  explanation_en,
  explanation_hi,
  tags = [],
  examCompatibility = [],
  estimatedTimeSec = 60,
  formula_en = '',
  shortcut_en = '',
}) {
  return {
    id,
    subjectPool,
    topic,
    subtopic,
    difficulty,
    question_en,
    question_hi,
    options_en,
    options_hi,
    correctIndex,
    explanation_en,
    explanation_hi,
    origin: 'original_practice',
    sourceTitle: null,
    sourceUrl: null,
    reviewStatus: 'pending_review',
    tags: Array.isArray(tags) && tags.length ? tags : [topic],
    examCompatibility: Array.isArray(examCompatibility) && examCompatibility.length
      ? examCompatibility
      : getCompatibleExamIdsForSubject(subjectPool),
    estimatedTimeSec,
    ...(formula_en ? { formula_en } : {}),
    ...(shortcut_en ? { shortcut_en } : {}),
  };
}
