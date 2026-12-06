import test from 'node:test';
import assert from 'node:assert/strict';
import { getAppConfig } from '../../src/config.js';
import { LocalRepository } from '../../src/repositories/local-repository.js';
import { scoreAttempt } from '../../src/core/scoring.js';

class MockStorage {
  constructor(initial = {}) {
    this.store = new Map(Object.entries(initial));
  }
  getItem(k) {
    return this.store.has(k) ? this.store.get(k) : null;
  }
  setItem(k, v) {
    this.store.set(k, String(v));
  }
  removeItem(k) {
    this.store.delete(k);
  }
}

test('LocalRepository migrates V1 bank non-destructively, seeds 165 V2 questions, and freezes attempt snapshots', async () => {
  const v1Sample = {
    ssc_cgl: {
      quant: [
        {
          id: 'user_v1_edit',
          question_en: 'V1 User Edited Question',
          question_hi: 'V1 संपादित प्रश्न',
          options_en: ['A1', 'B1', 'C1', 'D1'],
          options_hi: ['क1', 'ख1', 'ग1', 'घ1'],
          correctIndex: 2
        }
      ]
    }
  };

  const storage = new MockStorage({
    mock_setu_question_bank_v1: JSON.stringify(v1Sample)
  });

  const cfg = getAppConfig();
  const repo = new LocalRepository(cfg, { indexedDBImpl: null, storageImpl: storage });
  await repo.init();

  // V1 original untouched + backup saved
  assert.ok(storage.getItem('mock_setu_question_bank_v1'));
  assert.ok(storage.getItem('mock_setu_v1_backup'));

  const questions = await repo.getAllQuestions();
  assert.equal(questions.length, 166); // 165 V2 + 1 migrated V1 user question
  const bps = await repo.getBlueprints();
  assert.equal(bps.length, 4);

  // Save an attempt using MS-0001, then edit MS-0001 in admin -> saved attempt must remain immutable!
  const ms1 = await repo.getQuestionById('MS-0001');
  const attempt = {
    attemptId: 'att_immutable_test',
    title: 'Snapshot Test',
    startedAtMs: 1000,
    submittedAtMs: 5000,
    questions: [structuredClone(ms1)],
    answers: [ms1.correctIndex],
    marked: [false],
    visited: [true],
    timeSpentMs: [4000],
    scoring: scoreAttempt({
      questions: [ms1],
      answers: [ms1.correctIndex],
      marked: [false],
      timeSpentMs: [4000],
      positiveMarks: 2,
      negativeMarks: 0.5
    })
  };
  await repo.saveCompletedAttempt(attempt);

  // Admin edits MS-0001 and changes correctIndex and text
  await repo.saveQuestion({
    ...ms1,
    question_en: 'Completely Changed Question Text',
    correctIndex: (ms1.correctIndex + 1) % 4
  });

  const savedAttempt = await repo.getAttemptById('att_immutable_test');
  assert.equal(savedAttempt.questions[0].question_en, ms1.question_en);
  assert.equal(savedAttempt.questions[0].correctIndex, ms1.correctIndex);
  assert.equal(savedAttempt.scoring.score, 2);
});
