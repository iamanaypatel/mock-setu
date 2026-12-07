import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { PALETTE_STATES } from '../../src/lib/config.js';
import { addFractions, formatRationalDisplay, formatRationalExact, mulFractionInt, subFractions } from '../../src/lib/fraction.js';
import { dryRunImport, hasExecutableMarkup, validateQuestionInput } from '../../src/lib/validation.js';
import { pickOptions, pickText, resolveSectionLang } from '../../src/i18n/strings.js';
import { computePaletteState, ServerCbtEngine, summarizePalette } from '../../src/features/cbt/cbtEngine.js';
import { BACKEND_ERROR_KINDS, classifyBackendError } from '../../src/lib/backendDiagnostics.js';
import { getPersistentBrowserStorage, resolveAuthStorageKey } from '../../src/lib/supabase.js';
import {
  completeAuthCallback,
  evaluatePasswordStrength,
  extractUserProfileMeta,
  loadAuthSession,
  normalizeOtpToken,
  resetAuthServiceLocksForTests,
  resolveAppOrigin,
  resolvePostAuthRoute,
  sendPasswordReset,
  signOutUser,
  updateUserPassword,
  verifyPasswordRecoveryOtp,
} from '../../src/features/auth/authService.js';
import { buildSitemapXml, resolveCanonicalSiteUrl } from '../../scripts/generate-sitemap.mjs';
import { renderEmailTemplateHtml, verifyAllEmailTemplates } from '../../scripts/send-welcome-email.mjs';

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

test('loadAuthSession handles strict PostgREST thenables (no .catch/.finally), profile sync & DB roles', async () => {
  // PostgREST query builders in @supabase/supabase-js have .then() ONLY (never .catch or .finally)
  const postgrestThenable = (result) => ({
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected);
    },
  });

  const upserts = [];
  let rpcMode = 'learner';

  const makeQueryChain = (table) => {
    const state = { table, payload: null, eqUid: null };
    const chain = {
      select() {
        return chain;
      },
      eq(_col, val) {
        state.eqUid = val;
        return chain;
      },
      upsert(payload) {
        state.payload = payload;
        upserts.push(payload);
        return chain;
      },
      maybeSingle() {
        if (table === 'profiles') {
          if (state.payload) {
            return postgrestThenable({ data: { ...state.payload }, error: null });
          }
          return postgrestThenable({ data: null, error: null });
        }
        if (table === 'user_roles') {
          return postgrestThenable({ data: { role: 'admin' }, error: null });
        }
        return postgrestThenable({ data: null, error: null });
      },
    };
    return chain;
  };

  let initDone = false;
  let restoredSession = null;
  const mockClient = {
    auth: {
      async initialize() {
        await new Promise((r) => setTimeout(r, 5));
        initDone = true;
        return { error: null };
      },
      async getSession() {
        assert.equal(initDone, true, 'getSession must wait for initialize() on session restoration');
        return { data: { session: restoredSession }, error: null };
      },
    },
    rpc(fnName) {
      assert.equal(fnName, 'get_user_role');
      if (rpcMode === 'error') {
        return postgrestThenable({ data: null, error: { message: 'temporary rpc failure' } });
      }
      return postgrestThenable({ data: rpcMode, error: null });
    },
    from(table) {
      return makeQueryChain(table);
    },
  };

  // 1. Google student with forged role metadata -> forced to learner & profile synced cleanly
  rpcMode = 'learner';
  const studentSession = {
    user: {
      id: 'user-google-1',
      email: 'riya@gmail.com',
      user_metadata: {
        full_name: 'Riya Google',
        avatar_url: 'https://lh3.googleusercontent.com/a/r',
        role: 'owner',
      },
    },
  };
  const studentAuth = await loadAuthSession(studentSession, mockClient);
  assert.equal(studentAuth.role, 'learner');
  assert.equal(studentAuth.profile?.display_name, 'Riya Google');
  assert.equal(studentAuth.profile?.avatar_url, 'https://lh3.googleusercontent.com/a/r');
  assert.equal(upserts.length, 1);

  // 2. Owner account preserved accurately
  rpcMode = 'owner';
  const ownerAuth = await loadAuthSession({ user: { id: 'owner-1', email: 'owner@mocksetu.in', user_metadata: {} } }, mockClient);
  assert.equal(ownerAuth.role, 'owner');

  // 3. RPC failure inspects error and falls back safely to own RLS-scoped user_roles row
  rpcMode = 'error';
  const fallbackAuth = await loadAuthSession({ user: { id: 'admin-1', email: 'admin@mocksetu.in', user_metadata: {} } }, mockClient);
  assert.equal(fallbackAuth.role, 'admin');

  // 4. Page refresh (providedSession === undefined) awaits initialize() before getSession() + role loading
  rpcMode = 'learner';
  restoredSession = { user: { id: 'refresh-u1', email: 'student@example.com', user_metadata: { full_name: 'Saved Student' } } };
  const refreshed = await loadAuthSession(undefined, mockClient);
  assert.equal(initDone, true);
  assert.equal(refreshed.role, 'learner');
  assert.equal(refreshed.profile?.display_name, 'Saved Student');

  // 5. Explicit sign-out (providedSession === null) clears cleanly
  const signedOut = await loadAuthSession(null, mockClient);
  assert.deepEqual(signedOut, { user: null, session: null, role: 'anon', profile: null });
});

