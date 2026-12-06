import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreAttempt, toFraction, fractionToNumber } from '../../src/core/scoring.js';

const sampleQuestions = [
  { id: 'Q1', subjectId: 'quant', subjectName: 'Quant', subjectPool: 'quant', topic: 'percentage', correctIndex: 0 },
  { id: 'Q2', subjectId: 'quant', subjectName: 'Quant', subjectPool: 'quant', topic: 'profit_loss', correctIndex: 1 },
  { id: 'Q3', subjectId: 'reasoning', subjectName: 'Reasoning', subjectPool: 'reasoning', topic: 'series', correctIndex: 2 },
  { id: 'Q4', subjectId: 'ga', subjectName: 'GA', subjectPool: 'ga', topic: 'polity', correctIndex: 3 }
];

test('exact 1/3 negative marking: 3 wrong at +1 / -1/3 equals exact -1 (not -0.99)', () => {
  const result = scoreAttempt({
    questions: sampleQuestions.slice(0, 3),
    answers: [1, 0, 0], // all 3 wrong
    marked: [false, false, false],
    timeSpentMs: [1000, 2000, 3000],
    positiveMarks: { numerator: 1, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 3 }
  });

  assert.equal(result.score, -1);
  assert.equal(result.scoreExact, '-1');
  assert.equal(result.negativeDeduction, 1);
  assert.equal(result.incorrect, 3);
  assert.equal(result.correct, 0);
  assert.equal(result.accuracy, 0);
});

test('legacy 0.33 float negativeMarks converts cleanly to exact 1/3', () => {
  const frac = toFraction(0.33);
  assert.deepEqual(frac, { numerator: 1, denominator: 3 });
  assert.equal(fractionToNumber({ numerator: -3, denominator: 3 }), -1);
});

test('zero attempts returns 0 score, 0% accuracy consistently, and full skipped count', () => {
  const result = scoreAttempt({
    questions: sampleQuestions,
    answers: [null, null, null, null],
    marked: [false, false, false, false],
    timeSpentMs: [500, 0, 0, 0],
    positiveMarks: { numerator: 2, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 2 }
  });

  assert.equal(result.attempted, 0);
  assert.equal(result.skipped, 4);
  assert.equal(result.score, 0);
  assert.equal(result.maxScore, 8);
  assert.equal(result.accuracy, 0);
  assert.equal(result.accuracyLabel, '0%');
});

test('all correct and answered+marked policy behavior', () => {
  const resCounted = scoreAttempt({
    questions: sampleQuestions,
    answers: [0, 1, 2, 3],
    marked: [true, false, false, false],
    timeSpentMs: [1000, 1000, 1000, 1000],
    positiveMarks: { numerator: 2, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 2 },
    answeredMarkedCountsAsAttempted: true
  });
  assert.equal(resCounted.correct, 4);
  assert.equal(resCounted.score, 8);
  assert.equal(resCounted.accuracy, 100);

  const resNotCounted = scoreAttempt({
    questions: sampleQuestions,
    answers: [0, 1, 2, 3],
    marked: [true, false, false, false],
    timeSpentMs: [1000, 1000, 1000, 1000],
    positiveMarks: { numerator: 2, denominator: 1 },
    negativeMarks: { numerator: 1, denominator: 2 },
    answeredMarkedCountsAsAttempted: false
  });
  assert.equal(resNotCounted.correct, 3);
  assert.equal(resNotCounted.skipped, 1);
  assert.equal(resNotCounted.score, 6);
});
