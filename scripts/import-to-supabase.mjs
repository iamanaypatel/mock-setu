#!/usr/bin/env node
/**
 * Private Server-Side Importer: Validates content/private-imports/question_bank_v2.json
 * and practice_test_blueprints.json, then imports via the service_role-only
 * `public.import_question_service` RPC (and optionally `public.import_test_blueprint_service`
 * when `--with-blueprints` is passed).
 *
 * Security guarantees:
 * - Never exposes `private_assessment` schema to PostgREST/REST.
 * - Never exposes answer keys or explanations to `anon` or ordinary `authenticated` roles.
 * - Always imports into `pending_review` / `draft` workflow state (never auto-publishes).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { validateQuestionInput } from '../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const QB_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BP_PATH = path.join(ROOT, 'content/private-imports/practice_test_blueprints.json');

const dryRunOnly = process.argv.includes('--dry-run');
const withBlueprints = process.argv.includes('--with-blueprints');
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const qb = JSON.parse(fs.readFileSync(QB_PATH, 'utf8'));
const bp = JSON.parse(fs.readFileSync(BP_PATH, 'utf8'));

const seenIds = new Set();
const validated = [];
const errors = [];

for (const raw of qb.questions || []) {
  const res = validateQuestionInput(raw);
  if (!res.ok) {
    errors.push({ id: raw?.id, errors: res.errors });
  } else if (seenIds.has(res.question.id)) {
    errors.push({ id: res.question.id, errors: ['Duplicate ID inside question_bank_v2.json'] });
  } else {
    seenIds.add(res.question.id);
    // Force pending_review regardless of input reviewStatus
    res.question.reviewStatus = 'pending_review';
    validated.push(res.question);
  }
}

const blueprintErrors = [];
for (const tst of bp.tests || []) {
  if (!tst?.slug || !Array.isArray(tst.sections) || tst.sections.length === 0) {
    blueprintErrors.push({ slug: tst?.slug || '<missing>', error: 'Missing slug or sections' });
    continue;
  }
  for (const sec of tst.sections) {
    for (const qid of sec.questionIds || []) {
      if (!seenIds.has(qid)) {
        blueprintErrors.push({ slug: tst.slug, error: `Missing referenced question ${qid}` });
      }
    }
  }
}

console.log(
  `Dry-run validation: ${validated.length} valid questions, ${errors.length} invalid questions, ` +
    `${(bp.tests || []).length} blueprints, ${blueprintErrors.length} blueprint integrity issues.`
);

if (errors.length > 0 || blueprintErrors.length > 0) {
  console.error(JSON.stringify({ questionErrors: errors.slice(0, 10), blueprintErrors: blueprintErrors.slice(0, 10) }, null, 2));
  process.exit(1);
}

if (dryRunOnly) {
  console.log('Dry run complete (--dry-run). No remote database writes executed.');
  process.exit(0);
}

if (!supabaseUrl || !serviceKey) {
  console.error('Missing SUPABASE_URL (or VITE_SUPABASE_URL) or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let importedCount = 0;
let unchangedCount = 0;

for (const q of validated) {
  const { data, error } = await admin.rpc('import_question_service', { p_payload: q });
  if (error) {
    throw new Error(`import_question_service failed on ${q.id}: ${error.message}`);
  }
  if (data?.unchanged) unchangedCount += 1;
  else importedCount += 1;
}

console.log(
  `Questions processed via import_question_service: ${importedCount} created/updated (pending_review), ${unchangedCount} unchanged.`
);

if (withBlueprints) {
  let bpCount = 0;
  for (const tst of bp.tests || []) {
    const { data, error } = await admin.rpc('import_test_blueprint_service', { p_payload: tst });
    if (error) {
      throw new Error(`import_test_blueprint_service failed on ${tst.slug}: ${error.message}`);
    }
    bpCount += 1;
    console.log(`Blueprint draft synced: ${data?.slug} (status=${data?.status || 'draft'}, mapped=${data?.mapped ?? 0})`);
  }
  console.log(`Imported ${bpCount} blueprint drafts. Approve items & run publish_test in /admin CMS before public launch.`);
} else {
  console.log(`Blueprints verified (${(bp.tests || []).length} available). Re-run with --with-blueprints to sync draft test shells.`);
}
