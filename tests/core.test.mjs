import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { PALETTE_STATES, STORAGE_KEYS } from '../public/js/config.js';
import { addFractions, formatFractionExact, mulFractionInt, subFractions } from '../public/js/utils/fraction.js';
import { shuffleOptionsAligned } from '../public/js/utils/prng.js';
import { escapeHtml } from '../public/js/utils/dom.js';
import { pickLocalized, pickLocalizedOptions } from '../public/js/utils/i18n.js';
import { LocalRepository } from '../public/js/data/repository.js';
import { initializeAppData } from '../public/js/data/seedLoader.js';
import { previewImportBatch, validateQuestion } from '../public/js/data/validation.js';
import { runV1MigrationIfNeeded } from '../public/js/data/migration.js';
import { buildExamMockAttempt, buildFixedBlueprintAttempt, buildFlexibleAttempt, buildRetakeAttempt } from '../public/js/engine/testBuilder.js';
import { CbtSession, getPaletteSummary } from '../public/js/engine/cbtSession.js';
import { scoreAttempt } from '../public/js/engine/scoring.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const starterManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/starter_manifest.json'), 'utf8'));
const catalogConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/catalog_config.json'), 'utf8'));
const contentV2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/question_bank_v2.json'), 'utf8'));
const legacyQuant = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/legacy_imports/quant.json'), 'utf8'));

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    keys: () => Array.from(map.keys()),
  };
}

async function setupSeededEnv(initialStorage = {}) {
  const storage = createMemoryStorage(initialStorage);
  const repo = await LocalRepository.create({ forceMemory: true, storage });
  const { catalog, migrationResult } = await initializeAppData(repo, {
    catalogConfig,
    starterManifest,
    storage,
  });
  return { repo, catalog, storage, migrationResult };
}

test('Exact rational scoring: 3 wrong at +1/-1/3 equals -1 exactly and zero attempts handled cleanly', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const bp = await repo.getBlueprint('rrb-ntpc-style-practice-01');
  const allQ = await repo.getAllQuestions();
  const built = buildFixedBlueprintAttempt({ blueprint: bp, allQuestions: allQ, catalog });
  assert.equal(built.ok, true);

  // Zero attempts
  const zeroRes = scoreAttempt(built.attempt);
  assert.equal(zeroRes.attempted, 0);
  assert.equal(zeroRes.netScoreNumber, 0);
  assert.equal(zeroRes.accuracyDisplay, 'N/A (0 attempted)');

  // 1 correct + 3 wrong at +1 / -1/3 => exact 0!
  const qIds = built.attempt.questionOrder;
  const q0 = built.attempt.questionSnapshots[qIds[0]];
  built.attempt.savedResponses[qIds[0]] = q0.correctIndex; // +1

  for (let i = 1; i <= 3; i += 1) {
    const qi = built.attempt.questionSnapshots[qIds[i]];
    built.attempt.savedResponses[qIds[i]] = (qi.correctIndex + 1) % 4; // wrong (-1/3 each)
  }

  const res = scoreAttempt(built.attempt);
  assert.equal(res.correct, 1);
  assert.equal(res.wrong, 3);
  assert.equal(res.deductedNegativeExact, '1');
  assert.equal(res.netScoreNumber, 0);
  assert.equal(res.netScoreDisplay, '0');

  // Verify pure rational helper directly too
  const f = subFractions({ numerator: 1, denominator: 1 }, mulFractionInt({ numerator: 1, denominator: 3 }, 3));
  assert.equal(formatFractionExact(f), '0');
  assert.equal(formatFractionExact(addFractions({ numerator: 2, denominator: 3 }, { numerator: 1, denominator: 3 })), '1');
});

test('All 8 core catalog paths: exact quota enforcement & insufficient bank shorter fallback', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const allQ = await repo.getAllQuestions();

  // Core IDs that MUST meet full quota in starter bank: rrb_ntpc (30/30/40), ssc_cgl (25*4), ssc_chsl (25*4), ssc_gd (20*4)
  for (const id of ['ssc_cgl', 'ssc_chsl', 'ssc_gd', 'rrb_ntpc']) {
    const exam = catalog.getExam(id);
    assert.ok(exam, `Missing exam ${id}`);
    const full = buildExamMockAttempt({ exam, allQuestions: allQ, catalog, includePendingReview: true });
    assert.equal(full.ok, true, `${id} full mock should meet quota`);
    const uniqueIds = new Set(full.attempt.questionOrder);
    assert.equal(uniqueIds.size, full.attempt.questionOrder.length, `${id} must have zero duplicate questions`);
  }

  // Core IDs whose full quota exceeds starter bank: ssc_cpo (50*4), ibps_po (30/35/35), sbi_clerk (30/35/35), rrb_group_d (25 sci)
  for (const id of ['ssc_cpo', 'ibps_po', 'sbi_clerk', 'rrb_group_d']) {
    const exam = catalog.getExam(id);
    assert.ok(exam, `Missing exam ${id}`);
    const full = buildExamMockAttempt({ exam, allQuestions: allQ, catalog, includePendingReview: true, allowShorterPractice: false });
    assert.equal(full.ok, false, `${id} full mock must refuse start when bank is short`);
    assert.equal(full.reason, 'insufficient_quota');

    const shorter = buildExamMockAttempt({ exam, allQuestions: allQ, catalog, includePendingReview: true, allowShorterPractice: true });
    assert.equal(shorter.ok, true, `${id} shorter practice fallback must work`);
    assert.equal(shorter.attempt.mode, 'shorter_practice');
  }
});

