#!/usr/bin/env node
/**
 * Phase 2B Question Bank, Manifest, Near-Duplicate & Blueprint Validator
 * Checks:
 *  - Starter 165 (`question_bank_v2.json`) + existing 10,000 archive (`batches/batch-*.json`) for zero collisions
 *  - All `content/phase-2b/batch-*.json` batches (`<= 50` Qs each, bilingual/purity, schema, explanations, near-dups)
 *  - Difficulty distribution, answer key balance, and subject quotas
 *  - Optional `content/phase-2b/blueprints/*.json` + `pyq_resources.json`
 *  - Writes `content/phase-2b/manifest.json` + optionally `QUESTION_BANK_MANIFEST.json` when `--write-manifest` is passed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { auditPhase2BInventory, auditQuestionSet, detectNearDuplicates } from '../../src/lib/qualityAudit.js';
import { EXAM_PATTERNS } from '../../src/lib/examPatterns.js';
import { computeQuestionFingerprint, validateQuestionInput } from '../../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const ARCHIVE_DIR = path.join(ROOT, 'content/private-imports/batches');
const PHASE2B_DIR = path.join(ROOT, 'content/phase-2b');
const BP_DIR = path.join(PHASE2B_DIR, 'blueprints');

const writeManifestFlag = process.argv.includes('--write-manifest');

const starter = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8')).questions || [];
const seenIds = new Set();
const seenFps = new Set();

const stAudit = auditQuestionSet(starter, seenIds, seenFps);
if (stAudit.issues.length > 0) {
  console.error('Starter bank audit failures:', stAudit.issues.slice(0, 10));
  process.exit(1);
}
for (const q of starter) {
  const c = validateQuestionInput(q);
  seenIds.add(c.question.id);
  seenFps.add(computeQuestionFingerprint(c.question));
}

// Track existing 10,000 archive fingerprints/IDs so Phase 2B never collides with them either
const archiveFps = new Set(seenFps);
const archiveIds = new Set(seenIds);
if (fs.existsSync(ARCHIVE_DIR)) {
  for (const f of fs.readdirSync(ARCHIVE_DIR).filter((n) => /^batch-\d+\.json$/.test(n)).sort()) {
    const raw = JSON.parse(fs.readFileSync(path.join(ARCHIVE_DIR, f), 'utf8'));
    for (const q of raw.questions || []) {
      const c = validateQuestionInput(q);
      if (c.ok) {
        archiveIds.add(c.question.id);
        archiveFps.add(computeQuestionFingerprint(c.question));
      }
    }
  }
}

const batchFiles = fs.existsSync(PHASE2B_DIR)
  ? fs.readdirSync(PHASE2B_DIR).filter((n) => /^batch-\d+\.json$/.test(n)).sort()
  : [];

const newQuestions = [];
const batchSummaries = [];
let phase2bSeenIds = new Set(seenIds);
let phase2bSeenFps = new Set(seenFps);
let fatalIssues = 0;

for (const bf of batchFiles) {
  const full = path.join(PHASE2B_DIR, bf);
  const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  const qs = Array.isArray(parsed) ? parsed : parsed.questions || [];
  if (qs.length > 50) {
    console.error(`ERROR: ${bf} exceeds max 50 questions per batch (${qs.length})`);
    fatalIssues += 1;
  }

  const res = auditQuestionSet(qs, phase2bSeenIds, phase2bSeenFps);
  phase2bSeenIds = res.seenIds;
  phase2bSeenFps = res.seenFps;

  let archiveCollisions = 0;
  const byPool = {};
  const byDiff = {};
  const byTopics = {};
  for (const q of qs) {
    const c = validateQuestionInput(q);
    if (c.ok) {
      const fp = computeQuestionFingerprint(c.question);
      if (archiveIds.has(c.question.id) || archiveFps.has(fp)) {
        archiveCollisions += 1;
      }
      if (q.reviewStatus !== 'pending_review') {
        console.error(`ERROR: ${bf} / ${q.id} must have reviewStatus 'pending_review'`);
        fatalIssues += 1;
      }
    }
    byPool[q.subjectPool] = (byPool[q.subjectPool] || 0) + 1;
    byDiff[q.difficulty] = (byDiff[q.difficulty] || 0) + 1;
    byTopics[q.topic] = (byTopics[q.topic] || 0) + 1;
  }

  const nearDupsInBatch = detectNearDuplicates([...starter, ...newQuestions, ...qs], 0.88).filter((nd) =>
    qs.some((q) => q.id === nd.id)
  );

  if (res.issues.length > 0 || nearDupsInBatch.length > 0 || archiveCollisions > 0) {
    console.error(`Batch ${bf} issues:`, {
      issues: res.issues.slice(0, 10),
      nearDups: nearDupsInBatch.slice(0, 10),
      archiveCollisions,
    });
    fatalIssues += 1;
  }

  newQuestions.push(...qs);
  batchSummaries.push({
    batchId: parsed.batchId || bf.replace(/\.json$/, ''),
    file: bf,
    subjects: Object.keys(byPool),
    subjectBreakdown: byPool,
    topics: Object.keys(byTopics),
    questionCount: qs.length,
    difficultyDistribution: {
      easy: byDiff.easy || 0,
      medium: byDiff.medium || 0,
      hard: byDiff.hard || 0,
    },
    structuralValidation: res.issues.length === 0 ? 'passed' : 'failed',
    duplicateCount: res.summary.duplicateIds + res.summary.duplicateContent + nearDupsInBatch.length,
    rejectedCount: res.issues.length,
    reviewStatus: 'pending_review',
    importStatus: 'ready_for_import_not_yet_pushed_to_live_db',
  });
}

const loadBp = (name) => {
  const p = path.join(BP_DIR, name);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')).tests || [] : [];
};

const fullMocks = loadBp('full_mocks.json');
const sectionals = loadBp('sectional_tests.json');
const topicTests = loadBp('topic_tests.json');
const examPatternsMap = new Map(EXAM_PATTERNS.map((e) => [e.id, e]));

const inv = auditPhase2BInventory({
  starterQuestions: starter,
  newQuestions,
  fullMocks,
  sectionals,
  topicTests,
  examPatternsMap,
});

const newQuestionIds = new Set(newQuestions.map((q) => q.id));
const blockingNearDups = inv.nearDuplicates.filter((nd) => newQuestionIds.has(nd.id) || newQuestionIds.has(nd.similarTo));

if (inv.questionIssues.length > 0 || blockingNearDups.length > 0 || inv.blueprintAudit.issues.length > 0) {
  console.error('Cumulative Phase 2B Audit Failures:', {
    questionIssues: inv.questionIssues.slice(0, 15),
    nearDuplicates: blockingNearDups.slice(0, 15),
    blueprintIssues: inv.blueprintAudit.issues.slice(0, 15),
  });
  fatalIssues += 1;
}

const manifestObj = {
  schemaVersion: 2,
  milestone: 'phase-2b',
  generatedAt: new Date().toISOString(),
  inventory: {
    starterExistingLiveQuestions: inv.starterCount,
    phase2bNewQuestions: inv.newCount,
    uniqueCumulativeBankQuestions: inv.uniqueCumulativeCount,
    rejectedCount: inv.questionIssues.length,
    nearDuplicateCount: inv.nearDuplicates.length,
    bySubject: inv.bySubject,
    byDifficulty: inv.byDifficulty,
    answerPositionDistribution: inv.answerDistribution,
  },
  testSeriesBlueprints: {
    fullMocksCount: fullMocks.length,
    sectionalTestsCount: sectionals.length,
    topicTestsCount: topicTests.length,
    totalTestsConfigured: inv.totalTestsConfigured,
    blueprintValidationIssues: inv.blueprintAudit.issues.length,
    uniqueQuestionsUsedInTests: inv.uniqueQuestionsUsedInTests,
    totalQuestionAppearancesInTests: inv.totalQuestionAppearancesInTests,
  },
  batches: batchSummaries,
};

if (fs.existsSync(PHASE2B_DIR)) {
  fs.writeFileSync(path.join(PHASE2B_DIR, 'manifest.json'), JSON.stringify(manifestObj, null, 2) + '\n', 'utf8');
  if (writeManifestFlag) {
    fs.writeFileSync(path.join(ROOT, 'QUESTION_BANK_MANIFEST.json'), JSON.stringify(manifestObj, null, 2) + '\n', 'utf8');
  }
}

console.log(JSON.stringify({
  batchesChecked: batchSummaries.length,
  newQuestions: inv.newCount,
  uniqueCumulative: inv.uniqueCumulativeCount,
  bySubject: inv.bySubject,
  byDifficulty: inv.byDifficulty,
  answerDistribution: inv.answerDistribution,
  nearDuplicates: inv.nearDuplicates.length,
  testsConfigured: inv.totalTestsConfigured,
  blueprintIssues: inv.blueprintAudit.issues.length,
}, null, 2));

if (fatalIssues > 0) process.exit(1);