test('Storage key, persistent storage wrapper & same-origin OAuth resolver behave deterministically', () => {
  assert.equal(resolveAuthStorageKey('https://dsikcfkynxwfngaflpzy.supabase.co'), 'sb-dsikcfkynxwfngaflpzy-auth-token');
  const storage = getPersistentBrowserStorage();
  storage.setItem('sb-test-code-verifier', 'verifier-xyz');
  assert.equal(storage.getItem('sb-test-code-verifier'), 'verifier-xyz');
  storage.removeItem('sb-test-code-verifier');
  assert.equal(storage.getItem('sb-test-code-verifier'), null);

  assert.equal(resolveAppOrigin({ origin: 'https://mock-setu-jet.vercel.app' }), 'https://mock-setu-jet.vercel.app');
  assert.equal(resolveAppOrigin({ origin: 'https://mock-setu-preview.vercel.app' }), 'https://mock-setu-preview.vercel.app');
  assert.equal(resolveAppOrigin({ origin: 'http://localhost:5173' }), 'http://localhost:5173');
});

test('completeAuthCallback uses automatic URL detection cleanly, never double-exchanges codes & classifies recovery errors', async () => {
  resetAuthServiceLocksForTests();

  let initCalls = 0;
  let storedSession = { user: { id: 'google-u1', email: 'student@gmail.com' } };
  let initResult = { error: null };

  const mockAutoClient = {
    auth: {
      async initialize() {
        initCalls += 1;
        return initResult;
      },
      async getSession() {
        return { data: { session: storedSession }, error: null };
      },
      async exchangeCodeForSession() {
        throw new Error('BUG: Manual exchangeCodeForSession must never be called when detectSessionInUrl is enabled');
      },
      async signOut() {
        storedSession = null;
        return { error: null };
      },
    },
  };

  // 1. Fresh Google login callback deduplicates concurrent calls cleanly
  const googleLoc = { search: '?code=auto_pkce_ok&next=/dashboard', hash: '' };
  const [r1, r2] = await Promise.all([
    completeAuthCallback(googleLoc, mockAutoClient),
    completeAuthCallback(googleLoc, mockAutoClient),
  ]);
  const r3 = await completeAuthCallback(googleLoc, mockAutoClient);
  assert.equal(initCalls, 1);
  assert.equal(r1.session.user.id, 'google-u1');
  assert.equal(r2.session.user.id, 'google-u1');
  assert.equal(r3.nextPath, '/dashboard');
  assert.equal(r1.isRecovery, false);

  // 2. Password recovery flow preserves isRecovery cleanly
  const recLoc = { search: '?flow=recovery&code=auto_rec_ok', hash: '' };
  const recRes = await completeAuthCallback(recLoc, mockAutoClient);
  assert.equal(recRes.isRecovery, true);
  assert.equal(recRes.session.user.id, 'google-u1');

  // 3. Logout clears session & dedupe state cleanly
  await signOutUser(mockAutoClient);
  assert.equal(storedSession, null);

  // 4. Genuine missing verifier (code present, no session, no init error) throws typed recovery guidance
  await assert.rejects(
    () => completeAuthCallback({ search: '?code=missing_verifier_oauth', hash: '' }, mockAutoClient),
    (err) => err?.code === 'PKCE_VERIFIER_MISSING'
  );
  await assert.rejects(
    () => completeAuthCallback({ search: '?flow=recovery&code=missing_verifier_rec', hash: '' }, mockAutoClient),
    (err) => err?.code === 'PKCE_RECOVERY_VERIFIER_MISSING'
  );
  await assert.rejects(
    () => completeAuthCallback({ search: '?flow=signup&code=missing_verifier_sig', hash: '' }, mockAutoClient),
    (err) => err?.code === 'PKCE_SIGNUP_VERIFIER_MISSING'
  );

  // 5. Expired authorization code returned by initialize() maps cleanly to AUTH_CODE_EXPIRED
  initResult = { error: { message: 'Flow state expired', code: 'flow_state_expired' } };
  await assert.rejects(
    () => completeAuthCallback({ search: '?code=expired_code_1', hash: '' }, mockAutoClient),
    (err) => err?.code === 'AUTH_CODE_EXPIRED'
  );

  // 6. Provider URL error rejects explicitly
  await assert.rejects(
    () => completeAuthCallback({ search: '?error_description=OAuth+cancelled', hash: '' }, mockAutoClient),
    /OAuth cancelled/
  );
});

