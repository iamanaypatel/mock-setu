#!/usr/bin/env node
/**
 * Deterministic Bilingual Question Expansion Generator — Mock Setu 4.0
 *
 * Generates 5,000 validated bilingual `original_practice` questions (in 10 manageable
 * 500-item batches under `content/private-imports/batches/`) cleanly deduplicated against
 * the existing 165-question starter bank (`question_bank_v2.json`).
 *
 * All generated questions strictly carry `origin: 'original_practice'` and
 * `reviewStatus: 'pending_review'` so staff must review/approve before publication.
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

const ROOT = path.resolve(import.meta.dirname, '..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BATCHES_DIR = path.join(ROOT, 'content/private-imports/batches');

const BATCH_COUNT = 10;
const BATCH_SIZE = 500;

function main() {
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
    quant: generateQuantQuestions(1),
    reasoning: generateReasoningQuestions(1),
    science: generateScienceQuestions(1),
    english: generateEnglishQuestions(1),
    ga: generateGaQuestions(1),
    home_science: generateHomeScienceQuestions(1),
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
      if (!q.question_hi || !q.explanation_en || !q.explanation_hi) {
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
  for (const file of fs.readdirSync(BATCHES_DIR)) {
    if (/^batch-\d+\.json$/.test(file)) {
      fs.unlinkSync(path.join(BATCHES_DIR, file));
    }
  }

  // Distribute proportionally across 10 batches of 500 each
  const perBatchQuota = {
    quant: 160,
    reasoning: 160,
    science: 70,
    english: 50,
    ga: 30,
    home_science: 30,
  };

  for (let b = 0; b < BATCH_COUNT; b += 1) {
    const batchNum = String(b + 1).padStart(2, '0');
    const batchQuestions = [];
    const batchDiff = { easy: 0, medium: 0, hard: 0 };

    for (const [poolName, sliceSize] of Object.entries(perBatchQuota)) {
      const startIdx = b * sliceSize;
      const chunk = validatedByPool[poolName].slice(startIdx, startIdx + sliceSize);
      for (const item of chunk) {
        batchDiff[item.difficulty] = (batchDiff[item.difficulty] || 0) + 1;
        batchQuestions.push(item);
      }
    }

    if (batchQuestions.length !== BATCH_SIZE) {
      throw new Error(`Batch ${batchNum} size mismatch: ${batchQuestions.length}`);
    }

    const payload = {
      schemaVersion: 2,
      batchId: `batch-${batchNum}`,
      batchNumber: b + 1,
      totalBatches: BATCH_COUNT,
      title: `Mock Setu 4.0 Expansion Batch ${batchNum} (${BATCH_SIZE} bilingual practice questions)`,
      notice: 'Original practice, not official PYQs; reviewStatus locked to pending_review pending staff review.',
      summary: {
        total: batchQuestions.length,
        byPool: perBatchQuota,
        byDifficulty: batchDiff,
      },
      questions: batchQuestions,
    };

    const outPath = path.join(BATCHES_DIR, `batch-${batchNum}.json`);
    fs.writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  }

  console.log(JSON.stringify({
    ok: true,
    starterBankPreserved: (starterRaw.questions || []).length,
    expansionGenerated: totalGenerated,
    batchesWritten: BATCH_COUNT,
    batchSize: BATCH_SIZE,
    byPool: counts,
  }, null, 2));
}

main();
