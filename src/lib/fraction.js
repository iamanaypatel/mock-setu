/**
 * Exact rational fraction formatting and arithmetic utilities.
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

export function normalizeFraction(num, den = 1) {
  const n = Math.trunc(Number(num));
  const d = Math.trunc(Number(den));
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
    throw new Error('Invalid fraction');
  }
  if (n === 0) return { numerator: 0, denominator: 1 };
  const sign = d < 0 ? -1 : 1;
  const g = gcd(n, d);
  return { numerator: (sign * n) / g, denominator: Math.abs(d) / g };
}

export function addFractions(a, b) {
  const fa = normalizeFraction(a.numerator, a.denominator);
  const fb = normalizeFraction(b.numerator, b.denominator);
  return normalizeFraction(
    fa.numerator * fb.denominator + fb.numerator * fa.denominator,
    fa.denominator * fb.denominator
  );
}

export function subFractions(a, b) {
  return addFractions(a, { numerator: -b.numerator, denominator: b.denominator });
}

export function mulFractionInt(f, k) {
  const fr = normalizeFraction(f.numerator, f.denominator);
  return normalizeFraction(fr.numerator * Math.trunc(k), fr.denominator);
}

export function formatRationalDisplay(num, den = 1, maxDecimals = 2) {
  const fr = normalizeFraction(num, den);
  if (fr.denominator === 1) return String(fr.numerator);
  return Number((fr.numerator / fr.denominator).toFixed(maxDecimals)).toString();
}

export function formatRationalExact(num, den = 1) {
  const fr = normalizeFraction(num, den);
  if (fr.numerator === 0) return '0';
  if (fr.denominator === 1) return String(fr.numerator);
  return `${fr.numerator}/${fr.denominator}`;
}

export function formatMarkingScheme(posNum = 1, posDen = 1, negNum = 0, negDen = 1) {
  const p = formatRationalExact(posNum, posDen);
  const n = normalizeFraction(negNum, negDen);
  return n.numerator === 0 ? `+${p} / No negative marking` : `+${p} / -${formatRationalExact(n.numerator, n.denominator)}`;
}