test('Source hygiene scan: zero PostgREST .catch()/.finally() chains and zero manual exchangeCodeForSession calls', () => {
  const srcRoot = path.resolve(import.meta.dirname, '../../src');
  const walk = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith('.js')) out.push(full);
    }
    return out;
  };

  for (const file of walk(srcRoot)) {
    const code = fs.readFileSync(file, 'utf8');
    assert.equal(
      /\.exchangeCodeForSession\s*\(/.test(code),
      false,
      `Manual exchangeCodeForSession found in ${path.relative(srcRoot, file)} (conflicts with detectSessionInUrl: true)`
    );
    if (file.includes(`${path.sep}features${path.sep}auth${path.sep}`)) {
      assert.equal(
        /console\.(log|info|debug)\(/.test(code),
        false,
        `Sensitive debug logging disallowed in auth module ${path.relative(srcRoot, file)}`
      );
    }
    const lines = code.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      if (/\.(rpc|from)\(/.test(lines[i])) {
        const snippet = lines.slice(i, Math.min(i + 15, lines.length)).join('\n');
        assert.equal(
          /\)\s*\.(catch|finally)\s*\(/.test(snippet),
          false,
          `PostgREST builder chaining .catch()/.finally() found in ${path.relative(srcRoot, file)}:${i + 1}`
        );
      }
    }
  }
});

test('Authentication email templates validate all 8 Mock Setu flows, inline branding, Go template vars & XSS escaping', () => {
  const verified = verifyAllEmailTemplates();
  assert.equal(verified.length, 8);

  // Verify conditional Go blocks & HTML escaping when fields omitted or contain brackets
  const changeRaw = fs.readFileSync(path.resolve(import.meta.dirname, '../../supabase/email-templates/change_email.html'), 'utf8');
  const withNewEmail = renderEmailTemplateHtml(changeRaw, {
    ConfirmationURL: 'https://mock-setu-jet.vercel.app/auth/callback?flow=email_change',
    SiteURL: 'https://mock-setu-jet.vercel.app',
    Email: 'old@example.com',
    NewEmail: 'new@example.com',
    Token: '',
  });
  assert.ok(withNewEmail.includes('old@example.com'));
  assert.ok(withNewEmail.includes('new@example.com'));
  assert.equal(withNewEmail.includes('Email Change Code'), false);

  // Ensure welcome-email Edge Function requires server webhook secret or owner/admin authorization
  const fnCode = fs.readFileSync(path.resolve(import.meta.dirname, '../../supabase/functions/welcome-email/index.ts'), 'utf8');
  assert.ok(fnCode.includes('WELCOME_WEBHOOK_SECRET'));
  assert.ok(fnCode.includes("role === 'owner' || role === 'admin'"));
  assert.ok(fnCode.includes('escapeHtml'));
  assert.ok(fnCode.includes("entity_type: 'profiles'"));
});

