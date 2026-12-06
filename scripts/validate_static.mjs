#!/usr/bin/env node
/**
 * Static asset, module import, JSON manifest, and Vercel deployment hygiene validator.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

// 1. Ensure sensitive/kit files are NOT inside public/
const forbiddenInPublic = [
  'MASTER_PROMPT.md',
  'VERCEL_SETUP.md',
  'README.md',
  'question_bank_v2.json',
  'practice_test_blueprints.json',
  'legacy_imports',
  '.env',
];
for (const name of forbiddenInPublic) {
  assert.equal(
    fs.existsSync(path.join(PUBLIC_DIR, name)),
    false,
    `Forbidden non-public asset found in public/: ${name}`
  );
}

// 2. Verify vercel.json & .gitignore
const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
assert.equal(vercelCfg.framework, null, 'vercel.json framework must be null');
assert.equal(vercelCfg.outputDirectory, 'public', 'vercel.json outputDirectory must be public');
assert.ok(fs.existsSync(path.join(ROOT, '.gitignore')), '.gitignore must exist');

// 3. Check index.html asset references
const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
const assetRefs = [...html.matchAll(/(?:src|href)=["'](\.[^"']+)["']/g)].map((m) => m[1]);
for (const ref of assetRefs) {
  const resolved = path.resolve(PUBLIC_DIR, ref);
  assert.ok(fs.existsSync(resolved), `Missing referenced asset in index.html: ${ref}`);
}

// 4. Verify all JS relative ES module imports resolve to existing files
function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files = files.concat(walk(full));
    else files.push(full);
  }
  return files;
}

const jsFiles = walk(path.join(PUBLIC_DIR, 'js')).filter((f) => f.endsWith('.js'));
for (const jsFile of jsFiles) {
  const src = fs.readFileSync(jsFile, 'utf8');
  const imports = [...src.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
  for (const imp of imports) {
    const resolved = path.resolve(path.dirname(jsFile), imp);
    assert.ok(fs.existsSync(resolved), `Broken import "${imp}" in ${path.relative(ROOT, jsFile)}`);
  }
}

// 5. Validate starter_manifest.json & catalog_config.json
const starter = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'data/starter_manifest.json'), 'utf8'));
assert.equal(starter.questions.length, 165, 'Starter manifest must have 165 questions');
assert.equal(starter.blueprints.length, 4, 'Starter manifest must have 4 blueprints');

const catalog = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'data/catalog_config.json'), 'utf8'));
const examIds = new Set(catalog.exams.map((e) => e.id));
for (const requiredId of ['ssc_cgl', 'ssc_chsl', 'ssc_gd', 'ssc_cpo', 'ibps_po', 'sbi_clerk', 'rrb_ntpc', 'rrb_group_d']) {
  assert.ok(examIds.has(requiredId), `Missing preserved core exam ID: ${requiredId}`);
}

// 6. Verify all assets in public/assets exist
for (const asset of ['logo.webp', 'logo.svg', 'logo-mark.webp', 'logo-mark.svg', 'favicon.png']) {
  assert.ok(fs.existsSync(path.join(PUBLIC_DIR, 'assets', asset)), `Missing brand asset: ${asset}`);
}

console.log(`Static validation passed: ${jsFiles.length} JS modules, ${assetRefs.length} HTML asset refs, ${starter.questions.length} starter questions, ${catalog.exams.length} exam configs.`);
