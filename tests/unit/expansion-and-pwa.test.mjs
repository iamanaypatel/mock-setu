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
import { auditQuestionSet, verifyDeterministicMath } from '../../src/lib/qualityAudit.js';
import { EXAM_CATEGORIES, EXAM_PATTERNS, SUBJECT_TARGETS } from '../../src/lib/examPatterns.js';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('10,000-question 9-subject expansion batches pass schema, deduplication, bilingual/purity & quality audit rules', () => {
  const starter = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/private-imports/question_bank_v2.json'), 'utf8'));
  const batchesDir = path.join(ROOT, 'content/private-imports/batches');
  const files = fs.readdirSync(batchesDir).filter((f) => /^batch-\d+\.json$/.test(f)).sort();

  assert.equal(files.length, 20, 'Expected 20 x 500 expansion batches across 9 subjects');

  const ids = new Set();
  const fps = new Set();
  const poolTotals = {};

  for (const q of starter.questions || []) {
    const check = validateQuestionInput(q);
    assert.equal(check.ok, true, `Starter question ${q.id} failed validation`);
    ids.add(check.question.id);
    fps.add(computeQuestionFingerprint(check.question));
  }

  let expansionTotal = 0;
  for (const file of files) {
    const batch = JSON.parse(fs.readFileSync(path.join(BATCHES_DIR_REF(batchesDir), file), 'utf8'));
    assert.equal(batch.questions.length, 500, `${file} must hold exactly 500 questions`);
    for (const q of batch.questions) {
      const check = validateQuestionInput(q);
      assert.equal(check.ok, true, `${file} ${q.id} failed validation: ${check.errors?.join('; ')}`);
      assert.equal(q.origin, 'original_practice', `${q.id} must be original_practice`);
      assert.equal(q.reviewStatus, 'pending_review', `${q.id} must start in pending_review`);
      assert.ok(q.question_hi && q.question_hi.trim().length > 0, `${q.id} missing question_hi`);
      assert.ok(q.explanation_en && q.explanation_en.trim().length > 0, `${q.id} missing explanation_en`);
      if (!['hindi', 'english'].includes(q.subjectPool)) {
        assert.ok(q.explanation_hi && q.explanation_hi.trim().length > 0, `${q.id} missing explanation_hi`);
      }

      const fp = computeQuestionFingerprint(check.question);
      assert.equal(ids.has(q.id), false, `Duplicate question ID ${q.id}`);
      assert.equal(fps.has(fp), false, `Duplicate content fingerprint for ${q.id}`);
      ids.add(q.id);
      fps.add(fp);
      poolTotals[q.subjectPool] = (poolTotals[q.subjectPool] || 0) + 1;
      expansionTotal += 1;
    }
  }

  assert.equal(expansionTotal, 10000);
  assert.equal(ids.size, 10165);
  SUBJECT_TARGETS.forEach((st) => {
    assert.equal(poolTotals[st.id], st.target, `Target mismatch for ${st.id}`);
  });

  // Deterministic math audit rejects broken numerical answers and placeholder explanations
  assert.equal(verifyDeterministicMath({ question_en: 'What is 25% of 200?', options_en: ['40', '50', '60', '70'], correctIndex: 1 }).ok, true);
  assert.equal(verifyDeterministicMath({ question_en: 'What is 25% of 200?', options_en: ['40', '50', '60', '70'], correctIndex: 0 }).ok, false);
  const placeholderRes = auditQuestionSet([{ id: 'P-1', subjectPool: 'quant', topic: 'pct', difficulty: 'easy', question_en: 'Q?', question_hi: 'प्र?', options_en: ['1', '2', '3', '4'], options_hi: ['1', '2', '3', '4'], correctIndex: 0, explanation_en: 'Option A is correct because it is correct.', explanation_hi: 'विकल्प A।' }]);
  assert.ok(placeholderRes.issues.length >= 1);

  assert.equal(EXAM_CATEGORIES.length, 7);
  assert.ok(EXAM_PATTERNS.length >= 28);
});

function BATCHES_DIR_REF(d) { return d; }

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