test('Language policy & bilingual switching: english_only stays English when UI is Hindi', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const exam = catalog.getExam('ssc_cgl');
  const allQ = await repo.getAllQuestions();
  const built = buildExamMockAttempt({ exam, allQuestions: allQ, catalog });
  assert.equal(built.ok, true);

  const engSnap = Object.values(built.attempt.questionSnapshots).find((s) => s.subjectPool === 'english');
  const quantSnap = Object.values(built.attempt.questionSnapshots).find((s) => s.subjectPool === 'quant');

  assert.equal(engSnap.languagePolicy, 'english_only');
  assert.equal(pickLocalized(engSnap, 'question', 'hi', engSnap.languagePolicy).effectiveLang, 'en');
  assert.equal(pickLocalizedOptions(engSnap, 'hi', engSnap.languagePolicy).effectiveLang, 'en');
  assert.equal(pickLocalized(quantSnap, 'question', 'hi', quantSnap.languagePolicy).effectiveLang, 'hi');
});

test('CBT Engine: 5 palette states, draft preservation, last question non-wrap, section lock, timer expiry & idempotent submit', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const allQ = await repo.getAllQuestions();
  const exam = catalog.getExam('ibps_po'); // Has sectionalLock: true
  const built = buildExamMockAttempt({ exam, allQuestions: allQ, catalog, allowShorterPractice: false });
  // Build a 6-question sectional-locked attempt to test boundaries cleanly
  const flex = buildFlexibleAttempt({
    mode: 'custom_test',
    title_en: 'CBT Flow Test',
    allQuestions: allQ,
    catalog,
    subjectPools: ['quant'],
    count: 5,
    isTimed: true,
    durationMin: 10,
    positiveMarks: 1,
    negativeMarks: { numerator: 1, denominator: 3 },
  });
  assert.equal(flex.ok, true);
  await repo.saveAttempt(flex.attempt);

  const session = new CbtSession(flex.attempt, { repo });

  // Q0: set draft then navigate to Q1 via goToQuestion (draft must NOT be lost!)
  await session.setDraftOption(2);
  assert.equal(session.hasUnsavedDraft(flex.attempt.questionOrder[0]), true);
  await session.goToQuestion(1);
  // Returning to Q0 still shows draft 2
  assert.equal(session.getSelectedOptionForDisplay(flex.attempt.questionOrder[0]), 2);

  // Q0: Save & Next -> answered (moves to Q1)
  await session.goToQuestion(0);
  await session.saveAndNext();
  // Q1: Mark for Review & Next without answer -> marked (moves to Q2)
  await session.markForReviewAndNext();
  // Q2: Choose option 1 + Mark for Review & Next -> answered_marked (moves to Q3)
  await session.setDraftOption(1);
  await session.markForReviewAndNext();
  // Q3 is now visited/not_answered; Q4 is still not_visited!

  const summary = getPaletteSummary(session.attempt);
  assert.equal(summary[PALETTE_STATES.ANSWERED], 1);
  assert.equal(summary[PALETTE_STATES.MARKED], 1);
  assert.equal(summary[PALETTE_STATES.ANSWERED_MARKED], 1);
  assert.equal(summary[PALETTE_STATES.NOT_ANSWERED], 1);
  assert.equal(summary[PALETTE_STATES.NOT_VISITED], 1);
  const sumAll =
    summary[PALETTE_STATES.ANSWERED] +
    summary[PALETTE_STATES.MARKED] +
    summary[PALETTE_STATES.ANSWERED_MARKED] +
    summary[PALETTE_STATES.NOT_ANSWERED] +
    summary[PALETTE_STATES.NOT_VISITED];
  assert.equal(sumAll, 5);

  // Navigate to final question (index 4) and saveAndNext -> MUST NOT wrap to 0!
  await session.goToQuestion(4);
  const endNav = await session.saveAndNext();
  assert.equal(endNav.atEnd, true);
  assert.equal(session.attempt.currentIndex, 4);

  // Simulate refresh recovery from repository
  session.destroy();
  const reloaded = await repo.getAttempt(session.attempt.id);
  const restoredSession = new CbtSession(reloaded, { repo });
  assert.equal(restoredSession.attempt.currentIndex, 4);
  assert.equal(restoredSession.attempt.savedResponses[reloaded.questionOrder[0]], 2);

  // Simulate timer expiration & duplicate submit idempotency
  const expiredAt = restoredSession.attempt.deadlineMs + 5000;
  const sub1 = await restoredSession.checkExpiration(expiredAt);
  assert.ok(sub1);
  assert.equal(sub1.status, 'submitted');
  const firstScore = sub1.result.netScoreDisplay;

  // Trying to edit or re-submit after submission is a no-op
  const editAfter = await restoredSession.setDraftOption(0);
  assert.equal(editAfter, false);
  const sub2 = await restoredSession.submit('manual', expiredAt + 1000);
  assert.equal(sub2.result.netScoreDisplay, firstScore);

  // Test sectionalLock on a 2-section attempt
  const lockedAttempt = {
    ...flex.attempt,
    id: 'locked_test',
    status: 'in_progress',
    sectionalLock: true,
    sections: [
      { sectionId: 's1', subjectPool: 'quant', title_en: 'S1', title_hi: 'S1', startIndex: 0, endIndex: 2, count: 3 },
      { sectionId: 's2', subjectPool: 'quant', title_en: 'S2', title_hi: 'S2', startIndex: 3, endIndex: 4, count: 2 },
    ],
  };
  const lockSession = new CbtSession(lockedAttempt);
  const jumpDenied = await lockSession.goToQuestion(3);
  assert.equal(jumpDenied.moved, false);
  assert.equal(jumpDenied.reason, 'section_locked');
  await lockSession.advanceLockedSection();
  assert.equal(lockSession.attempt.activeSectionIndex, 1);
  assert.equal(lockSession.attempt.currentIndex, 3);
  lockSession.destroy();
  assert.ok(exam); // Ensure exam variable tested above
});

