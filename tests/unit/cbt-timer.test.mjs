import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getQuestionStatus,
  getPaletteCounts,
  selectOption,
  clearCurrentResponse,
  saveAndNext,
  markForReviewAndNext,
  navigateToIndex,
  advanceLockedSection
} from '../../src/core/cbt-state.js';
import {
  computeDeadlineMs,
  getRemainingMs,
  isExpired,
  commitActiveQuestionTime,
  pauseQuestionTime,
  resumeQuestionTime
} from '../../src/core/timer.js';

function makeSession(count = 4, sectionalLock = false) {
  const questions = Array.from({ length: count }, (_, i) => ({
    id: `Q${i + 1}`,
    subjectId: i < 2 ? 'sec1' : 'sec2',
    subjectName: i < 2 ? 'Sec 1' : 'Sec 2'
  }));
  return {
    attemptId: 'att_1',
    status: 'in_progress',
    sectionalLock,
    activeSectionIndex: 0,
    sections: [
      { id: 'sec1', name: 'Sec 1', startIndex: 0, count: 2 },
      { id: 'sec2', name: 'Sec 2', startIndex: 2, count: 2 }
    ],
    questions,
    answers: new Array(count).fill(null),
    draftAnswers: new Array(count).fill(null),
    visited: [true, ...new Array(count - 1).fill(false)],
    marked: new Array(count).fill(false),
    timeSpentMs: new Array(count).fill(0),
    activeQuestionStartedAtMs: 1000,
    currentIndex: 0,
    lang: 'en',
    reachedEndPrompt: false
  };
}

test('all 5 mutually exclusive palette statuses sum to total question count', () => {
  let s = makeSession(5);
  // Q1: answered
  s = selectOption(s, 1, 2000);
  s = saveAndNext(s, 2000).session;
  // Q2: answered-marked
  s = selectOption(s, 2, 3000);
  s = markForReviewAndNext(s, 3000).session;
  // Q3: marked (unanswered)
  s = markForReviewAndNext(s, 4000).session;
  // Q4: current visited & unanswered -> not-answered
  // Q5: not-visited

  assert.equal(getQuestionStatus(s, 0), 'answered');
  assert.equal(getQuestionStatus(s, 1), 'answered-marked');
  assert.equal(getQuestionStatus(s, 2), 'marked');
  assert.equal(getQuestionStatus(s, 3), 'not-answered');
  assert.equal(getQuestionStatus(s, 4), 'not-visited');

  const counts = getPaletteCounts(s);
  const sum = Object.values(counts).reduce((a, b) => a + b, 0);
  assert.equal(sum, 5);
  assert.deepEqual(counts, {
    answered: 1,
    'answered-marked': 1,
    marked: 1,
    'not-answered': 1,
    'not-visited': 1
  });

  // Clear clears answer and review flag cleanly
  s = navigateToIndex(s, 1, 5000).session;
  s = clearCurrentResponse(s, 5000);
  assert.equal(getQuestionStatus(s, 1), 'not-answered');
});

test('does not wrap from last question back to Q1 and raises reachedEndPrompt', () => {
  let s = makeSession(2);
  s = navigateToIndex(s, 1, 2000).session;
  s = selectOption(s, 0, 3000);
  const res = saveAndNext(s, 3000);
  assert.equal(res.reachedEnd, true);
  assert.equal(res.session.currentIndex, 1);
  assert.equal(res.session.reachedEndPrompt, true);
});

test('sectional lock prevents jumping ahead without explicit advance and locks previous section', () => {
  let s = makeSession(4, true);
  const ahead = navigateToIndex(s, 2, 2000);
  assert.equal(ahead.blockedReason, 'section_locked_switch_required');

  s = advanceLockedSection(s, 1, 3000);
  assert.equal(s.activeSectionIndex, 1);
  assert.equal(s.currentIndex, 2);

  const back = navigateToIndex(s, 0, 4000);
  assert.equal(back.blockedReason, 'section_locked_previous');
});

test('deadline timer & per-question time tracker avoid double-counting when paused', () => {
  const deadline = computeDeadlineMs(10_000, 1); // 70_000
  assert.equal(getRemainingMs(deadline, 40_000), 30_000);
  assert.equal(isExpired(deadline, 70_000), true);

  let s = makeSession(2);
  s.activeQuestionStartedAtMs = 1000;
  s = pauseQuestionTime(s, 6000); // +5000ms on Q1
  assert.equal(s.timeSpentMs[0], 5000);
  assert.equal(s.activeQuestionStartedAtMs, null);

  // While paused (e.g. tab inactive 30s), committing must NOT add paused time!
  s = commitActiveQuestionTime(s, 36000);
  assert.equal(s.timeSpentMs[0], 5000);

  s = resumeQuestionTime(s, 36000);
  s = navigateToIndex(s, 1, 38000).session; // +2000ms on Q1
  assert.equal(s.timeSpentMs[0], 7000);
});
