import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EXAM_PATTERNS } from '../../src/lib/examPatterns.js';
import { auditPhase2BInventory, auditQuestionSet, detectNearDuplicates } from '../../src/lib/qualityAudit.js';
import { computeQuestionFingerprint, validateQuestionInput } from '../../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const LEGACY_BATCH_DIR = path.join(ROOT, 'content/private-imports/batches');
const PHASE2B_DIR = path.join(ROOT, 'content/phase-2b');
const BP_DIR = path.join(PHASE2B_DIR, 'blueprints');

const starter = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8')).questions || [];
const batchFiles = fs.readdirSync(PHASE2B_DIR).filter((f) => /^batch-\d+\.json$/.test(f)).sort();
const batches = batchFiles.map((f) => ({
  file: f,
  data: JSON.parse(fs.readFileSync(path.join(PHASE2B_DIR, f), 'utf8')),
}));
const newQuestions = batches.flatMap((b) => b.data.questions || []);

const loadTests = (file) => JSON.parse(fs.readFileSync(path.join(BP_DIR, file), 'utf8')).tests || [];
const fullMocks = loadTests('full_mocks.json');
const sectionals = loadTests('sectional_tests.json');
const topicTests = loadTests('topic_tests.json');
const pyqRefs = JSON.parse(fs.readFileSync(path.join(PHASE2B_DIR, 'pyq_resources.json'), 'utf8')).resources || [];

test('Phase 2B Content Batches enforce <= 50 cap, zero collisions, and exact cumulative targets', () => {
  assert.equal(batches.length, 8, 'Expected 8 sequential Phase 2B batches');
  for (const b of batches) {
    const qs = b.data.questions || [];
    assert.ok(qs.length > 0 && qs.length <= 50, `${b.file} count (${qs.length}) must be 1..50`);
    for (const q of qs) {
      assert.equal(q.reviewStatus, 'pending_review', `${q.id} must remain pending_review`);
      assert.equal(q.origin, 'original_practice', `${q.id} must never be tagged official_pyq`);
      assert.ok(q.formula_en && q.formula_hi, `${q.id} missing bilingual formula/principle`);
      assert.ok(q.shortcut_en && q.shortcut_hi, `${q.id} missing bilingual shortcut/strategy`);
      assert.ok(q.common_mistakes_en && q.common_mistakes_hi, `${q.id} missing bilingual common mistake note`);
    }
  }

  // Zero fingerprint or ID overlap with the 10,000 legacy private-import archive
  const archiveIds = new Set();
  const archiveFps = new Set();
  for (const lf of fs.readdirSync(LEGACY_BATCH_DIR).filter((n) => /^batch-\d+\.json$/.test(n))) {
    const rows = JSON.parse(fs.readFileSync(path.join(LEGACY_BATCH_DIR, lf), 'utf8')).questions || [];
    for (const q of rows) {
      const c = validateQuestionInput(q);
      if (c.ok) {
        archiveIds.add(c.question.id);
        archiveFps.add(computeQuestionFingerprint(c.question));
      }
    }
  }
  for (const q of newQuestions) {
    const c = validateQuestionInput(q);
    assert.equal(c.ok, true, `${q.id} failed validation: ${(c.errors || []).join(', ')}`);
    assert.equal(archiveIds.has(c.question.id), false, `${q.id} collided with legacy archive ID`);
    assert.equal(archiveFps.has(computeQuestionFingerprint(c.question)), false, `${q.id} collided with legacy archive fingerprint`);
  }

  const inv = auditPhase2BInventory({
    starterQuestions: starter,
    newQuestions,
    fullMocks,
    sectionals,
    topicTests,
    examPatternsMap: new Map(EXAM_PATTERNS.map((e) => [e.id, e])),
  });

  assert.equal(inv.starterCount, 165);
  assert.equal(inv.newCount, 370);
  assert.equal(inv.uniqueCumulativeCount, 535);
  assert.deepEqual(inv.questionIssues, []);
  assert.deepEqual(inv.nearDuplicates, []);
  assert.deepEqual(inv.blueprintAudit.issues, []);

  // Subject quotas (baseline 500 + 35 Home Science pattern extension)
  assert.equal(inv.bySubject.quant, 100);
  assert.equal(inv.bySubject.reasoning, 90);
  assert.equal(inv.bySubject.ga, 60);
  assert.equal(inv.bySubject.science, 50);
  assert.equal(inv.bySubject.english, 50);
  assert.equal(inv.bySubject.hindi, 30);
  assert.equal(inv.bySubject.computer, 30);
  assert.equal(inv.bySubject.home_science, 125);

  // Core 500 (starter + batch-001..007) difficulty precision check: 150 easy, 250 medium, 100 hard
  const core7 = [...starter, ...batches.slice(0, 7).flatMap((b) => b.data.questions || [])];
  const coreDiff = core7.reduce((a, q) => { a[q.difficulty] = (a[q.difficulty] || 0) + 1; return a; }, {});
  assert.equal(coreDiff.easy, 150);
  assert.equal(coreDiff.medium, 250);
  assert.equal(coreDiff.hard, 100);

  // Balanced correctIndex spread across A/B/C/D (~25% each)
  for (const idx of [0, 1, 2, 3]) {
    assert.ok(inv.answerDistribution[idx] >= 115 && inv.answerDistribution[idx] <= 155, `Answer slot ${idx} unbalanced: ${inv.answerDistribution[idx]}`);
  }
});