test('Retake preserves original configured duration & option shuffle preserves answer mapping', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const bp = await repo.getBlueprint('home-science-mini-01');
  const allQ = await repo.getAllQuestions();
  const built = buildFixedBlueprintAttempt({ blueprint: bp, allQuestions: allQ, catalog });
  assert.equal(built.attempt.configuredDurationMin, 25);

  const retakeDefault = buildRetakeAttempt(built.attempt);
  assert.equal(retakeDefault.attempt.configuredDurationMin, 25);
  assert.deepEqual(retakeDefault.attempt.questionOrder, built.attempt.questionOrder);

  const retakeCustom = buildRetakeAttempt(built.attempt, { customDurationMin: 40 });
  assert.equal(retakeCustom.attempt.configuredDurationMin, 40);

  // Option shuffling test
  const sample = allQ[0];
  const expectedTextEn = sample.options_en[sample.correctIndex];
  const expectedTextHi = sample.options_hi[sample.correctIndex];
  const shuffled = shuffleOptionsAligned(sample.options_en, sample.options_hi, sample.correctIndex, 'seed-abc-123');
  assert.equal(shuffled.options_en[shuffled.correctIndex], expectedTextEn);
  assert.equal(shuffled.options_hi[shuffled.correctIndex], expectedTextHi);
});

test('V1 bank migration preserves data non-destructively with backup and idempotency', async () => {
  const v1Payload = {
    ssc_cgl: {
      quantitative_aptitude: [
        {
          question_en: '  Custom V1 math question: 7 + 8 = ?  ',
          question_hi: '7 + 8 कितना होता है?',
          options_en: ['13', '14', '15', '16'],
          options_hi: ['13', '14', '15', '16'],
          correctIndex: 2,
        },
      ],
    },
  };

  const { repo, catalog, storage, migrationResult } = await setupSeededEnv({
    [STORAGE_KEYS.V1_BANK]: JSON.stringify(v1Payload),
  });

  assert.equal(migrationResult.migrated, true);
  assert.equal(migrationResult.importedCount, 1);
  assert.ok(migrationResult.backupKey);
  assert.ok(storage.getItem(STORAGE_KEYS.V1_BANK), 'Original V1 key must NEVER be cleared');
  assert.equal(storage.getItem(migrationResult.backupKey), JSON.stringify(v1Payload));

  // Idempotent re-run must not duplicate
  const secondRun = await runV1MigrationIfNeeded({ repo, catalog, storage });
  assert.equal(secondRun.alreadyMigrated, true);
  assert.equal(secondRun.importedCount, 0);
});

