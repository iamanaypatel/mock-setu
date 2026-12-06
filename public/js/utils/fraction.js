/**
 * Exact rational arithmetic for marks and negative penalties (e.g. +1 / -1/3).
 * Rounds only for display, avoiding floating-point accumulation errors.
 */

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

export function normalizeFraction(numerator, denominator = 1) {
  const n = Math.trunc(Number(numerator));
  const d = Math.trunc(Number(denominator));
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
    throw new Error('Invalid rational mark fraction');
  }
  if (n === 0) return { numerator: 0, denominator: 1 };
  const sign = d < 0 ? -1 : 1;
  const g = gcd(n, d);
  return {
    numerator: (sign * n) / g,
    denominator: Math.abs(d) / g,
  };
}

export function fromNumberOrSpec(val) {
  if (val && typeof val === 'object' && 'numerator' in val && 'denominator' in val) {
    return normalizeFraction(val.numerator, val.denominator);
  }
  const num = Number(val);
  if (!Number.isFinite(num)) return { numerator: 0, denominator: 1 };
  if (Number.isInteger(num)) return { numerator: num, denominator: 1 };
  // Convert finite decimal up to 6 places cleanly
  const scale = 1000000;
  return normalizeFraction(Math.round(num * scale), scale);
}

export function addFractions(a, b) {
  const fa = fromNumberOrSpec(a);
  const fb = fromNumberOrSpec(b);
  return normalizeFraction(
    fa.numerator * fb.denominator + fb.numerator * fa.denominator,
    fa.denominator * fb.denominator
  );
}

export function subFractions(a, b) {
  const fb = fromNumberOrSpec(b);
  return addFractions(a, { numerator: -fb.numerator, denominator: fb.denominator });
}

export function mulFractionInt(f, count) {
  const fr = fromNumberOrSpec(f);
  const k = Math.trunc(Number(count) || 0);
  return normalizeFraction(fr.numerator * k, fr.denominator);
}

export function fractionToNumber(f) {
  const fr = fromNumberOrSpec(f);
  return fr.numerator / fr.denominator;
}

export function formatFractionValue(f, maxDecimals = 2) {
  const fr = fromNumberOrSpec(f);
  if (fr.denominator === 1) return String(fr.numerator);
  const dec = fr.numerator / fr.denominator;
  return Number(dec.toFixed(maxDecimals)).toString();
}

export function formatFractionExact(f) {
  const fr = fromNumberOrSpec(f);
  if (fr.numerator === 0) return '0';
  if (fr.denominator === 1) return String(fr.numerator);
  return `${fr.numerator}/${fr.denominator}`;
}

export function formatMarkingScheme(positiveMarks, negativeMarks) {
  const pos = fromNumberOrSpec(positiveMarks);
  const neg = fromNumberOrSpec(negativeMarks);
  const posText = `+${formatFractionExact(pos)}`;
  const negText = neg.numerator === 0 ? 'No negative marking' : `-${formatFractionExact(neg)}`;
  return `${posText} / ${negText}`;
}
