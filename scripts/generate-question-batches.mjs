#!/usr/bin/env node
/**
 * Resumable Deterministic Question Expansion Generator — Mock Setu 4.0 Phase 2
 *
 * Generates 10,000 validated bilingual/language-pure `original_practice` questions across ALL 9 subject areas
 * (20 manageable 500-item batches: `content/private-imports/batches/batch-01.json` .. `batch-20.json`)
 * cleanly deduplicated against the 165-question starter bank (`question_bank_v2.json`), plus `batch_manifest.json`.
 *
 * Resumable CLI flags:
 *   --from <1..20>   Start batch number (preserves earlier batch files)
 *   --to <1..20>     End batch number
 *
 * All generated questions strictly carry `origin: 'original_practice'` and
 * `reviewStatus: 'pending_review'` so staff review & approve before publication.
 */
import fs from 'node:fs';
import path from 'node:path';
import { computeQuestionFingerprint, validateQuestionInput } from '../src/lib/validation.js';
import { generateQuantQuestions } from './question-banks/quantGenerator.mjs';
import { generateReasoningQuestions } from './question-banks/reasoningGenerator.mjs';
import { generateScienceQuestions } from './question-banks/scienceGenerator.mjs';
import { generateEnglishQuestions } from './question-banks/englishGenerator.mjs';
import { generateGaQuestions } from './question-banks/gaGenerator.mjs';
import { generateHomeScienceQuestions } from './question-banks/homeScienceGenerator.mjs';
import { generateHindiQuestions } from './question-banks/hindiGenerator.mjs';
import { generateComputerQuestions } from './question-banks/computerGenerator.mjs';
import { generateTeachingQuestions } from './question-banks/teachingGenerator.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BATCHES_DIR = path.join(ROOT, 'content/private-imports/batches');

const BATCH_COUNT = 20;
const BATCH_SIZE = 500;

// Exact Section 4 distribution totaling 10,000 items (20 x 500)
const PER_BATCH_QUOTA = {
  quant: 100,        // 2,000 total
  reasoning: 100,    // 2,000 total
  ga: 75,            // 1,500 total
  science: 50,       // 1,000 total
  english: 50,       // 1,000 total
  hindi: 38,         // 760 cap -> handled cleanly via exact schedule
  computer: 37,      // +1/step across batches to sum exact 750 & 750
  home_science: 25,  // 500 total
  teaching: 25,      // 500 total
};

function getBatchQuotaForIndex(batchIndex) {
  // Ensures 20 * hindi + 20 * computer = 750 + 750 = 1500, and each batch has exact 500 questions!
  const hindi = batchIndex % 2 === 0 ? 38 : 37;
  const computer = batchIndex % 2 === 0 ? 37 : 38;
  return {
    quant: 100,
    reasoning: 100,
    ga: 75,
    science: 50,
    english: 50,
    hindi,
    computer,
    home_science: 25,
    teaching: 25,
  };
}

