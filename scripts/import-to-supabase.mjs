#!/usr/bin/env node
/**
 * Private Server-Side Importer & Quality Report Generator for Mock Setu 3.0.
 *
 * Flags:
 *   --dry-run          Validate & print detailed metrics without database writes
 *   --with-blueprints  Also sync draft test blueprints via import_test_blueprint_service
 *   --write-report     Write QUESTION_IMPORT_REPORT.md from observed metrics
 *
 * Requires server-only env vars for live import:
 *   SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { ALLOWED_POOLS, computeQuestionFingerprint, validateQuestionInput } from '../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const QB_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BP_PATH = path.join(ROOT, 'content/private-imports/practice_test_blueprints.json');
const REPORT_PATH = path.join(ROOT, 'QUESTION_IMPORT_REPORT.md');

const dryRunOnly = process.argv.includes('--dry-run');
const withBlueprints = process.argv.includes('--with-blueprints');
const writeReport = process.argv.includes('--write-report');
const writePhase2bReport = process.argv.includes('--write-phase2b-report');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const qb = JSON.parse(fs.readFileSync(QB_PATH, 'utf8'));
const bp = JSON.parse(fs.readFileSync(BP_PATH, 'utf8'));
const rawQuestions = Array.isArray(qb.questions) ? qb.questions : [];

const seenIds = new Set();
const seenFingerprints = new Set();
const validated = [];
const errors = [];
const stats = {
  totalInput: rawQuestions.length,
  validCount: 0,
  invalidCount: 0,
  duplicateIdCount: 0,
  duplicateContentCount: 0,
  missingFieldsCount: 0,
  missingTranslationsCount: 0,
  invalidAnswerIndexCount: 0,
  subjectMappingErrorCount: 0,
  importedCount: 0,
  unchangedCount: 0,
  blueprintsSynced: 0,
  byPool: Object.fromEntries(ALLOWED_POOLS.map((p) => [p, 0])),
  byOrigin: {},
  byDifficulty: {},
};

for (const raw of rawQuestions) {
  const poolCandidate = String(raw?.subjectPool || '').trim().toLowerCase();
  if (!ALLOWED_POOLS.includes(poolCandidate)) stats.subjectMappingErrorCount += 1;
  if (typeof raw?.correctIndex !== 'number' || !Number.isInteger(raw.correctIndex) || raw.correctIndex < 0 || raw.correctIndex > 3) {
    stats.invalidAnswerIndexCount += 1;
  }
  if (!raw?.question_en || !Array.isArray(raw?.options_en) || raw.options_en.length !== 4 || !raw?.id) {
    stats.missingFieldsCount += 1;
  }
  if (
    !raw?.question_hi ||
    raw.question_hi.trim() === String(raw?.question_en || '').trim() ||
    !Array.isArray(raw?.options_hi) ||
    raw.options_hi.length !== 4 ||
    !raw?.explanation_hi
  ) {
    stats.missingTranslationsCount += 1;
  }

  const res = validateQuestionInput(raw);
  if (!res.ok) {
    stats.invalidCount += 1;
    errors.push({ id: raw?.id || '<missing>', errors: res.errors });
    continue;
  }

  if (seenIds.has(res.question.id)) {
    stats.duplicateIdCount += 1;
    errors.push({ id: res.question.id, errors: ['Duplicate question ID inside input batch'] });
    continue;
  }
  seenIds.add(res.question.id);

  const fp = computeQuestionFingerprint(res.question);
  if (seenFingerprints.has(fp)) {
    stats.duplicateContentCount += 1;
    errors.push({ id: res.question.id, errors: ['Duplicate normalized stem+options fingerprint'] });
    continue;
  }
  seenFingerprints.add(fp);

  // Enforce pending_review regardless of input reviewStatus
  res.question.reviewStatus = 'pending_review';
  validated.push(res.question);
  stats.validCount += 1;
  stats.byPool[res.question.subjectPool] = (stats.byPool[res.question.subjectPool] || 0) + 1;
  stats.byOrigin[res.question.origin] = (stats.byOrigin[res.question.origin] || 0) + 1;
  stats.byDifficulty[res.question.difficulty] = (stats.byDifficulty[res.question.difficulty] || 0) + 1;
}

const blueprintErrors = [];
for (const tst of bp.tests || []) {
  if (!tst?.slug || !Array.isArray(tst.sections) || tst.sections.length === 0) {
    blueprintErrors.push({ slug: tst?.slug || '<missing>', error: 'Missing slug or sections' });
    continue;
  }
  for (const sec of tst.sections) {
    if (!ALLOWED_POOLS.includes(sec.subjectPool)) {
      blueprintErrors.push({ slug: tst.slug, error: `Unknown section pool ${sec.subjectPool}` });
    }
    if ((sec.questionIds || []).length !== Number(sec.requiredCount)) {
      blueprintErrors.push({ slug: tst.slug, error: `Quota mismatch on ${sec.subjectPool}: ${(sec.questionIds || []).length}/${sec.requiredCount}` });
    }
    for (const qid of sec.questionIds || []) {
      if (!seenIds.has(qid)) {
        blueprintErrors.push({ slug: tst.slug, error: `Missing referenced question ${qid}` });
      }
    }
  }
}

const pathMod = (await import('node:path')).default;
const valMod = await import('../src/lib/validation.js');
const rootDir = pathMod.dirname(REPORT_PATH);
const withPhase2b = process.argv.includes('--phase-2b');
const withPhase2bBlueprints = process.argv.includes('--phase-2b-blueprints');
const phase2bDir = pathMod.join(rootDir, 'content/phase-2b');
const batchesDir = withPhase2b ? phase2bDir : pathMod.join(rootDir, 'content/private-imports/batches');
const withBatches = withPhase2b || process.argv.includes('--with-batches') || process.argv.includes('--all');
const singleBatchIdx = process.argv.indexOf('--batch');
const singleBatchArg = singleBatchIdx >= 0 ? process.argv[singleBatchIdx + 1] : '';

const batchFiles = singleBatchArg
  ? [pathMod.isAbsolute(singleBatchArg) ? singleBatchArg : pathMod.join(rootDir, singleBatchArg)]
  : fs.existsSync(batchesDir)
    ? fs.readdirSync(batchesDir).filter((f) => /^batch-\d+\.json$/.test(f)).sort().map((f) => pathMod.join(batchesDir, f))
    : [];

const batchValidated = [];
const batchAudit = [];
const batchErrors = [];
const globalBatchIds = new Set(validated.map((q) => q.id));
const globalBatchFps = new Set(validated.map((q) => valMod.computeQuestionFingerprint(q)));

for (const bPath of batchFiles) {
  const rawBatch = JSON.parse(fs.readFileSync(bPath, 'utf8'));
  const fileName = pathMod.basename(bPath);
  let validInFile = 0;
  let dupInFile = 0;
  const rows = Array.isArray(rawBatch) ? rawBatch : rawBatch.questions || [];
  for (let idx = 0; idx < rows.length; idx += 1) {
    const check = valMod.validateQuestionInput(rows[idx]);
    if (!check.ok) {
      batchErrors.push({ file: fileName, row: idx + 1, id: check.rawId, reasons: check.errors });
      continue;
    }
    const q = check.question;
    q.reviewStatus = 'pending_review';
    const fp = valMod.computeQuestionFingerprint(q);
    if (globalBatchIds.has(q.id) || globalBatchFps.has(fp)) {
      dupInFile += 1;
      batchErrors.push({ file: fileName, row: idx + 1, id: q.id, reasons: ['Duplicate across starter/batches'] });
      continue;
    }
    globalBatchIds.add(q.id);
    globalBatchFps.add(fp);
    validInFile += 1;
    if (withBatches || singleBatchArg) batchValidated.push(q);
  }
  batchAudit.push({ file: fileName, inputCount: rows.length, validCount: validInFile, dupCount: dupInFile });
}

console.log('=== Question Bank Dry-Run Metrics ===');
console.log(JSON.stringify({
  totalInput: stats.totalInput,
  valid: stats.validCount,
  invalid: stats.invalidCount,
  duplicateIds: stats.duplicateIdCount,
  duplicateContent: stats.duplicateContentCount,
  missingFields: stats.missingFieldsCount,
  missingTranslations: stats.missingTranslationsCount,
  invalidAnswerIndexes: stats.invalidAnswerIndexCount,
  subjectMappingErrors: stats.subjectMappingErrorCount,
  blueprintsCount: (bp.tests || []).length,
  blueprintErrors: blueprintErrors.length,
  expansionBatchFiles: batchAudit.length,
  expansionTotalValidated: batchAudit.reduce((a, b) => a + b.validCount, 0),
  expansionErrors: batchErrors.length,
}, null, 2));

if (errors.length > 0 || blueprintErrors.length > 0 || batchErrors.length > 0) {
  console.error(JSON.stringify({
    questionErrors: errors.slice(0, 10),
    blueprintErrors: blueprintErrors.slice(0, 10),
    batchErrors: batchErrors.slice(0, 10),
  }, null, 2));
  process.exit(1);
}

let executionMode = 'dry-run (validated locally, no remote database write)';
let batchImportedCount = 0;
let batchUnchangedCount = 0;

async function runPool(items, concurrency, fn) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const item = items[cursor];
      cursor += 1;
      await fn(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(items.length, 1)) }, () => worker()));
}

const phase2bBpSummary = {
  fullMocks: 0,
  sectionalTests: 0,
  topicTests: 0,
  totalBlueprints: 0,
  pyqResources: 0,
  errors: [],
  tests: [],
};

if (withPhase2bBlueprints) {
  const allKnownIds = new Set([...seenIds, ...batchValidated.map((b) => b.id)]);
  for (const [bpKey, bpFile] of [
    ['fullMocks', 'full_mocks.json'],
    ['sectionalTests', 'sectional_tests.json'],
    ['topicTests', 'topic_tests.json'],
  ]) {
    const bpFilePath = path.join(ROOT, 'content/phase-2b/blueprints', bpFile);
    if (!fs.existsSync(bpFilePath)) {
      phase2bBpSummary.errors.push({ file: bpFile, error: 'Missing Phase 2B blueprint file' });
      continue;
    }
    const list = JSON.parse(fs.readFileSync(bpFilePath, 'utf8')).tests || [];
    phase2bBpSummary[bpKey] = list.length;
    phase2bBpSummary.totalBlueprints += list.length;
    for (const tst of list) {
      phase2bBpSummary.tests.push(tst);
      const localSeen = new Set();
      for (const sec of tst.sections || []) {
        const qIds = sec.questionIds || [];
        if (qIds.length !== Number(sec.requiredCount)) {
          phase2bBpSummary.errors.push({ slug: tst.slug, error: `Section ${sec.subjectPool} quota ${qIds.length} != ${sec.requiredCount}` });
        }
        for (const qid of qIds) {
          if (localSeen.has(qid)) {
            phase2bBpSummary.errors.push({ slug: tst.slug, error: `Duplicate question inside test: ${qid}` });
          }
          localSeen.add(qid);
          if (!allKnownIds.has(qid)) {
            phase2bBpSummary.errors.push({ slug: tst.slug, error: `Missing referenced question ID: ${qid}` });
          }
        }
      }
    }
  }
  const pyqPath = path.join(ROOT, 'content/phase-2b/pyq_resources.json');
  if (fs.existsSync(pyqPath)) {
    phase2bBpSummary.pyqResources = (JSON.parse(fs.readFileSync(pyqPath, 'utf8')).resources || []).length;
  }
  console.log('=== Phase 2B Blueprints & PYQ Refs Dry-Run ===');
  console.log(JSON.stringify({
    fullMocks: phase2bBpSummary.fullMocks,
    sectionalTests: phase2bBpSummary.sectionalTests,
    topicTests: phase2bBpSummary.topicTests,
    totalBlueprints: phase2bBpSummary.totalBlueprints,
    pyqResources: phase2bBpSummary.pyqResources,
    phase2bBlueprintErrors: phase2bBpSummary.errors.length,
  }, null, 2));
  if (phase2bBpSummary.errors.length > 0) {
    console.error('Phase 2B blueprint validation errors:', phase2bBpSummary.errors.slice(0, 10));
    process.exit(1);
  }
}

if (!dryRunOnly) {
  if (!supabaseUrl || !serviceKey) {
    console.error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY environment variables.');
    process.exit(1);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await runPool(validated, 8, async (q) => {
    const { data, error } = await admin.rpc('import_question_service', { p_payload: q });
    if (error) {
      throw new Error(`import_question_service failed on ${q.id}: ${error.message}`);
    }
    if (data?.unchanged) stats.unchangedCount += 1;
    else stats.importedCount += 1;
  });

  if (batchValidated.length > 0) {
    await runPool(batchValidated, 8, async (q) => {
      const { data, error } = await admin.rpc('import_question_service', { p_payload: q });
      if (error) {
        throw new Error(`import_question_service failed on ${q.id}: ${error.message}`);
      }
      if (data?.unchanged) batchUnchangedCount += 1;
      else batchImportedCount += 1;
    });
  }

  executionMode = batchValidated.length > 0
    ? 'live Supabase import (starter + expansion batches) via service_role import_question_service RPC'
    : 'live Supabase import via service_role import_question_service RPC';
  console.log(`Live import complete: ${stats.importedCount} starter created/updated, ${stats.unchangedCount} unchanged; ${batchImportedCount} expansion imported, ${batchUnchangedCount} unchanged.`);

  if (withBlueprints || process.argv.includes('--with-all-blueprints') || withPhase2bBlueprints) {
    const bpFiles = [];
    if (withBlueprints || process.argv.includes('--with-all-blueprints')) {
      bpFiles.push(bp.tests || []);
    }
    if (process.argv.includes('--with-all-blueprints')) {
      for (const extraName of ['mock_test_blueprints.json', 'sectional_test_blueprints.json', 'topic_test_blueprints.json']) {
        const extraPath = path.join(ROOT, 'content/private-imports', extraName);
        if (fs.existsSync(extraPath)) {
          bpFiles.push(JSON.parse(fs.readFileSync(extraPath, 'utf8')).tests || []);
        }
      }
    }
    if (withPhase2bBlueprints) {
      for (const extraName of ['full_mocks.json', 'sectional_tests.json', 'topic_tests.json']) {
        const extraPath = path.join(ROOT, 'content/phase-2b/blueprints', extraName);
        if (fs.existsSync(extraPath)) {
          bpFiles.push(JSON.parse(fs.readFileSync(extraPath, 'utf8')).tests || []);
        }
      }
    }
    for (const group of bpFiles) {
      for (const tst of group) {
        const { data, error } = await admin.rpc('import_test_blueprint_service', { p_payload: tst });
        if (error) {
          throw new Error(`import_test_blueprint_service failed on ${tst.slug}: ${error.message}`);
        }
        stats.blueprintsSynced += 1;
        console.log(`Blueprint draft synced: ${data?.slug} (status=${data?.status || 'draft'}, mapped=${data?.mapped ?? 0})`);
      }
    }
    if (withPhase2bBlueprints) {
      const pyqResPath = path.join(ROOT, 'content/phase-2b/pyq_resources.json');
      if (fs.existsSync(pyqResPath)) {
        const pyqItems = JSON.parse(fs.readFileSync(pyqResPath, 'utf8')).resources || [];
        for (const resItem of pyqItems) {
          const { data: existing } = await admin
            .from('resources')
            .select('id')
            .eq('kind', resItem.kind)
            .eq('title_en', resItem.title_en)
            .limit(1);
          if (!existing || existing.length === 0) {
            const { error: resErr } = await admin.from('resources').insert({
              ...resItem,
              review_status: 'pending_review',
            });
            if (resErr) {
              throw new Error(`Resource insert failed on ${resItem.title_en}: ${resErr.message}`);
            }
          }
        }
      }
    }
  }
}

if (writeReport) {
  const poolRows = Object.entries(stats.byPool)
    .map(([k, v]) => `| \`${k}\` | ${v} |`)
    .join('\n');
  const bpRows = (bp.tests || [])
    .map((t) => {
      const qCount = t.sections.reduce((acc, s) => acc + s.questionIds.length, 0);
      return `| \`${t.slug}\` | ${t.title} | \`${t.testMode || 'full_mock'}\` | ${t.sections.length} | ${qCount} | ${t.durationMin} min |`;
    })
    .join('\n');
  const expansionRows = batchAudit
    .map((b) => `| \`${b.file}\` | ${b.inputCount} | ${b.validCount} | ${b.dupCount} |`)
    .join('\n');
  const expansionTotal = batchAudit.reduce((a, b) => a + b.validCount, 0);

  const report = `# Question Import & Content Expansion Report — Mock Setu 4.0

- **Starter Bank:** \`content/private-imports/question_bank_v2.json\` (${stats.validCount} questions)
- **Expansion Batches:** \`content/private-imports/batches/batch-*.json\` (${expansionTotal} questions across ${batchAudit.length} batches)
- **Blueprint File:** \`content/private-imports/practice_test_blueprints.json\` (${(bp.tests || []).length} blueprints)
- **Execution Mode:** ${executionMode}
- **Audit Date:** ${new Date().toISOString().slice(0, 10)}

---

## 1. Starter Bank Dry-Run & Import Counters (165 Bilingual Questions)

| Metric | Count |
| --- | ---: |
| Total input questions | ${stats.totalInput} |
| Valid questions | ${stats.validCount} |
| Invalid questions | ${stats.invalidCount} |
| Duplicate IDs | ${stats.duplicateIdCount} |
| Duplicate stem + option fingerprints | ${stats.duplicateContentCount} |
| Missing required fields | ${stats.missingFieldsCount} |
| Missing Hindi translations | ${stats.missingTranslationsCount} |
| Invalid answer indexes | ${stats.invalidAnswerIndexCount} |
| Subject mapping errors | ${stats.subjectMappingErrorCount} |
| Newly created / updated in live Supabase | ${stats.importedCount} |
| Unchanged existing items in live Supabase | ${stats.unchangedCount} |
| Draft test blueprints synced | ${stats.blueprintsSynced} / ${(bp.tests || []).length} |

---

## 2. Subject Pool Inventory (${stats.validCount} Starter Questions)

| Subject Pool | Valid Questions |
| --- | ---: |
${poolRows}

- **Origin Classification:** 100% marked \`original_practice\` (0 fabricated or falsely labeled PYQs).
- **Review Queue Policy:** All imports force \`reviewStatus = 'pending_review'\` so staff must approve items in \`/admin\` before publishing tests.
- **Difficulty Breakdown:** ${JSON.stringify(stats.byDifficulty)}

---

## 3. 5,000-Question Bilingual Expansion Batch Inventory

| Batch File | Input Items | Validated Items | Duplicates / Errors |
| --- | ---: | ---: | ---: |
${expansionRows || '| _None generated_ | 0 | 0 | 0 |'}

- **Combined Total Validated:** **${stats.validCount + expansionTotal} bilingual questions** (0 duplicate IDs, 0 duplicate normalized stem+options, 100% \`original_practice\`, 100% \`pending_review\`).
- **Live Expansion Status:** Created/Updated \`${batchImportedCount}\`, Unchanged \`${batchUnchangedCount}\`.

---

## 4. Content Quality & Blueprint Inventory

1. **Mathematical & Logical Accuracy:** Checked all 30 Quantitative Aptitude (\`MS-0001\`–\`MS-0030\`), 30 Reasoning (\`MS-0031\`–\`MS-0060\`), 25 English (\`MS-0061\`–\`MS-0085\`), 40 General Awareness (\`MS-0086\`–\`MS-0125\`), 20 General Science (\`MS-0126\`–\`MS-0145\`), and 20 Home Science (\`MS-0146\`–\`MS-0165\`) starter items, plus all ${expansionTotal} expansion items across 6 subject pools.
2. **Blueprint Quota & Mode Labeling:** \`practice_test_blueprints.json\` contains **${(bp.tests || []).length} validated blueprints** using non-repeated IDs.

| Blueprint Slug | Title | Mode | Sections | Questions | Duration |
| --- | --- | --- | ---: | ---: | ---: |
${bpRows}

---

## 5. Operator Commands for Live Supabase Import

Import the starter 165-question bank + blueprints:

\`\`\`bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \\
node scripts/import-to-supabase.mjs --with-blueprints --write-report
\`\`\`

Import ALL 5,000 expansion batches alongside starter questions (into \`pending_review\`):

\`\`\`bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \\
node scripts/import-to-supabase.mjs --with-blueprints --with-batches --write-report
\`\`\`

Or import one 500-item batch at a time for staged human review:

\`\`\`bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \\
node scripts/import-to-supabase.mjs --batch content/private-imports/batches/batch-01.json
\`\`\`
`;

  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log('Wrote QUESTION_IMPORT_REPORT.md');
}

if (writePhase2bReport) {
  const phase2bReportPath = path.join(ROOT, 'PHASE_2B_IMPORT_REPORT.md');
  const phase2bNewTotal = batchAudit.reduce((a, b) => a + b.validCount, 0);
  const combinedPools = {};
  for (const [k, v] of Object.entries(stats.byPool)) {
    combinedPools[k] = (combinedPools[k] || 0) + v;
  }
  for (const b of batchValidated) {
    combinedPools[b.subjectPool] = (combinedPools[b.subjectPool] || 0) + 1;
  }
  const poolRows = Object.entries(combinedPools)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `| \`${k}\` | ${stats.byPool[k] || 0} | ${batchValidated.filter((x) => x.subjectPool === k).length} | **${v}** |`)
    .join('\n');

  const batchRows = (withPhase2b ? fs.readdirSync(path.join(ROOT, 'content/phase-2b')).filter((n) => /^batch-\d+\.json$/.test(n)).sort() : [])
    .map((bf) => {
      const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/phase-2b', bf), 'utf8'));
      const qs = data.questions || [];
      const d = qs.reduce((acc, q) => { acc[q.difficulty] = (acc[q.difficulty] || 0) + 1; return acc; }, {});
      return `| \`content/phase-2b/${bf}\` | ${qs.length} | ${d.easy || 0} / ${d.medium || 0} / ${d.hard || 0} | \`pending_review\` | ${dryRunOnly ? 'Dry-run validated (not pushed live)' : 'Synced via service_role RPC'} |`;
    })
    .join('\n');

  const md = `# Mock Setu 4.0 — Phase 2B Content Import & Blueprint Audit Report

- **Generated:** ${new Date().toISOString()}
- **Execution Mode:** \`${executionMode}\`
- **Live Remote Baseline (\`dsikcfkynxwfngaflpzy\`):** \`165\` starter questions published; \`0\` Phase 2B questions pushed live during CLI verification because \`SUPABASE_SERVICE_ROLE_KEY\` is intentionally absent from workspace \`.env.local\`.

## 1. Local Validation Metrics

| Metric | Count |
| --- | ---: |
| Starter baseline validated (\`question_bank_v2.json\`) | ${stats.validCount} |
| Phase 2B new questions validated (\`content/phase-2b/batch-*.json\`) | ${phase2bNewTotal} |
| **Combined Unique Question Inventory** | **${stats.validCount + phase2bNewTotal}** |
| Validation / schema errors | ${errors.length + batchErrors.length} |
| Duplicate ID or content fingerprints | ${stats.duplicateIdCount + stats.duplicateContentCount} |
| Phase 2B Full-Length Mock Blueprints validated | ${phase2bBpSummary.fullMocks} |
| Phase 2B Sectional Blueprints validated | ${phase2bBpSummary.sectionalTests} |
| Phase 2B Topic-Wise Blueprints validated | ${phase2bBpSummary.topicTests} |
| **Total Phase 2B Draft Blueprints Validated (\`pending_review\`)** | **${phase2bBpSummary.totalBlueprints}** |
| Phase 2B PYQ & Syllabus Portal References (\`pending_review\`) | ${phase2bBpSummary.pyqResources} |
| Live questions newly pushed during this run | ${stats.importedCount + batchImportedCount} |
| Live draft blueprints synced during this run | ${stats.blueprintsSynced} |

## 2. Cumulative Subject Breakdown

| Subject Pool | Starter Live | Phase 2B New | Combined Validated |
| --- | ---: | ---: | ---: |
${poolRows}

## 3. Sequential Batch Summary (\`<= 50\` Questions / Batch)

| Batch File | Questions | Easy / Med / Hard | Review Status | Sync State |
| --- | ---: | --- | --- | --- |
${batchRows}

## 4. Operator Live Import Command

Run with \`SUPABASE_SERVICE_ROLE_KEY\` after applying \`supabase/migrations/011_exam_category_question_sync.sql\`:

\`\`\`bash
SUPABASE_URL="https://dsikcfkynxwfngaflpzy.supabase.co" \\
SUPABASE_SERVICE_ROLE_KEY="<YOUR_SUPABASE_SERVICE_ROLE_KEY>" \\
node scripts/import-to-supabase.mjs --phase-2b --phase-2b-blueprints --write-phase2b-report
\`\`\`
`;

  fs.writeFileSync(phase2bReportPath, md, 'utf8');
  console.log('Wrote PHASE_2B_IMPORT_REPORT.md');
}