test('Import validation, duplicate detection, whitespace/fractional index, XSS rejection/escaping & rollback', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const existing = await repo.getAllQuestions();

  // Duplicate starter bundle must skip all 165 items
  const dupPreview = previewImportBatch(contentV2, existing, { poolResolver: (p) => catalog.resolveSubjectPool(p) });
  assert.equal(dupPreview.ok, true);
  assert.equal(dupPreview.validQuestions.length, 0);
  assert.equal(dupPreview.duplicates.length, 165);

  // Invalid rows: fractional correctIndex, whitespace option, XSS payload
  const badRows = [
    {
      id: 'BAD-FRAC',
      subjectPool: 'quant',
      question_en: '2+2?',
      options_en: ['1', '2', '3', '4'],
      correctIndex: 1.5,
    },
    {
      id: 'BAD-OPT',
      subjectPool: 'quant',
      question_en: '3+3?',
      options_en: ['6', '   ', '8', '9'],
      correctIndex: 0,
    },
    {
      id: 'BAD-XSS',
      subjectPool: 'quant',
      question_en: '<script>alert(1)</script> malicious?',
      options_en: ['a', 'b', 'c', 'd'],
      correctIndex: 0,
    },
    {
      id: 'GOOD-NEW-1',
      subjectPool: 'quant',
      question_en: '  What is 9 x 9?  ',
      options_en: [' 72 ', ' 81 ', ' 90 ', ' 99 '],
      correctIndex: 1,
      explanation_en: '9 * 9 = 81.',
    },
  ];

  const badPreview = previewImportBatch(badRows, existing, { poolResolver: (p) => catalog.resolveSubjectPool(p) });
  assert.equal(badPreview.errors.length, 3);
  assert.equal(badPreview.validQuestions.length, 1);
  assert.equal(badPreview.validQuestions[0].question_en, 'What is 9 x 9?');
  assert.deepEqual(badPreview.validQuestions[0].options_en, ['72', '81', '90', '99']);

  // Import & Rollback
  await repo.upsertQuestions(badPreview.validQuestions, { batchLabel: 'test_batch', recordUndo: true });
  assert.ok(await repo.getQuestionById('GOOD-NEW-1'));
  const rolled = await repo.rollbackLastImport();
  assert.equal(rolled.rolledBack, 1);
  assert.equal(await repo.getQuestionById('GOOD-NEW-1'), null);

  // Legacy array import with targetPool
  const legPreview = previewImportBatch(
    [{ question_en: 'Unique legacy test Q?', options_en: ['A1', 'B1', 'C1', 'D1'], correctIndex: 2 }],
    existing,
    { targetPool: 'quant', formatHint: 'legacy_array' }
  );
  assert.equal(legPreview.validQuestions.length, 1);
  assert.equal(legPreview.validQuestions[0].origin, 'legacy_import');

  // Legacy starter file duplicate check against starter bank
  const legDup = previewImportBatch(legacyQuant, existing, { targetPool: 'quant', formatHint: 'legacy_array' });
  assert.equal(legDup.duplicates.length, 30);

  // Verify escapeHtml neutralizes XSS strings cleanly
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');

  // Verify validator rejects invalid schema directly
  const fracCheck = validateQuestion({ subjectPool: 'quant', question_en: 'X', options_en: ['a', 'b', 'c', 'd'], correctIndex: 2.2 });
  assert.equal(fracCheck.ok, false);
});

test('Historical attempt immutability: editing/archiving question in repo does not alter submitted attempt snapshot', async () => {
  const { repo, catalog } = await setupSeededEnv();
  const allQ = await repo.getAllQuestions();
  const built = buildFlexibleAttempt({
    mode: 'topic_practice',
    title_en: 'Immutability Test',
    allQuestions: allQ,
    catalog,
    subjectPools: ['quant'],
    count: 2,
  });
  const qId = built.attempt.questionOrder[0];
  const originalStem = built.attempt.questionSnapshots[qId].question_en;

  const session = new CbtSession(built.attempt, { repo });
  await session.setDraftOption(built.attempt.questionSnapshots[qId].correctIndex);
  await session.saveAndNext();
  await session.submit('manual');

  // Admin edits & archives that question in repository
  const storedQ = await repo.getQuestionById(qId);
  await repo.saveQuestion({
    ...storedQ,
    question_en: 'COMPLETELY MODIFIED QUESTION STEM',
    correctIndex: (storedQ.correctIndex + 1) % 4,
    reviewStatus: 'archived',
  });

  // Historical submitted attempt retains original stem & original score
  const savedAttempt = await repo.getAttempt(built.attempt.id);
  assert.equal(savedAttempt.questionSnapshots[qId].question_en, originalStem);
  assert.equal(savedAttempt.result.correct, 1);
});
