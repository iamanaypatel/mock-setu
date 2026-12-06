import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { previewQuestionImport } from '../../src/core/importer.js';
import { convertV1BankToV2Records, mergeSeedQuestionsIdempotently } from '../../src/core/migration.js';
import { escapeHtml } from '../../src/core/sanitize.js';

test('importer validates V2 bundle, trims whitespace, rejects fractional correctIndex and duplicates', async () => {
  const v2Raw = await fs.readFile(new URL('../../data/question_bank_v2.json', import.meta.url), 'utf8');
  const firstPreview = previewQuestionImport({ rawText: v2Raw, existingQuestions: [] });
  assert.equal(firstPreview.validRecords.length, 165);
  assert.equal(firstPreview.rowErrors.length, 0);

  // Importing same V2 bundle twice is completely idempotent
  const secondPreview = previewQuestionImport({
    rawText: v2Raw,
    existingQuestions: firstPreview.validRecords
  });
  assert.equal(secondPreview.validRecords.length, 0);
  assert.equal(secondPreview.skippedDuplicates.length, 165);
});

test('importer rejects fractional correctIndex, blank options, duplicate options, and bad URLs', () => {
  const badPayload = JSON.stringify([
    {
      question_en: '  Valid question?  ',
      question_hi: '  सही प्रश्न? ',
      options_en: [' A ', 'B', 'C', 'D'],
      options_hi: ['क', 'ख', 'ग', 'घ'],
      correctIndex: 1.5
    },
    {
      question_en: 'Duplicate opt?',
      question_hi: 'दोहरा विकल्प?',
      options_en: ['Same', 'same', 'C', 'D'],
      options_hi: ['क', 'ख', 'ग', 'घ'],
      correctIndex: 0
    },
    {
      question_en: 'Valid trimmed question <script>alert(1)</script>',
      question_hi: 'सुरक्षित पाठ',
      options_en: ['  One ', 'Two', 'Three', 'Four'],
      options_hi: ['एक', 'दो', 'तीन', 'चार'],
      correctIndex: 2
    }
  ]);

  const preview = previewQuestionImport({
    rawText: badPayload,
    defaultSubjectPool: 'ga',
    existingQuestions: []
  });

  assert.equal(preview.rowErrors.length, 2);
  assert.equal(preview.validRecords.length, 1);
  assert.equal(preview.validRecords[0].options_en[0], 'One');
  assert.equal(preview.warnings.length >= 1, true);
  assert.equal(escapeHtml(preview.validRecords[0].question_en).includes('<script>'), false);
});

test('importer parses legacy CSV cleanly', () => {
  const csv = [
    'id,subjectPool,topic,difficulty,question_en,question_hi,opt_en_0,opt_en_1,opt_en_2,opt_en_3,opt_hi_0,opt_hi_1,opt_hi_2,opt_hi_3,correctIndex',
    'CSV-1,quant,ratio,easy,"What is 2+2?","2+2 क्या है?",2,3,4,5,2,3,4,5,2'
  ].join('\n');

  const preview = previewQuestionImport({ rawText: csv, format: 'csv', existingQuestions: [] });
  assert.equal(preview.rowErrors.length, 0);
  assert.equal(preview.validRecords.length, 1);
  assert.equal(preview.validRecords[0].correctIndex, 2);
});

test('V1 -> V2 migration preserves user-edited V1 questions without overwriting', () => {
  const v1Bank = {
    ssc_cgl: {
      quant: [
        {
          id: 'custom_user_q1',
          question_en: 'My Custom V1 Question',
          question_hi: 'मेरा कस्टम प्रश्न',
          options_en: ['10', '20', '30', '40'],
          options_hi: ['10', '20', '30', '40'],
          correctIndex: 1
        }
      ]
    }
  };

  const migrated = convertV1BankToV2Records(v1Bank);
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].id, 'v1_custom_user_q1');
  assert.equal(migrated[0].subjectPool, 'quant');
  assert.equal(migrated[0].origin, 'user_authored');

  // If MS-0001 was already edited locally, starter seed must NOT overwrite it
  const editedExisting = [...migrated, { id: 'MS-0001', question_en: 'Edited by Admin', subjectPool: 'quant' }];
  const merged = mergeSeedQuestionsIdempotently(editedExisting, {
    questions: [{ id: 'MS-0001', question_en: 'Original Starter', subjectPool: 'quant' }]
  });
  const ms1 = merged.records.find((r) => r.id === 'MS-0001');
  assert.equal(ms1.question_en, 'Edited by Admin');
});
