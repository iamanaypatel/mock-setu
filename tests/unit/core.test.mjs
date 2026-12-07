import test from 'node:test';
import assert from 'node:assert/strict';

import { PALETTE_STATES } from '../../src/lib/config.js';
import { addFractions, formatRationalDisplay, formatRationalExact, mulFractionInt, subFractions } from '../../src/lib/fraction.js';
import { dryRunImport, hasExecutableMarkup, validateQuestionInput } from '../../src/lib/validation.js';
import { pickOptions, pickText, resolveSectionLang } from '../../src/i18n/strings.js';
import { computePaletteState, ServerCbtEngine, summarizePalette } from '../../src/features/cbt/cbtEngine.js';
import { BACKEND_ERROR_KINDS, classifyBackendError } from '../../src/lib/backendDiagnostics.js';
import { extractUserProfileMeta, resolvePostAuthRoute } from '../../src/features/auth/authService.js';
import { buildSitemapXml, resolveCanonicalSiteUrl } from '../../scripts/generate-sitemap.mjs';

test('Rational fraction arithmetic: exact 1/3 penalties without floating point drift', () => {
  const threeWrong = mulFractionInt({ numerator: 1, denominator: 3 }, 3);
  assert.equal(formatRationalExact(threeWrong.numerator, threeWrong.denominator), '1');
  const oneRightThreeWrong = subFractions({ numerator: 1, denominator: 1 }, threeWrong);
  assert.equal(formatRationalExact(oneRightThreeWrong.numerator, oneRightThreeWrong.denominator), '0');
  assert.equal(formatRationalDisplay(-2, 3), '-0.67');
  assert.equal(formatRationalExact(addFractions({ numerator: 1, denominator: 4 }, { numerator: 3, denominator: 4 }).numerator, 1), '1');
});

test('Validation & dry-run importer enforce strict types, XSS rejection, duplicates, and pending_review', () => {
  assert.equal(hasExecutableMarkup('<script>alert(1)</script>'), true);
  assert.equal(hasExecutableMarkup('Find $x^2 + 1$'), false);

  const frac = validateQuestionInput({
    id: 'Q-1',
    subjectPool: 'quant',
    question_en: 'Test',
    options_en: ['A', 'B', 'C', 'D'],
    correctIndex: 1.5,
  });
  assert.equal(frac.ok, false);

  const batch = dryRunImport([
    {
      id: 'NEW-1',
      subjectPool: 'quant',
      question_en: '  What is 2 + 2? ',
      options_en: [' 2 ', ' 3 ', ' 4 ', ' 5 '],
      correctIndex: 2,
      reviewStatus: 'published', // Must be forced back to pending_review on import
    },
    {
      id: 'NEW-1', // duplicate ID
      subjectPool: 'quant',
      question_en: 'Other?',
      options_en: ['1', '2', '3', '4'],
      correctIndex: 0,
    },
    {
      id: 'BAD-XSS',
      subjectPool: 'quant',
      question_en: '<img src=x onerror=alert(1)>',
      options_en: ['1', '2', '3', '4'],
      correctIndex: 0,
    },
  ]);

  assert.equal(batch.ok, true);
  assert.equal(batch.valid.length, 1);
  assert.equal(batch.valid[0].reviewStatus, 'pending_review');
  assert.equal(batch.duplicates.length, 1);
  assert.equal(batch.errors.length, 1);
});

test('Bilingual resolver respects english_only section policy', () => {
  assert.equal(resolveSectionLang('hi', 'english_only'), 'en');
  assert.equal(resolveSectionLang('hi', 'bilingual'), 'hi');
  const q = {
    question_en: 'Choose synonym',
    question_hi: 'पर्यायवाची',
    options_en: ['A', 'B', 'C', 'D'],
    options_hi: ['अ', 'ब', 'स', 'द'],
  };
  assert.equal(pickText(q, 'question', 'hi', 'english_only'), 'Choose synonym');
  assert.deepEqual(pickOptions(q, 'hi', 'english_only'), ['A', 'B', 'C', 'D']);
});

