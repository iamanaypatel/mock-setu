import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_EXAM_CATALOG, findExamInCatalog } from '../../src/core/catalog.js';
import { QUESTION_BANK_V2_BUNDLE, PRACTICE_BLUEPRINTS_BUNDLE } from '../../src/data/seed-v2.js';
import {
  buildExamTestPlan,
  buildBlueprintTestPlan,
  applyOptionOrderToQuestion
} from '../../src/core/test-builder.js';

const V1_EXAM_IDS = [
  'ssc_cgl',
  'ssc_chsl',
  'ssc_gd',
  'ssc_cpo',
  'ibps_po',
  'sbi_clerk',
  'rrb_ntpc',
  'rrb_group_d'
];

test('preserves all 8 V1 exam IDs and allows blueprint/quota inspection', () => {
  for (const id of V1_EXAM_IDS) {
    const found = findExamInCatalog(BASE_EXAM_CATALOG, id);
    assert.ok(found, `Missing preserved exam ID: ${id}`);
  }
});

test('enforces exact section quota and refuses full mock when bank has shortfall', () => {
  const cpo = findExamInCatalog(BASE_EXAM_CATALOG, 'ssc_cpo').exam;
  // SSC CPO requires 50 per section (200 total), starter bank has 30 quant / 30 reasoning / 40 ga / 25 english
  const strictRes = buildExamTestPlan({
    exam: cpo,
    selectedSubjectIds: cpo.subjects.map((s) => s.id),
    allQuestions: QUESTION_BANK_V2_BUNDLE.questions,
    enforceExactQuota: true,
    includePendingReview: true
  });

  assert.equal(strictRes.ok, false);
  assert.equal(strictRes.reason, 'insufficient_quota');
  assert.equal(strictRes.quotaReport.canMeetAllQuotas, false);

  // Shorter practice fallback explicitly works with available deduplicated questions
  const shorterRes = buildExamTestPlan({
    exam: cpo,
    selectedSubjectIds: cpo.subjects.map((s) => s.id),
    allQuestions: QUESTION_BANK_V2_BUNDLE.questions,
    mode: 'shorter_practice',
    enforceExactQuota: false,
    includePendingReview: true
  });
  assert.equal(shorterRes.ok, true);
  assert.equal(shorterRes.plan.questions.length, 125); // 30+40+30+25
  const ids = shorterRes.plan.questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('SSC CGL full mock meets exact 100-question quota using V2 starter bank', () => {
  const cgl = findExamInCatalog(BASE_EXAM_CATALOG, 'ssc_cgl').exam;
  const res = buildExamTestPlan({
    exam: cgl,
    selectedSubjectIds: cgl.subjects.map((s) => s.id),
    allQuestions: QUESTION_BANK_V2_BUNDLE.questions,
    enforceExactQuota: true,
    includePendingReview: true,
    seed: 42
  });
  assert.equal(res.ok, true);
  assert.equal(res.plan.questions.length, 100);
  const ids = res.plan.questions.map((q) => q.id);
  assert.equal(new Set(ids).size, 100);
});

test('all 4 supplied practice blueprints assemble cleanly with zero duplicate IDs and preserve order', () => {
  for (const bp of PRACTICE_BLUEPRINTS_BUNDLE.tests) {
    const built = buildBlueprintTestPlan({
      blueprint: bp,
      allQuestions: QUESTION_BANK_V2_BUNDLE.questions,
      includePendingReview: true
    });
    assert.equal(built.ok, true, `Failed blueprint ${bp.slug}`);
    assert.equal(built.plan.questions.length, bp.totalQuestions);
    const ids = built.plan.questions.map((q) => q.id);
    assert.equal(new Set(ids).size, bp.totalQuestions);
    // Exact order matches section questionIds
    const expectedIds = bp.sections.flatMap((s) => s.questionIds);
    assert.deepEqual(ids, expectedIds);
  }
});

test('option permutation keeps EN/HI aligned and remaps correctIndex accurately', () => {
  const q = {
    id: 'T1',
    options_en: ['Alpha', 'Beta', 'Gamma', 'Delta'],
    options_hi: ['अल्फा', 'बीटा', 'गामा', 'डेल्टा'],
    correctIndex: 2 // Gamma / गामा
  };
  const permuted = applyOptionOrderToQuestion(q, [3, 2, 0, 1]);
  assert.equal(permuted.options_en[permuted.correctIndex], 'Gamma');
  assert.equal(permuted.options_hi[permuted.correctIndex], 'गामा');
});
