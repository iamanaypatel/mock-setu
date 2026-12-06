/**
 * Deterministic seeded PRNG utilities for reproducible generated tests and option permutations.
 */

export function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function nextSeed() {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seedStr) {
  const seedFn = xmur3(String(seedStr || 'mock-setu-default-seed'));
  return mulberry32(seedFn());
}

export function seededShuffle(items, seedStr) {
  const arr = [...items];
  const rng = createRng(seedStr);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Permutes options identically in both English and Hindi while remapping correctIndex safely.
 */
export function shuffleOptionsAligned(optionsEn, optionsHi, correctIndex, seedStr) {
  const indices = [0, 1, 2, 3];
  const perm = seededShuffle(indices, seedStr);
  const newOptionsEn = perm.map((oldIdx) => optionsEn[oldIdx]);
  const newOptionsHi = perm.map((oldIdx) => (Array.isArray(optionsHi) && optionsHi[oldIdx] ? optionsHi[oldIdx] : optionsEn[oldIdx]));
  const newCorrectIndex = perm.indexOf(correctIndex);
  return {
    options_en: newOptionsEn,
    options_hi: newOptionsHi,
    correctIndex: newCorrectIndex,
    permutation: perm,
  };
}