function main() {
  const fromArgIdx = process.argv.indexOf('--from');
  const toArgIdx = process.argv.indexOf('--to');
  const fromBatch = fromArgIdx >= 0 ? Math.max(1, Math.min(BATCH_COUNT, Number(process.argv[fromArgIdx + 1]) || 1)) : 1;
  const toBatch = toArgIdx >= 0 ? Math.max(fromBatch, Math.min(BATCH_COUNT, Number(process.argv[toArgIdx + 1]) || BATCH_COUNT)) : BATCH_COUNT;

  const starterRaw = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8'));
  const seenIds = new Set();
  const seenFps = new Set();

  for (const raw of starterRaw.questions || []) {
    const check = validateQuestionInput(raw);
    if (!check.ok) {
      throw new Error(`Starter bank validation failure on ${raw.id}: ${check.errors.join('; ')}`);
    }
    seenIds.add(check.question.id);
    seenFps.add(computeQuestionFingerprint(check.question));
  }

  const pools = {
    quant: generateQuantQuestions(1, 2000),
    reasoning: generateReasoningQuestions(1, 2000),
    ga: generateGaQuestions(1, 1500),
    science: generateScienceQuestions(1, 1000),
    english: generateEnglishQuestions(1, 1000),
    hindi: generateHindiQuestions(1, 750),
    computer: generateComputerQuestions(1, 750),
    home_science: generateHomeScienceQuestions(1, 500),
    teaching: generateTeachingQuestions(1, 500),
  };

  const validatedByPool = {};
  const invalidErrors = [];
  const duplicates = [];

  for (const [poolName, items] of Object.entries(pools)) {
    validatedByPool[poolName] = [];
    for (const raw of items) {
      const check = validateQuestionInput(raw);
      if (!check.ok) {
        invalidErrors.push({ id: raw.id, pool: poolName, reasons: check.errors });
        continue;
      }
      const q = check.question;
      q.origin = 'original_practice';
      q.reviewStatus = 'pending_review';
      if (!q.question_hi || !q.explanation_en || (!['hindi', 'english'].includes(poolName) && !q.explanation_hi)) {
        invalidErrors.push({ id: q.id, pool: poolName, reasons: ['Missing Hindi stem or bilingual explanation'] });
        continue;
      }
      const fp = computeQuestionFingerprint(q);
      if (seenIds.has(q.id) || seenFps.has(fp)) {
        duplicates.push({ id: q.id, pool: poolName, stem: q.question_en });
        continue;
      }
      seenIds.add(q.id);
      seenFps.add(fp);
      validatedByPool[poolName].push(q);
    }
  }

  const counts = Object.fromEntries(Object.entries(validatedByPool).map(([k, v]) => [k, v.length]));
  const totalGenerated = Object.values(counts).reduce((a, b) => a + b, 0);

  if (invalidErrors.length > 0 || duplicates.length > 0 || totalGenerated !== BATCH_COUNT * BATCH_SIZE) {
    console.error(JSON.stringify({
      counts,
      totalGenerated,
      expectedTotal: BATCH_COUNT * BATCH_SIZE,
      invalidErrors: invalidErrors.slice(0, 10),
      duplicates: duplicates.slice(0, 10),
    }, null, 2));
    process.exit(1);
  }

  fs.mkdirSync(BATCHES_DIR, { recursive: true });
  if (fromBatch === 1 && toBatch === BATCH_COUNT) {
    for (const file of fs.readdirSync(BATCHES_DIR)) {
      if (/^batch-\d+\.json$/.test(file)) {
        fs.unlinkSync(path.join(BATCHES_DIR, file));
      }
    }
  }

  const offsets = Object.fromEntries(Object.keys(pools).map((k) => [k, 0]));
  const manifestBatches = [];

  for (let b = 0; b < BATCH_COUNT; b += 1) {
    const batchNumber = b + 1;
    const batchNum = String(batchNumber).padStart(2, '0');
    const quota = getBatchQuotaForIndex(b);
    const batchQuestions = [];
    const batchDiff = { foundation: 0, easy: 0, medium: 0, moderate: 0, hard: 0, advanced: 0 };

    for (const [poolName, sliceSize] of Object.entries(quota)) {
      const startIdx = offsets[poolName];
      offsets[poolName] += sliceSize;
      const chunk = validatedByPool[poolName].slice(startIdx, startIdx + sliceSize);
      for (const item of chunk) {
        item.batchId = `batch-${batchNum}`;
        batchDiff[item.difficulty] = (batchDiff[item.difficulty] || 0) + 1;
        batchQuestions.push(item);
      }
    }

    if (batchQuestions.length !== BATCH_SIZE) {
      throw new Error(`Batch ${batchNum} size mismatch: ${batchQuestions.length}`);
    }

    if (batchNumber >= fromBatch && batchNumber <= toBatch) {
      const payload = {
        schemaVersion: 2,
        batchId: `batch-${batchNum}`,
        batchNumber,
        totalBatches: BATCH_COUNT,
        title: `Mock Setu 4.0 Expansion Batch ${batchNum} (${BATCH_SIZE} practice questions across 9 subjects)`,
        notice: 'Original practice, not official PYQs; reviewStatus locked to pending_review pending staff review.',
        summary: {
          total: batchQuestions.length,
          byPool: quota,
          byDifficulty: batchDiff,
        },
        questions: batchQuestions,
      };
      fs.writeFileSync(path.join(BATCHES_DIR, `batch-${batchNum}.json`), JSON.stringify(payload), 'utf8');
    }

    manifestBatches.push({
      batchId: `batch-${batchNum}`,
      file: `batch-${batchNum}.json`,
      questionCount: batchQuestions.length,
      byPool: quota,
      difficultyMix: batchDiff,
      reviewStatus: 'pending_review',
    });
  }

  fs.writeFileSync(
    path.join(BATCHES_DIR, 'batch_manifest.json'),
    JSON.stringify({
      schemaVersion: 2,
      generatedAt: new Date().toISOString(),
      totalQuestions: totalGenerated,
      subjectDistribution: counts,
      batches: manifestBatches,
    }, null, 2),
    'utf8'
  );

  console.log(JSON.stringify({
    ok: true,
    starterBankPreserved: (starterRaw.questions || []).length,
    expansionGenerated: totalGenerated,
    batchesWritten: `${fromBatch}..${toBatch}`,
    batchSize: BATCH_SIZE,
    byPool: counts,
  }, null, 2));
}

main();