test('OTP password recovery lifecycle enforces Supabase-only verification, invalid/expired/rate errors, & recovery session checks', async () => {
  resetAuthServiceLocksForTests();

  assert.equal(normalizeOtpToken(' 482-910 \n'), '482910');
  assert.equal(evaluatePasswordStrength('abc').meetsMinimum, false);
  assert.equal(evaluatePasswordStrength('MockSetu@2026!').level, 'strong');

  let activeSession = null;
  let verifyMode = 'ok';
  let resetMode = 'ok';
  let updateMode = 'ok';

  const mockRecoveryClient = {
    auth: {
      async resetPasswordForEmail(email) {
        assert.equal(email, 'student@example.com');
        if (resetMode === 'rate') return { data: null, error: { message: 'over_email_send_rate_limit', status: 429 } };
        if (resetMode === 'missing') return { data: null, error: { message: 'User not found' } };
        return { data: {}, error: null };
      },
      async verifyOtp({ email, token, type }) {
        assert.equal(email, 'student@example.com');
        assert.equal(type, 'recovery');
        assert.equal(token, '482910');
        if (verifyMode === 'invalid') return { data: { user: null, session: null }, error: { message: 'Token has expired or is invalid', status: 403 } };
        if (verifyMode === 'expired') return { data: { user: null, session: null }, error: { message: 'OTP expired', code: 'otp_expired' } };
        if (verifyMode === 'rate') return { data: { user: null, session: null }, error: { message: 'Too many requests', status: 429 } };
        if (verifyMode === 'nosession') return { data: { user: { id: 'u1' }, session: null }, error: null };
        activeSession = { access_token: 'rec-jwt-123', user: { id: 'u1', email: 'student@example.com' } };
        return { data: { user: activeSession.user, session: activeSession }, error: null };
      },
      async getSession() {
        return { data: { session: activeSession }, error: null };
      },
      async updateUser({ password }) {
        assert.equal(password, 'NewStrongPass!99');
        if (updateMode === 'same') return { data: null, error: { message: 'New password should be different from the old password.' } };
        return { data: { user: activeSession.user }, error: null };
      },
      async signOut() {
        activeSession = null;
        return { error: null };
      },
    },
  };

  // 1. Account enumeration prevented (user_not_found treated cleanly as requested: true)
  resetMode = 'missing';
  const enumSafe = await sendPasswordReset('student@example.com', mockRecoveryClient);
  assert.equal(enumSafe.requested, true);

  // 2. Rate limit surfaced cleanly
  resetMode = 'rate';
  await assert.rejects(() => sendPasswordReset('student@example.com', mockRecoveryClient), (e) => e?.code === 'RATE_LIMITED');

  // 3. Invalid email & malformed OTP rejected locally cleanly
  await assert.rejects(() => sendPasswordReset('bad-email', mockRecoveryClient), (e) => e?.code === 'INVALID_EMAIL');
  await assert.rejects(
    () => verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '123', expectedLength: 6 }, mockRecoveryClient),
    (e) => e?.code === 'OTP_FORMAT_INVALID'
  );

  // 4. Unauthorized updateUserPassword rejected before session exists
  await assert.rejects(() => updateUserPassword('NewStrongPass!99', mockRecoveryClient), (e) => e?.code === 'RECOVERY_SESSION_MISSING');

  // 5. Invalid, expired, rate-limited & session-less OTP errors mapped cleanly
  verifyMode = 'invalid';
  await assert.rejects(
    () => verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '482910' }, mockRecoveryClient),
    (e) => e?.code === 'OTP_INVALID' || e?.code === 'OTP_EXPIRED'
  );
  verifyMode = 'expired';
  await assert.rejects(
    () => verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '482910' }, mockRecoveryClient),
    (e) => e?.code === 'OTP_EXPIRED'
  );
  verifyMode = 'rate';
  await assert.rejects(
    () => verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '482910' }, mockRecoveryClient),
    (e) => e?.code === 'RATE_LIMITED'
  );
  verifyMode = 'nosession';
  await assert.rejects(
    () => verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '482910' }, mockRecoveryClient),
    (e) => e?.code === 'RECOVERY_SESSION_MISSING'
  );

  // 6. Successful OTP verification establishes recovery session -> password updated -> clean sign-out
  verifyMode = 'ok';
  const rec = await verifyPasswordRecoveryOtp({ email: 'student@example.com', token: '482-910' }, mockRecoveryClient);
  assert.equal(rec.session.user.id, 'u1');

  updateMode = 'same';
  await assert.rejects(() => updateUserPassword('NewStrongPass!99', mockRecoveryClient), (e) => e?.code === 'SAME_PASSWORD');

  updateMode = 'ok';
  await updateUserPassword('NewStrongPass!99', mockRecoveryClient);
  await signOutUser(mockRecoveryClient);
  assert.equal(activeSession, null);
});
