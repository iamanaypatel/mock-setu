/**
 * Mock Setu 4.0 Unit & Verification Tests:
 * - Full 5,000-question batch expansion validation, deduplication & mathematical invariants
 * - Safe PWA Service Worker isolation, Web Manifest, & Vercel rewrite rules
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeQuestionFingerprint, validateQuestionInput } from '../../src/lib/validation.js';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('5,000-question expansion batches pass schema, deduplication, bilingual & origin rules', () => {
  const starter = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/private-imports/question_bank_v2.json'), 'utf8'));
  const batchesDir = path.join(ROOT, 'content/private-imports/batches');
  const files = fs.readdirSync(batchesDir).filter((f) => /^batch-\d+\.json$/.test(f)).sort();

  assert.equal(files.length, 10, 'Expected 10 x 500 expansion batches');

  const ids = new Set();
  const fps = new Set();

  for (const q of starter.questions || []) {
    const check = validateQuestionInput(q);
    assert.equal(check.ok, true, `Starter question ${q.id} failed validation`);
    ids.add(check.question.id);
    fps.add(computeQuestionFingerprint(check.question));
  }

  let expansionTotal = 0;
  for (const file of files) {
    const batch = JSON.parse(fs.readFileSync(path.join(batchesDir, file), 'utf8'));
    assert.equal(batch.questions.length, 500, `${file} must hold exactly 500 questions`);
    for (const q of batch.questions) {
      const check = validateQuestionInput(q);
      assert.equal(check.ok, true, `${file} ${q.id} failed validation: ${check.errors?.join('; ')}`);
      assert.equal(q.origin, 'original_practice', `${q.id} must be original_practice`);
      assert.equal(q.reviewStatus, 'pending_review', `${q.id} must start in pending_review`);
      assert.ok(q.question_hi && q.question_hi.trim().length > 0, `${q.id} missing question_hi`);
      assert.ok(q.explanation_en && q.explanation_en.trim().length > 0, `${q.id} missing explanation_en`);
      assert.ok(q.explanation_hi && q.explanation_hi.trim().length > 0, `${q.id} missing explanation_hi`);

      const fp = computeQuestionFingerprint(check.question);
      assert.equal(ids.has(q.id), false, `Duplicate question ID ${q.id}`);
      assert.equal(fps.has(fp), false, `Duplicate content fingerprint for ${q.id}`);
      ids.add(q.id);
      fps.add(fp);
      expansionTotal += 1;
    }
  }

  assert.equal(expansionTotal, 5000);
  assert.equal(ids.size, 5165);
});

test('Installable PWA manifest, safe service worker exclusions & Vercel rewrites comply cleanly', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.short_name, 'Mock Setu');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.theme_color, '#1D4ED8');
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.src === '/assets/icon-192.png'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.src === '/assets/icon-512.png'));
  assert.ok(fs.existsSync(path.join(ROOT, 'public/assets/icon-192.png')));
  assert.ok(fs.existsSync(path.join(ROOT, 'public/assets/icon-512.png')));

  const swSrc = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  for (const requiredGuard of [
    "request.method !== 'GET'",
    "request.mode === 'navigate'",
    'url.origin !== self.location.origin',
    '/rest/',
    '/auth/',
    '/api/',
    'admin',
    'dashboard',
    'attempt',
    'results',
    'authorization',
  ]) {
    assert.ok(swSrc.includes(requiredGuard), `Service worker missing security boundary guard: ${requiredGuard}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercel.rewrites[0].source.includes('manifest\\.webmanifest'), 'vercel.json must exclude manifest from SPA fallback');
  assert.ok(vercel.rewrites[0].source.includes('sw\\.js'), 'vercel.json must exclude sw.js from SPA fallback');
  assert.ok(vercel.headers.some((h) => h.source === '/sw.js'), 'vercel.json must set Cache-Control on /sw.js');
});
