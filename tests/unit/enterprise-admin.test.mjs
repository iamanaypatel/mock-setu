/**
 * Mock Setu 4.0 Enterprise Admin Panel Unit Tests:
 * Validates tabular CSV/XLSX mapping helpers, downloadable templates,
 * CSV formula-injection neutralization, lazy admin routing, and SQL parity.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  dryRunImport,
  extractRawCsvTable,
  mapTabularRecordToQuestion,
  normalizeMappedAnswerIndex,
  validateQuestionInput,
} from '../../src/lib/validation.js';
import { arrayToCsv, csvEscapeCell } from '../../src/features/admin/adminUtils.js';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('Bulk import JSON & CSV templates validate cleanly with subtopics and explanations', () => {
  const jsonTpl = fs.readFileSync(path.join(ROOT, 'public/content/templates/question_import_template.json'), 'utf8');
  const csvTpl = fs.readFileSync(path.join(ROOT, 'public/content/templates/question_import_template.csv'), 'utf8');

  const resJson = dryRunImport(jsonTpl);
  assert.equal(resJson.ok, true);
  assert.equal(resJson.valid.length, 2);
  assert.equal(resJson.errors.length, 0);
  assert.equal(resJson.valid[0].subtopic, 'successive_change');

  const resCsv = dryRunImport(csvTpl);
  assert.equal(resCsv.ok, true);
  assert.equal(resCsv.valid.length, 2);
  assert.equal(resCsv.errors.length, 0);
  assert.equal(resCsv.valid[1].subtopic, 'fundamental_rights');
});

test('Tabular field mapping supports custom CSV/XLSX columns and 0-3, A-D, or 1-4 answer encoding', () => {
  assert.equal(normalizeMappedAnswerIndex('A', false), 0);
  assert.equal(normalizeMappedAnswerIndex('D', false), 3);
  assert.equal(normalizeMappedAnswerIndex(2, false), 2);
  assert.equal(normalizeMappedAnswerIndex(4, true), 3);
  assert.equal(normalizeMappedAnswerIndex('1', true), 0);

  const table = extractRawCsvTable('QID,Stem,A,B,C,D,Ans\nX-1,"2+2=?",3,4,5,6,B');
  assert.equal(table.headers.length, 7);
  assert.equal(table.records.length, 1);

  const mapped = mapTabularRecordToQuestion(
    table.records[0],
    {
      id: 'QID',
      question_en: 'Stem',
      opt_en_0: 'A',
      opt_en_1: 'B',
      opt_en_2: 'C',
      opt_en_3: 'D',
      correctIndex: 'Ans',
    },
    { defaultPool: 'quant', defaultTopic: 'arithmetic', defaultSubtopic: 'addition' }
  );
  const check = validateQuestionInput(mapped);
  assert.equal(check.ok, true);
  assert.equal(check.question.correctIndex, 1);
  assert.equal(check.question.subtopic, 'addition');
});

test('XSS executable markup is rejected in subtopic and CSV export neutralizes formula injection', () => {
  const badSub = validateQuestionInput({
    id: 'BAD-SUB-1',
    subjectPool: 'quant',
    topic: 'algebra',
    subtopic: '<script>alert(1)</script>',
    question_en: 'Test',
    options_en: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
  });
  assert.equal(badSub.ok, false);

  assert.equal(csvEscapeCell('=CMD()'), "'=CMD()");
  assert.equal(csvEscapeCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
  assert.equal(csvEscapeCell('-1+1'), "'-1+1");
  assert.equal(csvEscapeCell('@evil'), "'@evil");
  const csv = arrayToCsv(['id', 'formula'], [['Q1', '=HYPERLINK("http://evil")']]);
  assert.ok(csv.includes("'=HYPERLINK("));
});

test('Admin console stays lazy-loaded out of initial main bundle and migration 009 is synced in ALL_IN_ONE_SETUP', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  assert.equal(mainSrc.includes("from './features/admin/adminView.js'"), false, 'main.js must not statically import adminView.js');
  assert.ok(mainSrc.includes("await import('./features/admin/adminView.js')"), 'main.js must lazy-import adminView.js on /admin navigation');

  const allInOne = fs.readFileSync(path.join(ROOT, 'supabase/ALL_IN_ONE_SETUP.sql'), 'utf8');
  assert.ok(allInOne.includes('009_enterprise_admin_panel.sql'), 'ALL_IN_ONE_SETUP.sql must include migration 009');
  assert.ok(allInOne.includes('get_admin_dashboard_analytics_cms'));
  assert.ok(allInOne.includes('set_user_account_status_cms'));
});

test('Milestone 2A RPC hygiene & deterministic math validator regression checks', async () => {
  const qSrc = fs.readFileSync(path.join(ROOT, 'src/features/admin/adminQuestionsSection.js'), 'utf8');
  assert.equal(qSrc.includes('bulk_transition_question_status_cms'), false, 'Must use bulk_transition_questions_cms matching SQL');
  assert.ok(qSrc.includes('bulk_transition_questions_cms'));

  const dashSrc = fs.readFileSync(path.join(ROOT, 'src/features/admin/adminDashboardSection.js'), 'utf8');
  assert.ok(dashSrc.includes('p_start_date'));
  assert.ok(dashSrc.includes('p_end_date'));

  const viewSrc = fs.readFileSync(path.join(ROOT, 'src/features/admin/adminView.js'), 'utf8');
  assert.ok(viewSrc.includes('p_start_date: null'));

  const { verifyDeterministicMath } = await import('../../src/lib/qualityAudit.js');
  assert.equal(verifyDeterministicMath({ question_en: 'Find 15% of 240.', options_en: ['31', '46', '41', '36'], correctIndex: 3 }).ok, true);
  assert.equal(verifyDeterministicMath({ question_en: 'Find 15% of 240.', options_en: ['31', '46', '41', '36'], correctIndex: 0 }).ok, false);
  assert.equal(verifyDeterministicMath({ question_en: 'An item costs ₹200. Find the selling price at 10% profit.', options_en: ['220', '200', '230', '210'], correctIndex: 0 }).ok, true);
  assert.equal(verifyDeterministicMath({ question_en: 'If each letter is replaced by the next alphabet letter (Z→A), how is TRAIN coded?', options_en: ['SQZHM', 'VTCKP', 'USBJO', 'TRAIN'], correctIndex: 0 }).ok, false);

  const taxSrc = fs.readFileSync(path.join(ROOT, 'src/features/admin/adminTaxonomySection.js'), 'utf8');
  assert.ok(taxSrc.includes('openCategoryEditModal'));
  assert.ok(taxSrc.includes('openExamEditModal'));
  assert.ok(taxSrc.includes('openUpdateCategoryQuestionsModal'));
  assert.ok(taxSrc.includes('Update Questions'));
  assert.equal(/el\('td',\s*\{\s*className:\s*'row'/.test(taxSrc), false, 'td elements must never use flex .row directly');

  const qBankSrc = fs.readFileSync(path.join(ROOT, 'src/features/admin/adminQuestionsSection.js'), 'utf8');
  assert.ok(qBankSrc.includes('selectAllMatchingQuestions'));
  assert.ok(qBankSrc.includes('Select All Pending Review'));
  assert.ok(qBankSrc.includes('Approve & Publish All'));
  assert.ok(qBankSrc.includes('runChunkedTransition'));
  assert.ok(qBankSrc.includes('Assign Exam Categories'));

  const { getCompatibleExamIdsForSubject, getExamsForCategory, getSubjectPoolsForExam } = await import('../../src/lib/examPatterns.js');
  assert.ok(getCompatibleExamIdsForSubject('quant').includes('ssc_cgl'));
  assert.ok(getCompatibleExamIdsForSubject('home_science').includes('up_tgt_home_science'));
  assert.ok(getExamsForCategory('ssc').some((e) => e.id === 'ssc_cgl'));
  assert.ok(getSubjectPoolsForExam('ssc_cgl').includes('quant'));

  const starter = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/private-imports/question_bank_v2.json'), 'utf8'));
  assert.equal(starter.questions.every((q) => Array.isArray(q.examCompatibility) && q.examCompatibility.length > 0), true, 'Every starter question must carry examCompatibility');

  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/components/shell.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(shellSrc.includes('createBrandLoader'));
  assert.ok(shellSrc.includes('flashWindowTransitionLoader'));
  assert.ok(mainSrc.includes('createBrandLoader'));
  assert.ok(mainSrc.includes('flashWindowTransitionLoader'));
  assert.ok(mainSrc.includes('visibilitychange'));
  assert.ok(htmlSrc.includes('/assets/logo-mark.webp'));
  assert.ok(htmlSrc.includes('/assets/favicon.png'));
});
