#!/usr/bin/env node
/**
 * Private CLI Importer: Validates content/private-imports/question_bank_v2.json
 * and practice_test_blueprints.json and imports them strictly into the Supabase
 * pending_review queue (requires server-only SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { validateQuestionInput } from '../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const QB_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BP_PATH = path.join(ROOT, 'content/private-imports/practice_test_blueprints.json');

const dryRunOnly = process.argv.includes('--dry-run');
const supabaseUrl = process.env.SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const qb = JSON.parse(fs.readFileSync(QB_PATH, 'utf8'));
const bp = JSON.parse(fs.readFileSync(BP_PATH, 'utf8'));

const validated = [];
const errors = [];
for (const raw of qb.questions || []) {
  const res = validateQuestionInput(raw);
  if (!res.ok) errors.push({ id: raw?.id, errors: res.errors });
  else {
    // Enforce pending_review regardless of input status
    res.question.reviewStatus = 'pending_review';
    validated.push(res.question);
  }
}

console.log(`Dry-run validation: ${validated.length} valid, ${errors.length} invalid out of ${(qb.questions || []).length} starter items.`);
if (errors.length > 0) {
  console.error(JSON.stringify(errors.slice(0, 10), null, 2));
  process.exit(1);
}

if (dryRunOnly) {
  console.log('Dry run complete (--dry-run). No remote database writes executed.');
  process.exit(0);
}

if (!supabaseUrl || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey);

for (const q of validated) {
  const { error: qErr } = await admin.from('questions').upsert({
    id: q.id,
    subject_pool: q.subjectPool,
    topic: q.topic,
    difficulty: q.difficulty,
    origin: q.origin,
    source_title: q.sourceTitle,
    source_url: q.sourceUrl,
    review_status: 'pending_review',
    tags: q.tags,
    current_version: 1,
  }, { onConflict: 'id' });
  if (qErr) throw qErr;

  const { data: qv, error: vErr } = await admin.from('question_versions').upsert({
    question_id: q.id,
    version: 1,
    question_en: q.question_en,
    question_hi: q.question_hi,
    options_en: q.options_en,
    options_hi: q.options_hi,
  }, { onConflict: 'question_id,version' }).select('id').single();
  if (vErr) throw vErr;

  const { error: akErr } = await admin.schema('private_assessment').from('answer_keys').upsert({
    question_version_id: qv.id,
    question_id: q.id,
    correct_index: q.correctIndex,
    explanation_en: q.explanation_en,
    explanation_hi: q.explanation_hi,
  }, { onConflict: 'question_version_id' });
  if (akErr) throw akErr;
}

console.log(`Imported ${validated.length} questions into Supabase pending_review queue. Blueprints present: ${(bp.tests || []).length} (create/review via Admin CMS before publishing).`);
