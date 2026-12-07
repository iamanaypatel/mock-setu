#!/usr/bin/env node
/**
 * CLI Test Creation & Publishing Utility for Mock Setu 3.0.
 *
 * Commands:
 *   list                 List tests and current statuses from Supabase
 *   sync-blueprints      Import/update draft test blueprints from practice_test_blueprints.json
 *   publish --slug <s>   Run server-enforced publish_test RPC for a specific test slug
 *
 * Uses SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY (server-only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const BP_PATH = path.join(ROOT, 'content/private-imports/practice_test_blueprints.json');
const cmd = process.argv[2] || 'help';

function readArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : '';
}

function requireAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

if (cmd === 'list') {
  const admin = requireAdminClient();
  const { data, error } = await admin
    .from('tests')
    .select('id, slug, title_en, mode, status, current_version, is_public, is_ranked_eligible')
    .order('created_at', { ascending: false });
  if (error) {
    console.error(error.message);
    process.exit(1);
  }
  console.table(data || []);
} else if (cmd === 'sync-blueprints') {
  const admin = requireAdminClient();
  const bp = JSON.parse(fs.readFileSync(BP_PATH, 'utf8'));
  for (const tst of bp.tests || []) {
    const { data, error } = await admin.rpc('import_test_blueprint_service', { p_payload: tst });
    if (error) {
      console.error(`Failed syncing ${tst.slug}: ${error.message}`);
      process.exit(1);
    }
    console.log(`Synced draft test: ${data.slug} (status=${data.status}, mapped=${data.mapped})`);
  }
} else if (cmd === 'publish') {
  const slug = readArg('--slug');
  if (!slug) {
    console.error('Usage: node scripts/manage-tests.mjs publish --slug <test-slug>');
    process.exit(1);
  }
  const admin = requireAdminClient();
  const { data: tst, error: findErr } = await admin.from('tests').select('id, slug, status').eq('slug', slug).maybeSingle();
  if (findErr || !tst) {
    console.error(findErr?.message || `Test slug "${slug}" not found`);
    process.exit(1);
  }
  const { data: pub, error: pubErr } = await admin.rpc('publish_test', { p_test_id: tst.id });
  if (pubErr) {
    console.error(`Publish rejected by server gate: ${pubErr.message}`);
    process.exit(1);
  }
  console.log(`Published successfully:`, pub);
} else {
  console.log(`Mock Setu 3.0 Test Utility
Usage:
  node scripts/manage-tests.mjs list
  node scripts/manage-tests.mjs sync-blueprints
  node scripts/manage-tests.mjs publish --slug <slug>`);
}