test('ServerCbtEngine: 5 palette states, draft preservation, non-wrap end, sectional lock, server skew & timing', () => {
  const now = 1_700_000_000_000;
  const serverNow = new Date(now + 5000).toISOString(); // server 5s ahead
  const deadline = new Date(now + 5000 + 600_000).toISOString(); // 10 min from serverNow

  const engine = new ServerCbtEngine({
    attempt: {
      id: 'att-1',
      is_timed: true,
      sectional_lock: true,
      active_section_index: 0,
      active_question_index: 0,
      deadline_at: deadline,
      status: 'in_progress',
      sync_seq: 0,
    },
    items: [
      { sort_order: 0, section_index: 0, section_id: 's0', section_title_en: 'S0', section_title_hi: 'S0', question_id: 'Q1' },
      { sort_order: 1, section_index: 0, section_id: 's0', section_title_en: 'S0', section_title_hi: 'S0', question_id: 'Q2' },
      { sort_order: 2, section_index: 0, section_id: 's0', section_title_en: 'S0', section_title_hi: 'S0', question_id: 'Q3' },
      { sort_order: 3, section_index: 0, section_id: 's0', section_title_en: 'S0', section_title_hi: 'S0', question_id: 'Q4' },
      { sort_order: 4, section_index: 0, section_id: 's0', section_title_en: 'S0', section_title_hi: 'S0', question_id: 'Q5' },
      { sort_order: 5, section_index: 1, section_id: 's1', section_title_en: 'S1', section_title_hi: 'S1', question_id: 'Q6' },
    ],
    serverNowIso: serverNow,
    nowMs: now,
  });

  // Server skew compensated deadline remaining
  assert.equal(engine.getRemainingSeconds(now), 600);
  assert.equal(engine.isExpired(now + 600_000), true);

  // Sectional lock forbids jumping to index 5 (section 1)
  assert.equal(engine.goToQuestion(5, now + 1000).moved, false);

  // Q0: draft then jump away -> draft preserved!
  engine.setDraftOption(2, now + 2000);
  assert.equal(engine.hasUnsavedDraft(0), true);
  engine.goToQuestion(1, now + 3000);
  assert.equal(engine.getSelectedOptionForDisplay(0), 2);

  // Q0: saveAndNext -> answered
  engine.goToQuestion(0, now + 4000);
  engine.saveAndNext(now + 5000); // moves to Q1
  // Q1: markForReviewAndNext without option -> marked
  engine.markForReviewAndNext(now + 6000); // moves to Q2
  // Q2: option + markForReviewAndNext -> answered_marked
  engine.setDraftOption(1, now + 7000);
  engine.markForReviewAndNext(now + 8000); // moves to Q3 (visited, not_answered)
  // Q4 remains not_visited; Q5 in section 1 remains not_visited

  const sum = summarizePalette(engine.items, engine.responses);
  assert.equal(sum[PALETTE_STATES.ANSWERED], 1);
  assert.equal(sum[PALETTE_STATES.MARKED], 1);
  assert.equal(sum[PALETTE_STATES.ANSWERED_MARKED], 1);
  assert.equal(sum[PALETTE_STATES.NOT_ANSWERED], 1);
  assert.equal(sum[PALETTE_STATES.NOT_VISITED], 2);
  assert.equal(computePaletteState(engine.responses.get(2)), PALETTE_STATES.ANSWERED_MARKED);

  // Final question of locked section (index 4) does NOT wrap to 0
  engine.goToQuestion(4, now + 9000);
  const endRes = engine.saveAndNext(now + 10000);
  assert.equal(endRes.atEnd, true);
  assert.equal(engine.currentIndex, 4);

  // Visibility pause stops active time accumulation
  engine.setVisibilityPaused(true, now + 12000);
  engine.setVisibilityPaused(false, now + 42000); // 30s hidden
  engine.setDraftOption(0, now + 44000); // +2s visible
  assert.equal(engine.responses.get(4).time_spent_ms, 5000);
});

test('Backend diagnostics accurately classifies config, key, migration, permission, and network errors', () => {
  const validCfg = { isConfigured: true, supabaseUrl: 'https://proj.supabase.co', supabaseKey: 'sb_pub_123' };

  assert.equal(classifyBackendError(null, { isConfigured: false }).kind, BACKEND_ERROR_KINDS.MISSING_CONFIG);
  assert.equal(classifyBackendError({ status: 401, message: 'Invalid API key' }, validCfg).kind, BACKEND_ERROR_KINDS.INVALID_KEY);
  assert.equal(classifyBackendError({ code: 'PGRST205', message: "Could not find the table 'public.categories' in the schema cache" }, validCfg).kind, BACKEND_ERROR_KINDS.MISSING_MIGRATION);
  assert.equal(classifyBackendError({ code: '42501', status: 403, message: 'permission denied for view public_published_tests_summary' }, validCfg).kind, BACKEND_ERROR_KINDS.DATABASE_PERMISSION);
  assert.equal(classifyBackendError(new TypeError('Failed to fetch'), validCfg).kind, BACKEND_ERROR_KINDS.NETWORK_ERROR);
});

