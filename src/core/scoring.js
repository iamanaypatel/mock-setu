/**
 * Exact Rational Fraction Math & Attempt Scoring Engine.
 * Guarantees exact 1/3 penalties (3 wrong at +1 / -1/3 = exact -1) and per-item scoring.
 */

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function toFraction(val) {
  if (val === null || val === undefined) return { numerator: 0, denominator: 1 };
  if (typeof val === 'object' && typeof val.numerator === 'number' && typeof val.denominator === 'number') {
    if (!Number.isFinite(val.numerator) || !Number.isFinite(val.denominator) || val.denominator === 0) {
      throw new Error('Invalid fraction denominator.');
    }
    return reduceFraction(Math.round(val.numerator), Math.round(val.denominator));
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) throw new Error('Invalid numeric mark.');
    // Preserve exact common repeating decimals like 0.33 / 0.3333 / 0.6667 if passed as legacy float
    if (Math.abs(val - 0.33) < 1e-6 || Math.abs(val - 1 / 3) < 1e-4) {
      return { numerator: 1, denominator: 3 };
    }
    if (Math.abs(val - 2 / 3) < 1e-4) {
      return { numerator: 2, denominator: 3 };
    }
    const str = String(val);
    const decIdx = str.indexOf('.');
    if (decIdx === -1) return { numerator: Math.round(val), denominator: 1 };
    const decimals = str.length - decIdx - 1;
    const denom = Math.pow(10, Math.min(6, decimals));
    return reduceFraction(Math.round(val * denom), denom);
  }
  throw new Error('Unsupported mark format.');
}

export function reduceFraction(num, den = 1) {
  if (den === 0) throw new Error('Denominator cannot be zero.');
  if (num === 0) return { numerator: 0, denominator: 1 };
  const sign = den < 0 ? -1 : 1;
  const n = num * sign;
  const d = Math.abs(den);
  const g = gcd(n, d);
  return { numerator: n / g, denominator: d / g };
}

export function addFractions(a, b) {
  const fa = toFraction(a);
  const fb = toFraction(b);
  return reduceFraction(
    fa.numerator * fb.denominator + fb.numerator * fa.denominator,
    fa.denominator * fb.denominator
  );
}

export function subtractFractions(a, b) {
  const fa = toFraction(a);
  const fb = toFraction(b);
  return reduceFraction(
    fa.numerator * fb.denominator - fb.numerator * fa.denominator,
    fa.denominator * fb.denominator
  );
}

export function fractionToNumber(frac, decimals = 2) {
  const f = toFraction(frac);
  const val = f.numerator / f.denominator;
  return Number(val.toFixed(decimals));
}

export function formatFraction(frac) {
  const f = toFraction(frac);
  if (f.denominator === 1) return String(f.numerator);
  return `${f.numerator}/${f.denominator}`;
}

export function formatMarkDisplay(frac) {
  const f = toFraction(frac);
  if (f.denominator === 1) return String(f.numerator);
  const dec = fractionToNumber(f, 2);
  return `${dec} (${f.numerator}/${f.denominator})`;
}

/**
 * Scores a completed test attempt using exact rational fractions.
 * Supports per-question overrides (`q.positiveMarks`, `q.negativeMarks`) or test-level marks.
 */