test('Phase 2B Language Purity: Hindi uses Devanagari options; English keeps pure English options', () => {
  const devanagariRe = /[\u0900-\u097F]/;
  for (const q of newQuestions) {
    if (q.subjectPool === 'hindi') {
      assert.ok(devanagariRe.test(q.question_hi || q.question_en), `Hindi item ${q.id} missing Devanagari stem`);
      for (const opt of q.options_hi || []) {
        assert.ok(devanagariRe.test(opt), `Hindi item ${q.id} option missing Devanagari: ${opt}`);
      }
    }
    if (q.subjectPool === 'english') {
      assert.equal(q.options_en.length, 4);
      for (const opt of q.options_en) {
        assert.equal(devanagariRe.test(opt), false, `English item ${q.id} leaked Devanagari into English options`);
      }
    }
  }
});

test('Phase 2B Mock, Sectional, Topic Blueprints & PYQ References obey structural & review integrity', () => {
  assert.equal(fullMocks.length, 3);
  assert.equal(sectionals.length, 15);
  assert.equal(topicTests.length, 30);

  const combinedMap = new Map([...starter, ...newQuestions].map((q) => [q.id, q]));

  // Check exact Full Mock patterns and positive/negative marking math
  const ssc = fullMocks.find((m) => m.slug === 'ssc-cgl-full-mock-01');
  const rrb = fullMocks.find((m) => m.slug === 'rrb-ntpc-full-mock-01');
  const tgt = fullMocks.find((m) => m.slug === 'up-tgt-home-science-full-mock-01');
  assert.ok(ssc && rrb && tgt);
  assert.equal(ssc.durationMin, 60);
  assert.deepEqual(ssc.positiveMarks, { numerator: 2, denominator: 1 });
  assert.deepEqual(ssc.negativeMarks, { numerator: 1, denominator: 2 });
  assert.equal(rrb.durationMin, 90);
  assert.deepEqual(rrb.negativeMarks, { numerator: 1, denominator: 3 });
  assert.equal(tgt.durationMin, 120);
  assert.deepEqual(tgt.positiveMarks, { numerator: 4, denominator: 1 });
  assert.deepEqual(tgt.negativeMarks, { numerator: 0, denominator: 1 });

  // Zero intra-subject duplicate questions across each subject's Sectional Test series
  const seenPerSubjectSectional = new Map();
  for (const secTest of sectionals) {
    assert.equal(secTest.reviewStatus, 'pending_review');
    assert.equal(secTest.sections.length, 1);
    const pool = secTest.sections[0].subjectPool;
    if (!seenPerSubjectSectional.has(pool)) seenPerSubjectSectional.set(pool, new Set());
    const usedSet = seenPerSubjectSectional.get(pool);
    for (const qid of secTest.sections[0].questionIds) {
      assert.equal(usedSet.has(qid), false, `Question ${qid} repeated across ${pool} sectional tests`);
      usedSet.add(qid);
      assert.equal(combinedMap.get(qid)?.subjectPool, pool, `${qid} in sectional ${secTest.slug} has mismatched subjectPool`);
    }
  }

  // Every Topic Test references existing questions with matching subjectPool and zero internal duplicates
  for (const topTest of topicTests) {
    assert.equal(topTest.reviewStatus, 'pending_review');
    assert.equal(topTest.sections.length, 1);
    const s = topTest.sections[0];
    assert.equal(s.questionIds.length, s.requiredCount);
    assert.equal(new Set(s.questionIds).size, s.questionIds.length, `Duplicate ID inside topic test ${topTest.slug}`);
    for (const qid of s.questionIds) {
      assert.equal(combinedMap.get(qid)?.subjectPool, s.subjectPool, `${qid} mismatched pool in ${topTest.slug}`);
    }
  }

  // PYQ & Syllabus Portal References obey integrity rules
  assert.ok(pyqRefs.length >= 3);
  for (const r of pyqRefs) {
    assert.equal(r.review_status, 'pending_review');
    assert.match(r.source_url, /^https:\/\//);
    assert.match(r.source_title, /needs_reverification/i);
  }
});