test('Sitemap generator resolves canonical origin and writes strictly absolute URLs', () => {
  const origin = resolveCanonicalSiteUrl({ VITE_SITE_URL: 'https://mock-setu-jet.vercel.app/' });
  assert.equal(origin, 'https://mock-setu-jet.vercel.app');
  const xml = buildSitemapXml(origin, ['/', 'exams', '/exams']);
  assert.match(xml, /<loc>https:\/\/mock-setu-jet\.vercel\.app\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/mock-setu-jet\.vercel\.app\/exams<\/loc>/);
  assert.equal(xml.match(/<loc>/g).length, 2);
});

test('Question validator accepts safe http/https mediaUrl & passages while blocking javascript/XSS', () => {
  const okRes = validateQuestionInput({
    id: 'MEDIA-1',
    subjectPool: 'quant',
    question_en: 'Read figure and calculate.',
    passage_en: 'Passage paragraph.',
    mediaUrl: 'https://example.com/diagram.png',
    options_en: ['1', '2', '3', '4'],
    correctIndex: 1,
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.question.mediaUrl, 'https://example.com/diagram.png');
  assert.equal(okRes.question.passage_en, 'Passage paragraph.');

  const badMedia = validateQuestionInput({
    id: 'MEDIA-BAD',
    subjectPool: 'quant',
    question_en: 'Q',
    mediaUrl: 'javascript:alert(1)',
    options_en: ['1', '2', '3', '4'],
    correctIndex: 0,
  });
  assert.equal(badMedia.ok, false);
});

test('Auth profile metadata extractor sanitizes Google avatars & derives display names safely', () => {
  const googleMeta = extractUserProfileMeta({
    email: 'riya.sharma@gmail.com',
    user_metadata: {
      full_name: 'Riya Sharma',
      avatar_url: 'https://lh3.googleusercontent.com/a/avatar123',
      role: 'owner',
    },
  });
  assert.deepEqual(googleMeta, {
    displayName: 'Riya Sharma',
    avatarUrl: 'https://lh3.googleusercontent.com/a/avatar123',
  });

  const unsafeMeta = extractUserProfileMeta({
    email: 'student01@example.com',
    user_metadata: {
      avatar_url: 'javascript:alert(1)',
    },
  });
  assert.deepEqual(unsafeMeta, {
    displayName: 'student01',
    avatarUrl: null,
  });

  const fallbackMeta = extractUserProfileMeta({
    email: 'karan@example.com',
    user_metadata: {
      name: 'Karan Verma',
      picture: 'https://lh3.googleusercontent.com/a/pic',
    },
  });
  assert.deepEqual(fallbackMeta, {
    displayName: 'Karan Verma',
    avatarUrl: 'https://lh3.googleusercontent.com/a/pic',
  });
});

test('Post-auth route resolver enforces verified DB roles & blocks open redirects', () => {
  assert.equal(resolvePostAuthRoute('owner'), '/admin');
  assert.equal(resolvePostAuthRoute('admin'), '/admin');
  assert.equal(resolvePostAuthRoute('editor'), '/admin');
  assert.equal(resolvePostAuthRoute('reviewer'), '/admin');
  assert.equal(resolvePostAuthRoute('learner'), '/dashboard');
  assert.equal(resolvePostAuthRoute('learner', '/admin'), '/dashboard');
  assert.equal(resolvePostAuthRoute('learner', '/admin/questions'), '/dashboard');
  assert.equal(resolvePostAuthRoute('learner', '/custom-test'), '/custom-test');
  assert.equal(resolvePostAuthRoute('owner', '//evil.example.com'), '/admin');
  assert.equal(resolvePostAuthRoute('learner', 'https://evil.example.com'), '/dashboard');
  assert.equal(resolvePostAuthRoute('learner', '/login'), '/dashboard');
  assert.equal(resolvePostAuthRoute('learner', '/auth/callback'), '/dashboard');
});
