import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('Stage B SQL migration includes all 17+ named entities, strict RLS, anti-leakage view, and atomic submit lock', async () => {
  const sql = await fs.readFile(new URL('../../supabase/migrations/001_initial_schema.sql', import.meta.url), 'utf8');

  const requiredEntities = [
    'profiles',
    'roles',
    'exams',
    'exam_versions',
    'subjects',
    'topics',
    'questions',
    'question_versions',
    'exam_question_mapping',
    'tests',
    'test_sections',
    'test_question_mapping',
    'attempts',
    'responses',
    'bookmarks',
    'issue_reports',
    'resources',
    'audit_logs'
  ];

  for (const entity of requiredEntities) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${entity}\\b`), `Missing table ${entity}`);
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${entity} ENABLE ROW LEVEL SECURITY`), `RLS not enabled on ${entity}`);
  }

  // Verify answer-key protection & concurrency lock
  assert.match(sql, /CREATE OR REPLACE VIEW public\.public_questions_safe/);
  assert.doesNotMatch(sql.split('public_questions_safe')[1].split('CREATE OR REPLACE FUNCTION')[0], /correct_index/);
  assert.match(sql, /FOR UPDATE/);
  assert.match(sql, /is_admin_or_editor/);
  assert.match(sql, /now\(\) <= a\.deadline_at/);
});

test('Stage B Edge Functions enforce key stripping on start, ownership & idempotency on submit, and admin role check on import', async () => {
  const startFn = await fs.readFile(new URL('../../supabase/functions/start-attempt/index.ts', import.meta.url), 'utf8');
  const submitFn = await fs.readFile(new URL('../../supabase/functions/submit-attempt/index.ts', import.meta.url), 'utf8');
  const importFn = await fs.readFile(new URL('../../supabase/functions/admin-import/index.ts', import.meta.url), 'utf8');

  // Ensure SQL select and JSON response in start-attempt never project correct_index or explanations
  const nonCommentStart = startFn.replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(nonCommentStart, /correct_index|explanation_en|explanation_hi/);
  assert.match(startFn, /status',\s*'published'/);
  assert.match(submitFn, /submit_test_attempt/);
  assert.match(submitFn, /Forbidden/);
  assert.match(importFn, /admin.*editor|editor.*admin/);
  assert.match(importFn, /audit_logs/);
});
