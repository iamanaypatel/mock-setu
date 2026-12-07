#!/usr/bin/env node
/**
 * Post-build security & hygiene gate for dist/.
 * Fails the build if answer keys, service-role keys, source maps, or private import banks appear in dist/.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(import.meta.dirname, '../');
const DIST = path.join(ROOT, 'dist');

assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'dist/index.html missing');
assert.ok(fs.existsSync(path.join(DIST, 'assets/logo.webp')), 'dist/assets/logo.webp missing');
assert.ok(fs.existsSync(path.join(DIST, 'assets/logo.png')), 'dist/assets/logo.png missing');
assert.ok(fs.existsSync(path.join(DIST, 'assets/logo-mark.png')), 'dist/assets/logo-mark.png missing');
assert.ok(fs.existsSync(path.join(DIST, 'assets/favicon.png')), 'dist/assets/favicon.png missing');
assert.ok(fs.existsSync(path.join(DIST, 'robots.txt')), 'dist/robots.txt missing');
assert.ok(fs.existsSync(path.join(DIST, 'sitemap.xml')), 'dist/sitemap.xml missing');

const sitemapText = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
const locs = [...sitemapText.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
assert.ok(locs.length >= 10, 'dist/sitemap.xml must include core public routes');
for (const loc of locs) {
  assert.match(loc, /^https:\/\/[^/]+/, `Sitemap URL must be absolute https:// URL, found: ${loc}`);
}

const robotsText = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
assert.match(robotsText, /^Sitemap:\s*https:\/\/[^\s]+\/sitemap\.xml/m, 'dist/robots.txt must declare an absolute Sitemap URL');

function walk(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  }
  return out;
}

const files = walk(DIST);
for (const file of files) {
  const rel = path.relative(DIST, file);
  assert.equal(rel.endsWith('.map'), false, `Source map forbidden in production dist/: ${rel}`);
  assert.equal(rel.endsWith('.sql'), false, `SQL file forbidden in production dist/: ${rel}`);
  assert.equal(rel.includes('question_bank_v2'), false, `Private bank forbidden in dist/: ${rel}`);
  assert.equal(rel.includes('practice_test_blueprints'), false, `Private blueprints forbidden in dist/: ${rel}`);
  assert.equal(rel.includes('legacy_imports'), false, `Legacy imports forbidden in dist/: ${rel}`);

  if (/\.(js|html|css|json)$/.test(rel)) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(content.includes('SUPABASE_SERVICE_ROLE_KEY'), false, `Service role key env name leaked in ${rel}`);
    assert.equal(content.includes('WELCOME_WEBHOOK_SECRET'), false, `Welcome webhook secret leaked in ${rel}`);
    assert.equal(content.includes('RESEND_API_KEY'), false, `Resend API key name leaked in ${rel}`);
    assert.equal(content.includes('MS-0001'), false, `Starter question stem/ID leaked into client bundle ${rel}`);
    assert.equal(content.includes('mock_setu_question_bank_v1_seed'), false, `Legacy seed leaked in ${rel}`);
  }
}

console.log(`dist/ security verification passed (${files.length} production artifacts checked, 0 leaks, 0 source maps).`);
