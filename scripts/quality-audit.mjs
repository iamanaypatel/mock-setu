#!/usr/bin/env node
/**
 * Automated Content Quality Audit CLI (Mock Setu 4.0 Phase 2)
 * Validates starter bank, batch files, and mock/sectional/topic blueprints and writes CONTENT_QUALITY_REPORT.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { auditBlueprints, auditQuestionSet } from '../src/lib/qualityAudit.js';
import { EXAM_PATTERNS } from '../src/lib/examPatterns.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const QB_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BATCHES_DIR = path.join(ROOT, 'content/private-imports/batches');
const BLUEPRINT_FILES = [
  'content/private-imports/practice_test_blueprints.json',
  'content/private-imports/mock_test_blueprints.json',
  'content/private-imports/sectional_test_blueprints.json',
  'content/private-imports/topic_test_blueprints.json',
];

const starter = JSON.parse(fs.readFileSync(QB_PATH, 'utf8'));
const allQuestions = [...(starter.questions || [])];
const batchFiles = fs.existsSync(BATCHES_DIR)
  ? fs.readdirSync(BATCHES_DIR).filter((f) => /^batch-\d+\.json$/.test(f)).sort()
  : [];

const perSourceRows = [];
let seenIds = new Set();
let seenFps = new Set();

const stAudit = auditQuestionSet(starter.questions || [], seenIds, seenFps);
seenIds = stAudit.seenIds;
seenFps = stAudit.seenFps;
perSourceRows.push({ source: 'question_bank_v2.json', ...stAudit.summary, issueCount: stAudit.issues.length });

const questionMap = new Map((starter.questions || []).map((q) => [q.id, q]));
const allIssues = [...stAudit.issues.map((i) => ({ source: 'question_bank_v2.json', ...i }))];

for (const bf of batchFiles) {
  const raw = JSON.parse(fs.readFileSync(path.join(BATCHES_DIR, bf), 'utf8'));
  const qs = Array.isArray(raw) ? raw : raw.questions || [];
  qs.forEach((q) => {
    allQuestions.push(q);
    if (!questionMap.has(q.id)) questionMap.set(q.id, q);
  });
  const res = auditQuestionSet(qs, seenIds, seenFps);
  seenIds = res.seenIds;
  seenFps = res.seenFps;
  perSourceRows.push({ source: bf, ...res.summary, issueCount: res.issues.length });
  res.issues.forEach((i) => allIssues.push({ source: bf, ...i }));
}

const examMap = new Map((EXAM_PATTERNS || []).map((e) => [e.id, e]));
const bpAuditSummaries = [];
let totalBpIssues = 0;
for (const rel of BLUEPRINT_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  const tests = parsed.tests || [];
  const res = auditBlueprints(tests, questionMap, examMap);
  bpAuditSummaries.push({ file: path.basename(rel), ...res });
  totalBpIssues += res.issues.length;
}

const totalQuestions = perSourceRows.reduce((a, r) => a + r.total, 0);
const totalPassed = perSourceRows.reduce((a, r) => a + r.passed, 0);

const reportLines = [
  '# Mock Setu 4.0 — Automated Content Quality Audit Report',
  '',
  `- **Audit Timestamp:** ${new Date().toISOString()}`,
  `- **Total Questions Audited:** ${totalQuestions}`,
  `- **Passed All Automated Checks:** ${totalPassed} / ${totalQuestions}`,
  `- **Total Question Flagged Issues:** ${allIssues.length}`,
  `- **Total Blueprint Flagged Issues:** ${totalBpIssues}`,
  '',
  '> **Editorial Caveat:** Automated validation verifies schema, numerical arithmetic formulas, option uniqueness, deduplication, translation completeness, provenance fields, and blueprint quotas. Subject-matter accuracy and syllabus alignment still require human Reviewer sign-off before setting `reviewStatus = published`.',
  '',
  '## 1. Per-Source Question Inventory Audit',
  '',
  '| Source File | Input | Passed | Dup IDs | Dup Content | Dup Opts | Bad Answers | Missing/Placeholder Expl | Missing HI | Bad Math | Issues |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...perSourceRows.map((r) =>
    `| \`${r.source}\` | ${r.total} | ${r.passed} | ${r.duplicateIds} | ${r.duplicateContent} | ${r.duplicateOptions} | ${r.invalidAnswers} | ${r.missingOrPlaceholderExplanations} | ${r.missingTranslations} | ${r.numericalErrors} | ${r.issueCount} |`
  ),
  '',
  '## 2. Blueprint & Series Configuration Audit',
  '',
  '| Blueprint File | Total Configured | Passed Quota & Ref Checks | Flagged Issues |',
  '| --- | ---: | ---: | ---: |',
  ...(bpAuditSummaries.length
    ? bpAuditSummaries.map((b) => `| \`${b.file}\` | ${b.totalBlueprints} | ${b.validBlueprints} | ${b.issues.length} |`)
    : ['| _No blueprint files found_ | 0 | 0 | 0 |']),
];

if (allIssues.length) {
  reportLines.push('', '## 3. Sample Flagged Question Issues (First 25)', '');
  allIssues.slice(0, 25).forEach((iss) => {
    reportLines.push(`- \`${iss.source}\` / \`${iss.id}\` [${iss.code}]: ${iss.detail}`);
  });
}

if (totalBpIssues > 0) {
  reportLines.push('', '## 4. Flagged Blueprint Issues', '');
  bpAuditSummaries.forEach((b) => {
    b.issues.slice(0, 15).forEach((bi) => {
      reportLines.push(`- \`${b.file}\` / \`${bi.slug}\`: ${bi.errors.join('; ')}`);
    });
  });
}

fs.writeFileSync(path.join(ROOT, 'CONTENT_QUALITY_REPORT.md'), reportLines.join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ totalQuestions, totalPassed, questionIssues: allIssues.length, totalBpIssues }, null, 2));
if (allIssues.length > 0 || totalBpIssues > 0) {
  process.exitCode = 1;
}