export function scoreAttempt({
  questions = [],
  answers = [],
  marked = [],
  timeSpentMs = [],
  positiveMarks = 1,
  negativeMarks = 0,
  answeredMarkedCountsAsAttempted = true
}) {
  const defaultPos = toFraction(positiveMarks);
  const defaultNeg = toFraction(negativeMarks);

  let correct = 0;
  let incorrect = 0;
  let skipped = 0;
  let earnedFrac = { numerator: 0, denominator: 1 };
  let positiveFrac = { numerator: 0, denominator: 1 };
  let deductionFrac = { numerator: 0, denominator: 1 };
  let maxScoreFrac = { numerator: 0, denominator: 1 };
  let totalTimeMs = 0;

  const subjectStatsMap = new Map();
  const topicStatsMap = new Map();
  const itemResults = [];

  questions.forEach((q, idx) => {
    const qPos = q.positiveMarks !== undefined ? toFraction(q.positiveMarks) : defaultPos;
    const qNeg = q.negativeMarks !== undefined ? toFraction(q.negativeMarks) : defaultNeg;
    maxScoreFrac = addFractions(maxScoreFrac, qPos);

    const rawChoice = answers[idx] ?? null;
    const isMarked = Boolean(marked[idx]);
    // If answeredMarkedCountsAsAttempted is false, an answer left in answered+marked is treated as unattempted for evaluation
    const effectiveChoice =
      rawChoice !== null && isMarked && !answeredMarkedCountsAsAttempted ? null : rawChoice;

    const qTimeMs = Math.max(0, Number(timeSpentMs[idx] || 0));
    totalTimeMs += qTimeMs;

    let outcome = 'unattempted';
    let deltaFrac = { numerator: 0, denominator: 1 };

    if (effectiveChoice === null || effectiveChoice === undefined) {
      skipped += 1;
    } else if (effectiveChoice === q.correctIndex) {
      correct += 1;
      outcome = 'correct';
      deltaFrac = qPos;
      positiveFrac = addFractions(positiveFrac, qPos);
      earnedFrac = addFractions(earnedFrac, qPos);
    } else {
      incorrect += 1;
      outcome = 'incorrect';
      deltaFrac = reduceFraction(-qNeg.numerator, qNeg.denominator);
      deductionFrac = addFractions(deductionFrac, qNeg);
      earnedFrac = subtractFractions(earnedFrac, qNeg);
    }

    const subjKey = q.subjectId || q.subjectPool || 'general';
    const subjName = q.subjectName || q.subjectPool || 'General';
    if (!subjectStatsMap.has(subjKey)) {
      subjectStatsMap.set(subjKey, {
        subjectId: subjKey,
        subjectName: subjName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        skipped: 0,
        scoreFrac: { numerator: 0, denominator: 1 },
        maxFrac: { numerator: 0, denominator: 1 },
        timeMs: 0
      });
    }
    const sEntry = subjectStatsMap.get(subjKey);
    sEntry.total += 1;
    sEntry.maxFrac = addFractions(sEntry.maxFrac, qPos);
    sEntry.scoreFrac = addFractions(sEntry.scoreFrac, deltaFrac);
    sEntry.timeMs += qTimeMs;
    if (outcome === 'correct') {
      sEntry.attempted += 1;
      sEntry.correct += 1;
    } else if (outcome === 'incorrect') {
      sEntry.attempted += 1;
      sEntry.incorrect += 1;
    } else {
      sEntry.skipped += 1;
    }

    const topicKey = `${q.subjectPool || subjKey}::${q.topic || 'general'}`;
    if (!topicStatsMap.has(topicKey)) {
      topicStatsMap.set(topicKey, {
        subjectPool: q.subjectPool || subjKey,
        topic: q.topic || 'general',
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        skipped: 0,
        timeMs: 0
      });
    }
    const tEntry = topicStatsMap.get(topicKey);
    tEntry.total += 1;
    tEntry.timeMs += qTimeMs;
    if (outcome === 'correct') {
      tEntry.attempted += 1;
      tEntry.correct += 1;
    } else if (outcome === 'incorrect') {
      tEntry.attempted += 1;
      tEntry.incorrect += 1;
    } else {
      tEntry.skipped += 1;
    }

    itemResults.push({
      index: idx,
      questionId: q.id,
      chosenIndex: rawChoice,
      effectiveChoice,
      correctIndex: q.correctIndex,
      outcome,
      marked: isMarked,
      timeMs: qTimeMs,
      deltaScore: fractionToNumber(deltaFrac, 2),
      deltaExact: formatFraction(deltaFrac)
    });
  });

  const attempted = correct + incorrect;
  const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0;

  const subjectBreakdown = Array.from(subjectStatsMap.values()).map((s) => ({
    ...s,
    score: fractionToNumber(s.scoreFrac, 2),
    scoreExact: formatFraction(s.scoreFrac),
    maxScore: fractionToNumber(s.maxFrac, 2),
    accuracy: s.attempted > 0 ? Number(((s.correct / s.attempted) * 100).toFixed(1)) : 0
  }));

  const topicBreakdown = Array.from(topicStatsMap.values()).map((tp) => ({
    ...tp,
    accuracy: tp.attempted > 0 ? Number(((tp.correct / tp.attempted) * 100).toFixed(1)) : 0
  }));

  const weakTopics = topicBreakdown
    .filter((tp) => tp.incorrect > 0 || (tp.attempted > 0 && tp.accuracy < 60))
    .sort((a, b) => b.incorrect - a.incorrect || a.accuracy - b.accuracy)
    .slice(0, 5);

  return {
    totalQuestions: questions.length,
    attempted,
    correct,
    incorrect,
    skipped,
    accuracy,
    accuracyLabel: attempted > 0 ? `${accuracy}%` : '0%',
    score: fractionToNumber(earnedFrac, 2),
    scoreExact: formatFraction(earnedFrac),
    scoreFraction: earnedFrac,
    maxScore: fractionToNumber(maxScoreFrac, 2),
    maxScoreExact: formatFraction(maxScoreFrac),
    positiveEarned: fractionToNumber(positiveFrac, 2),
    positiveExact: formatFraction(positiveFrac),
    negativeDeduction: fractionToNumber(deductionFrac, 2),
    negativeDeductionExact: formatFraction(deductionFrac),
    totalTimeMs,
    avgTimePerQuestionMs: questions.length > 0 ? Math.round(totalTimeMs / questions.length) : 0,
    subjectBreakdown,
    topicBreakdown,
    weakTopics,
    itemResults
  };
}
