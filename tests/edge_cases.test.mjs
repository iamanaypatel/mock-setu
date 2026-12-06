import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { LocalRepository } from '../public/js/data/repository.js';
import { initializeAppData } from '../public/js/data/seedLoader.js';
import { previewImportBatch } from '../public/js/data/validation.js';
import { buildFlexibleAttempt } from '../public/js/engine/testBuilder.js';
import { CbtSession } from '../public/js/engine/cbtSession.js';
import { scoreAttempt } from '../public/js/engine/scoring.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const starterManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/starter_manifest.json'), 'utf8'));
const catalogConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/catalog_config.json'), 'utf8'));

test('CSV import parser handles quoted commas, bilingual columns, and rejects bad rows', async () => {
  const repo = await LocalRepository.create({ forceMemory: true, storage: null });
  const { catalog } = await initializeAppData(repo, { catalogConfig, starterManifest, storage: null });
  const existing = await repo.getAllQuestions();

  const csv = [
    'id,subjectPool,topic,difficulty,question_en,question_hi,en_a,en_b,en_c,en_d,hi_a,hi_b,hi_c,hi_d,correctIndex,explanation_en,explanation_hi,origin,reviewStatus,tags',
    'CSV-1,quant,ratio,easy,"Find ratio 2, 4 simplified","2, 4 का अनुपात?",1:2,2:1,1:4,4:1,1:2,2:1,1:4,4:1,0,"2/4 = 1/2","2/4 = 1/2",original_practice,published,"ratio,basic"',
    'CSV-BAD,quant,ratio,easy,"Broken row",broken,A,B,C,D,A,B,C,D,9,"","",original_practice,published,ratio',
  ].join('\n');

  const preview = previewImportBatch(csv, existing, { formatHint: 'csv', poolResolver: (p) => catalog.resolveSubjectPool(p) });
  assert.equal(preview.ok, true);
  assert.equal(preview.validQuestions.length, 1);
  assert.equal(preview.errors.length, 1);
  assert.equal(preview.validQuestions[0].question_en, 'Find ratio 2, 4 simplified');
});

test('Time-on-question pauses on visibility hidden without double counting & answeredMarkedCountsAsAttempted=false policy', async () => {
  const repo = await LocalRepository.create({ forceMemory: true, storage: null });
  const { catalog } = await initializeAppData(repo, { catalogConfig, starterManifest, storage: null });
  const allQ = await repo.getAllQuestions();

  const built = buildFlexibleAttempt({
    mode: 'custom_test',
    title_en: 'Timing & Policy Test',
    allQuestions: allQ,
    catalog,
    subjectPools: ['quant'],
    count: 3,
    positiveMarks: 2,
    negativeMarks: { numerator: 1, denominator: 2 },
  });
  built.attempt.answeredMarkedCountsAsAttempted = false;

  const session = new CbtSession(built.attempt, { repo });
  const t0 = session.activeSegmentStartedAtMs;

  // 4 seconds on Q0 while visible
  await session.setDraftOption(built.attempt.questionSnapshots[built.attempt.questionOrder[0]].correctIndex, t0 + 4000);
  await session.markForReviewAndNext(t0 + 5000); // Q0 is answered_marked (total 5000ms)

  // Tab hidden for 30 seconds on Q1 -> must NOT count toward Q1!
  session.setVisibilityPaused(true, t0 + 6000);
  session.setVisibilityPaused(false, t0 + 36000);

  // 2 seconds visible after return, then answer Q1 normally
  const q1Snap = built.attempt.questionSnapshots[built.attempt.questionOrder[1]];
  await session.setDraftOption(q1Snap.correctIndex, t0 + 37000);
  await session.saveAndNext(t0 + 38000);

  const submitted = await session.submit('manual', t0 + 39000);
  assert.equal(submitted.timeSpentMs[built.attempt.questionOrder[0]], 5000);
  // Q1 had 1000ms before hide + 2000ms after resume = 3000ms (not 33000ms!)
  assert.equal(submitted.timeSpentMs[built.attempt.questionOrder[1]], 3000);

  // Because answeredMarkedCountsAsAttempted is false, Q0 is skipped and only Q1 counts (+2)
  const scored = scoreAttempt(submitted);
  assert.equal(scored.attempted, 1);
  assert.equal(scored.correct, 1);
  assert.equal(scored.skipped, 2);
  assert.equal(scored.netScoreDisplay, '2');
});
