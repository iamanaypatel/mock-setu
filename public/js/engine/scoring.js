/**
 * Exact rational scoring engine with section, subjectPool, topic, and time breakdowns.
 */
import { PALETTE_STATES } from '../config.js';
import {
  addFractions,
  formatFractionExact,
  formatFractionValue,
  fractionToNumber,
  fromNumberOrSpec,
  subFractions,
} from '../utils/fraction.js';

export function isResponseCountedAsAttempted(attempt, qId) {
  const saved = attempt.savedResponses?.[qId];
  if (saved === undefined || saved === null) return false;
  const state = attempt.paletteStates?.[qId];
  if (state === PALETTE_STATES.ANSWERED_MARKED && attempt.answeredMarkedCountsAsAttempted === false) {
    return false;
  }
  return true;
}

export function scoreAttempt(attempt, nowMs = Date.now()) {
  const defaultPos = fromNumberOrSpec(attempt.positiveMarks ?? 1);
  const defaultNeg = fromNumberOrSpec(attempt.negativeMarks ?? { numerator: 0, denominator: 1 });

  let earnedPositive = { numerator: 0, denominator: 1 };
  let deductedNegative = { numerator: 0, denominator: 1 };
  let maxScore = { numerator: 0, denominator: 1 };

  let attempted = 0;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  const bySection = new Map();
  const byTopic = new Map();
  const itemResults = [];

  for (const sec of attempt.sections || []) {
    bySection.set(sec.sectionId, {
      sectionId: sec.sectionId,
      subjectPool: sec.subjectPool,
      title_en: sec.title_en,
      title_hi: sec.title_hi,
      total: 0,
      attempted: 0,
      correct: 0,
      wrong: 0,
      skipped: 0,
      scoreFraction: { numerator: 0, denominator: 1 },
      maxFraction: { numerator: 0, denominator: 1 },
      timeMs: 0,
    });
  }

  for (const qId of attempt.questionOrder || []) {
    const snap = attempt.questionSnapshots?.[qId];
    if (!snap) continue;
    const itemPos = snap.positiveMarks !== undefined ? fromNumberOrSpec(snap.positiveMarks) : defaultPos;
    const itemNeg = snap.negativeMarks !== undefined ? fromNumberOrSpec(snap.negativeMarks) : defaultNeg;
    maxScore = addFractions(maxScore, itemPos);

    const countedAttempted = isResponseCountedAsAttempted(attempt, qId);
    const chosenIndex = countedAttempted ? attempt.savedResponses[qId] : null;
    const qTimeMs = Number(attempt.timeSpentMs?.[qId] || 0);

    let outcome = 'skipped';
    let itemScore = { numerator: 0, denominator: 1 };
    if (countedAttempted) {
      attempted += 1;
      if (chosenIndex === snap.correctIndex) {
        outcome = 'correct';
        correct += 1;
        earnedPositive = addFractions(earnedPositive, itemPos);
        itemScore = itemPos;
      } else {
        outcome = 'wrong';
        wrong += 1;
        deductedNegative = addFractions(deductedNegative, itemNeg);
        itemScore = { numerator: -itemNeg.numerator, denominator: itemNeg.denominator };
      }
    } else {
      skipped += 1;
    }

    const secEntry = bySection.get(snap.sectionId) || {
      sectionId: snap.sectionId,
      subjectPool: snap.subjectPool,
      title_en: snap.sectionTitle_en || snap.subjectPool,
      title_hi: snap.sectionTitle_hi || snap.subjectPool,
      total: 0,
      attempted: 0,
      correct: 0,
      wrong: 0,
      skipped: 0,
      scoreFraction: { numerator: 0, denominator: 1 },
      maxFraction: { numerator: 0, denominator: 1 },
      timeMs: 0,
    };
    secEntry.total += 1;
    if (outcome === 'correct') secEntry.correct += 1;
    else if (outcome === 'wrong') secEntry.wrong += 1;
    else secEntry.skipped += 1;
    if (countedAttempted) secEntry.attempted += 1;
    secEntry.scoreFraction = addFractions(secEntry.scoreFraction, itemScore);
    secEntry.maxFraction = addFractions(secEntry.maxFraction, itemPos);
    secEntry.timeMs += qTimeMs;
    bySection.set(snap.sectionId, secEntry);

    const topicKey = `${snap.subjectPool}::${snap.topic || 'general'}`;
    const topEntry = byTopic.get(topicKey) || {
      subjectPool: snap.subjectPool,
      topic: snap.topic || 'general',
      total: 0,
      attempted: 0,
      correct: 0,
      wrong: 0,
      skipped: 0,
      timeMs: 0,
    };
    topEntry.total += 1;
    if (outcome === 'correct') topEntry.correct += 1;
    else if (outcome === 'wrong') topEntry.wrong += 1;
    else topEntry.skipped += 1;
    if (countedAttempted) topEntry.attempted += 1;
    topEntry.timeMs += qTimeMs;
    byTopic.set(topicKey, topEntry);

    itemResults.push({
      id: qId,
      subjectPool: snap.subjectPool,
      sectionId: snap.sectionId,
      topic: snap.topic,
      difficulty: snap.difficulty,
      chosenIndex,
      rawSavedIndex: attempt.savedResponses?.[qId] ?? null,
      correctIndex: snap.correctIndex,
      outcome,
      itemScoreNumber: fractionToNumber(itemScore),
      itemScoreExact: formatFractionExact(itemScore),
      timeMs: qTimeMs,
      marked: Boolean(attempt.markedFlags?.[qId]),
    });
  }

  const netScoreFraction = subFractions(earnedPositive, deductedNegative);
  const totalQuestions = (attempt.questionOrder || []).length;
  const accuracyPct = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : null;

  const submittedAtMs = attempt.submittedAtMs || nowMs;
  const elapsedWallSec = Math.max(0, Math.round((submittedAtMs - (attempt.startedAtMs || submittedAtMs)) / 1000));
  const totalTrackedMs = itemResults.reduce((acc, r) => acc + r.timeMs, 0);
  const totalTimeSec = totalTrackedMs > 0 ? Math.round(totalTrackedMs / 1000) : elapsedWallSec;

  const sectionBreakdown = Array.from(bySection.values()).map((s) => ({
    ...s,
    scoreNumber: fractionToNumber(s.scoreFraction),
    scoreDisplay: formatFractionValue(s.scoreFraction),
    maxNumber: fractionToNumber(s.maxFraction),
    maxDisplay: formatFractionValue(s.maxFraction),
    accuracyPct: s.attempted > 0 ? Number(((s.correct / s.attempted) * 100).toFixed(1)) : null,
  }));

  const topicBreakdown = Array.from(byTopic.values()).map((tp) => ({
    ...tp,
    accuracyPct: tp.attempted > 0 ? Number(((tp.correct / tp.attempted) * 100).toFixed(1)) : null,
  }));

  // Weak topics derived strictly from actual mistakes or < 60% accuracy
  const weakTopics = topicBreakdown
    .filter((tp) => tp.wrong > 0 || (tp.accuracyPct !== null && tp.accuracyPct < 60))
    .sort((a, b) => b.wrong - a.wrong || (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100))
    .slice(0, 6);

  return {
    totalQuestions,
    attempted,
    correct,
    wrong,
    skipped,
    accuracyPct,
    accuracyDisplay: accuracyPct === null ? 'N/A (0 attempted)' : `${accuracyPct.toFixed(1)}%`,
    earnedPositiveFraction: earnedPositive,
    earnedPositiveDisplay: formatFractionValue(earnedPositive),
    deductedNegativeFraction: deductedNegative,
    deductedNegativeDisplay: formatFractionValue(deductedNegative),
    deductedNegativeExact: formatFractionExact(deductedNegative),
    netScoreFraction,
    netScoreNumber: fractionToNumber(netScoreFraction),
    netScoreDisplay: formatFractionValue(netScoreFraction),
    netScoreExact: formatFractionExact(netScoreFraction),
    maxScoreFraction: maxScore,
    maxScoreNumber: fractionToNumber(maxScore),
    maxScoreDisplay: formatFractionValue(maxScore),
    totalTimeSec,
    elapsedWallSec,
    sectionBreakdown,
    topicBreakdown,
    weakTopics,
    itemResults,
    wrongQuestionIds: itemResults.filter((r) => r.outcome === 'wrong').map((r) => r.id),
  };
}
