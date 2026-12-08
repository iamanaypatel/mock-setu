/**
 * Real PostgreSQL 16 RLS, Privilege Separation, Scoring, Deadline, Section Lock & Concurrency Test Suite.
 * Spins up an ephemeral local PostgreSQL instance with initdb, applies migrations 001..004,
 * and exercises anon, learner_a, learner_b, editor, reviewer, and owner permissions + concurrent RPCs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import pg from 'pg';

const ROOT = path.resolve(import.meta.dirname, '../..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase/migrations');

const PG_BIN_DIR = '/opt/homebrew/opt/postgresql@16/bin';
const initdbBin = fs.existsSync(path.join(PG_BIN_DIR, 'initdb')) ? path.join(PG_BIN_DIR, 'initdb') : 'initdb';
const pgCtlBin = fs.existsSync(path.join(PG_BIN_DIR, 'pg_ctl')) ? path.join(PG_BIN_DIR, 'pg_ctl') : 'pg_ctl';
const port = 55439;
const pgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mock_setu_pg_'));
let pool;

async function withRole(roleName, userId, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL ROLE ${roleName}`);
    if (userId) {
      await client.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [userId]);
    } else {
      await client.query(`SELECT set_config('request.jwt.claim.sub', '', true)`);
    }
    const res = await fn(client);
    await client.query('COMMIT');
    return res;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

test('PostgreSQL RLS & RPC Security Suite', async (t) => {
  execFileSync(initdbBin, ['-D', pgDir, '-U', 'postgres', '--auth=trust', '--encoding=UTF8'], { stdio: 'ignore' });
  fs.appendFileSync(path.join(pgDir, 'postgresql.conf'), `\nport = ${port}\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = '${pgDir}'\n`);
  execFileSync(pgCtlBin, ['-D', pgDir, '-l', path.join(pgDir, 'pg.log'), '-w', 'start'], { stdio: 'ignore' });

  pool = new pg.Pool({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres' });

  try {
    // Apply migrations 001..005
    for (const file of [
      '001_schema_and_security.sql',
      '002_rls_and_grants.sql',
      '003_rpcs.sql',
      '004_seed_taxonomy.sql',
      '005_workflow_and_cms_rpcs.sql',
    ]) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      await pool.query(sql);
    }

    // Create test actors in auth.users & user_roles
    const ownerId = '11111111-1111-1111-1111-111111111111';
    const editorId = '22222222-2222-2222-2222-222222222222';
    const reviewerId = '33333333-3333-3333-3333-333333333333';
    const learnerA = '44444444-4444-4444-4444-444444444444';
    const learnerB = '55555555-5555-5555-5555-555555555555';

    for (const [id, email] of [
      [ownerId, 'owner@test.local'],
      [editorId, 'editor@test.local'],
      [reviewerId, 'reviewer@test.local'],
      [learnerA, 'a@test.local'],
      [learnerB, 'b@test.local'],
    ]) {
      await pool.query('INSERT INTO auth.users(id, email) VALUES ($1, $2)', [id, email]);
      await pool.query('INSERT INTO public.profiles(id, display_name) VALUES ($1, $2)', [id, email.split('@')[0]]);
    }

    await pool.query(`INSERT INTO public.user_roles(user_id, role) VALUES ($1, 'owner'), ($2, 'editor'), ($3, 'reviewer'), ($4, 'learner'), ($5, 'learner')`, [
      ownerId, editorId, reviewerId, learnerA, learnerB,
    ]);

    // Seed 4 test questions (via editor RPC) — note editor CANNOT publish directly!
    for (let i = 1; i <= 4; i += 1) {
      const res = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb) AS out`, [
          JSON.stringify({
            id: `SEC-Q${i}`,
            subjectPool: 'quant',
            topic: 'percentage',
            difficulty: 'easy',
            question_en: `Question ${i}`,
            question_hi: `प्रश्न ${i}`,
            options_en: ['Opt0', 'Opt1', 'Opt2', 'Opt3'],
            options_hi: ['वि0', 'वि1', 'वि2', 'वि3'],
            correctIndex: 1,
            explanation_en: `Answer is Opt1 (${i})`,
            explanation_hi: `उत्तर वि1 (${i})`,
            reviewStatus: 'published', // Editor tries to bypass review; RPC forces pending_review!
          }),
        ])
      );
      assert.ok(res.rows[0].out.ok);
    }

    // Verify editor's forced pending_review
    const { rows: qStatuses } = await pool.query(`SELECT review_status FROM public.questions WHERE id LIKE 'SEC-Q%'`);
    assert.ok(qStatuses.every((r) => r.review_status === 'pending_review'));

    // Test 1: Anon & Learner CANNOT read answer keys or questions directly
    await t.test('RLS denies anon & learner direct access to answer_keys, questions, and unpublished tests', async () => {
      await assert.rejects(() =>
        withRole('anon', null, (c) => c.query('SELECT * FROM private_assessment.answer_keys'))
      );
      await assert.rejects(() =>
        withRole('authenticated', learnerA, (c) => c.query('SELECT * FROM private_assessment.answer_keys'))
      );
      const qRows = await withRole('authenticated', learnerA, (c) => c.query('SELECT * FROM public.questions'));
      assert.equal(qRows.rows.length, 0, 'Learner must see 0 rows in public.questions via RLS');
      const qvRows = await withRole('authenticated', learnerA, (c) => c.query('SELECT * FROM public.question_versions'));
      assert.equal(qvRows.rows.length, 0, 'Learner must see 0 rows in public.question_versions via RLS');
      // Learner cannot escalate role or insert scores
      await assert.rejects(() =>
        withRole('authenticated', learnerA, (c) =>
          c.query(`INSERT INTO public.user_roles(user_id, role) VALUES ($1, 'admin') ON CONFLICT (user_id) DO UPDATE SET role='admin'`, [learnerA])
        )
      );
      await assert.rejects(() =>
        withRole('authenticated', learnerA, (c) =>
          c.query(`INSERT INTO public.attempt_results(attempt_id, user_id, score_num, score_den, max_score_num, max_score_den, positive_num, positive_den, negative_deducted_num, negative_deducted_den, attempted_count, correct_count, wrong_count, skipped_count) VALUES (gen_random_uuid(), $1, 100, 1, 100, 1, 100, 1, 0, 1, 4, 4, 0, 0)`, [learnerA])
        )
      );
    });

    // Create a fixed test with 2 sections (2 + 2 questions) & test publish gate
    const { rows: [testRow] } = await pool.query(`
      INSERT INTO public.tests(slug, title_en, title_hi, mode, is_fixed, is_ranked_eligible, status)
      VALUES ('sec-test-01', 'Security Test 01', 'सुरक्षा टेस्ट 01', 'full_mock', true, true, 'draft')
      RETURNING id
    `);
    const { rows: [tvRow] } = await pool.query(`
      INSERT INTO public.test_versions(test_id, version, duration_min, positive_num, positive_den, negative_num, negative_den, sectional_lock, shuffle_options)
      VALUES ($1, 1, 15, 1, 1, 1, 3, true, true)
      RETURNING id
    `, [testRow.id]);
    const { rows: [sec0] } = await pool.query(`
      INSERT INTO public.test_sections(test_version_id, subject_id, title_en, title_hi, sort_order, required_count, language_policy)
      VALUES ($1, 'quant', 'Part A', 'भाग A', 0, 2, 'bilingual') RETURNING id
    `, [tvRow.id]);
    const { rows: [sec1] } = await pool.query(`
      INSERT INTO public.test_sections(test_version_id, subject_id, title_en, title_hi, sort_order, required_count, language_policy)
      VALUES ($1, 'quant', 'Part B', 'भाग B', 1, 2, 'bilingual') RETURNING id
    `, [tvRow.id]);

    const qvs = await pool.query(`SELECT id, question_id FROM public.question_versions WHERE question_id LIKE 'SEC-Q%' ORDER BY question_id`);
    await pool.query(`INSERT INTO public.test_question_mapping(test_version_id, section_id, question_id, question_version_id, sort_order) VALUES ($1,$2,$3,$4,0),($1,$2,$5,$6,1),($1,$7,$8,$9,2)`, [
      tvRow.id, sec0.id, qvs.rows[0].question_id, qvs.rows[0].id, qvs.rows[1].question_id, qvs.rows[1].id, sec1.id, qvs.rows[2].question_id, qvs.rows[2].id,
    ]);

    // Test 2: publish_test enforces quota & approval status
    await t.test('publish_test rejects unmet quotas, unapproved items, and learner role', async () => {
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.publish_test($1)`, [testRow.id])),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.publish_test($1)`, [testRow.id])),
        /QUOTA_MISMATCH/
      );

      // Map 4th question -> quota met, but items are still pending_review!
      await pool.query(`INSERT INTO public.test_question_mapping(test_version_id, section_id, question_id, question_version_id, sort_order) VALUES ($1,$2,$3,$4,3)`, [
        tvRow.id, sec1.id, qvs.rows[3].question_id, qvs.rows[3].id,
      ]);
      await assert.rejects(
        () => withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.publish_test($1)`, [testRow.id])),
        /UNREVIEWED_ITEMS/
      );

      // Reviewer approves all 4 questions then publishes
      for (let i = 1; i <= 4; i += 1) {
        await withRole('authenticated', reviewerId, (c) =>
          c.query(`SELECT public.transition_question_status($1, 'approved', 'Reviewed OK')`, [`SEC-Q${i}`])
        );
      }
      const pubRes = await withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.publish_test($1) AS out`, [testRow.id]));
      assert.equal(pubRes.rows[0].out.status, 'published');
    });

    // Test 3: Attempt lifecycle, no key leak, ownership, section lock, late save rejection, concurrent submit, exact 1/3 scoring, option permutation
    let attemptId;
    await t.test('Attempt flow prevents key leaks, cross-user access, section-lock bypass, and double scoring', async () => {
      const startRes = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.start_attempt('sec-test-01', 'full_mock', null, null) AS out`)
      );
      const started = startRes.rows[0].out;
      attemptId = started.attempt.id;
      assert.equal(started.items.length, 4);
      // Confirm NO correct_index or explanation leaked!
      assert.equal('correct_index' in started.items[0], false);
      assert.equal('explanation_en' in started.items[0], false);

      // Learner B cannot access Learner A's attempt
      await assert.rejects(
        () => withRole('authenticated', learnerB, (c) => c.query(`SELECT public.get_attempt_questions($1, null)`, [attemptId])),
        /FORBIDDEN/
      );

      // Learner A cannot view review while attempt is in_progress
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_review($1, null)`, [attemptId])),
        /FORBIDDEN/
      );

      // Sectional lock blocks saving to question_index 2 (Part B) while active_section_index = 0 (Part A)
      await assert.rejects(
        () =>
          withRole('authenticated', learnerA, (c) =>
            c.query(`SELECT public.save_responses($1, $2::jsonb, 0, 2, 'en', 0, null)`, [
              attemptId,
              JSON.stringify([{ question_index: 2, saved_index: 0, is_visited: true, time_spent_ms: 1000 }]),
            ])
          ),
        /SECTION_LOCKED/
      );

      // Find which shuffled display slot corresponds to original option 'Opt1' (correctIndex = 1)
      const q0Opts = started.items[0].options_en;
      const q1Opts = started.items[1].options_en;
      const q0RightSlot = q0Opts.indexOf('Opt1');
      const q0WrongSlot = (q0RightSlot + 1) % 4;
      const q1WrongSlot = (q1Opts.indexOf('Opt1') + 1) % 4;

      // Save 2 responses in Part A, unlock Part B, save 2 wrong responses -> total 1 right + 3 wrong at +1 / -1/3 = EXACT 0!
      await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.save_responses($1, $2::jsonb, 1, 2, 'en', 0, null)`, [
          attemptId,
          JSON.stringify([
            { question_index: 0, saved_index: q0RightSlot, is_visited: true, time_spent_ms: 2000 },
            { question_index: 1, saved_index: q1WrongSlot, is_visited: true, time_spent_ms: 2000 },
          ]),
        ])
      );

      const q2Wrong = (started.items[2].options_en.indexOf('Opt1') + 1) % 4;
      const q3Wrong = (started.items[3].options_en.indexOf('Opt1') + 1) % 4;
      await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.save_responses($1, $2::jsonb, 1, 3, 'en', 1, null)`, [
          attemptId,
          JSON.stringify([
            { question_index: 2, saved_index: q2Wrong, is_visited: true, time_spent_ms: 2000 },
            { question_index: 3, saved_index: q3Wrong, is_visited: true, time_spent_ms: 2000 },
          ]),
        ])
      );

      // Test late save rejection when deadline expired
      await pool.query(`UPDATE public.attempts SET deadline_at = now() - interval '5 seconds' WHERE id = $1`, [attemptId]);
      await assert.rejects(
        () =>
          withRole('authenticated', learnerA, (c) =>
            c.query(`SELECT public.save_responses($1, $2::jsonb, 1, 3, 'en', 2, null)`, [
              attemptId,
              JSON.stringify([{ question_index: 3, saved_index: q3Wrong, is_visited: true, time_spent_ms: 3000 }]),
            ])
          ),
        /DEADLINE_EXPIRED/
      );

      // Concurrent 5-way finalize_attempt -> all return identical score 0/1 (1 right + 3 wrong * -1/3)!
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          withRole('authenticated', learnerA, (c) =>
            c.query(`SELECT public.finalize_attempt($1, true, null) AS out`, [attemptId])
          )
        )
      );
      for (const r of results) {
        const resObj = r.rows[0].out.result;
        assert.equal(resObj.correct_count, 1);
        assert.equal(resObj.wrong_count, 3);
        assert.equal(resObj.score_num, 0);
        assert.equal(resObj.score_den, 1);
        assert.equal(resObj.negative_deducted_num, 1);
        assert.equal(resObj.negative_deducted_den, 1);
      }

      // Now get_review succeeds for learnerA and returns remapped correct_index matching shuffled options!
      const rev = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.get_review($1, null) AS out`, [attemptId])
      );
      const revItems = rev.rows[0].out.items;
      assert.equal(revItems[0].options_en[revItems[0].correct_index], 'Opt1');
      assert.equal(revItems[0].explanation_en, 'Answer is Opt1 (1)');
      assert.ok(q0WrongSlot !== q0RightSlot);
    });

    // Test 4: Cohort rank suppression under 10 eligible attempts
    await t.test('get_rank suppresses tiny cohort < 10 and excludes guests/retakes', async () => {
      const rk = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.get_rank($1, $2) AS out`, [tvRow.id, attemptId])
      );
      assert.equal(rk.rows[0].out.suppressed, true);
      assert.equal(rk.rows[0].out.eligible_cohort_size, 1);
    });

    // Test 5: Guest session token issuance & cross-guest isolation
    await t.test('Guest session isolation prevents another guest reading or submitting', async () => {
      const g1 = await withRole('anon', null, (c) => c.query(`SELECT public.register_guest_session(null) AS out`));
      const g2 = await withRole('anon', null, (c) => c.query(`SELECT public.register_guest_session(null) AS out`));
      const tok1 = g1.rows[0].out.guest_token;
      const tok2 = g2.rows[0].out.guest_token;

      const att = await withRole('anon', null, (c) =>
        c.query(`SELECT public.start_attempt('sec-test-01', 'full_mock', null, $1) AS out`, [tok1])
      );
      const gAttId = att.rows[0].out.attempt.id;
      assert.equal(att.rows[0].out.attempt.is_ranked_eligible, false);

      await assert.rejects(
        () => withRole('anon', null, (c) => c.query(`SELECT public.get_attempt_questions($1, $2)`, [gAttId, tok2])),
        /FORBIDDEN/
      );
    });

    // Test 6: Anon catalog + view SELECT, anti-role-enumeration, zero unsafe privileges, workflow bypass blocks
    await t.test('Fixes #1-#5: view SELECT, anon RLS helpers, zero unsafe privileges, workflow guards & extensions pgcrypto', async () => {
      // Fix #1 & #2: anon SELECT on public_published_tests_summary and public catalog tables works without helper permission errors
      const anonView = await withRole('anon', null, (c) => c.query('SELECT test_id, slug, total_questions FROM public.public_published_tests_summary'));
      assert.equal(anonView.rows.length, 1);
      assert.equal(anonView.rows[0].slug, 'sec-test-01');
      assert.equal(Number(anonView.rows[0].total_questions), 4);

      const anonCats = await withRole('anon', null, (c) => c.query('SELECT id FROM public.categories'));
      assert.ok(anonCats.rows.length >= 6);

      // Anti-role-discovery: anon & learners cannot enumerate other user roles
      await assert.rejects(
        () => withRole('anon', null, (c) => c.query(`SELECT public.get_user_role($1)`, [ownerId])),
        /permission denied/
      );
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_user_role($1)`, [ownerId])),
        /FORBIDDEN/
      );
      const anonProbeStaff = await withRole('anon', null, (c) => c.query(`SELECT public.has_staff_role($1) AS is_staff`, [ownerId]));
      assert.equal(anonProbeStaff.rows[0].is_staff, false);
      const learnerProbeStaff = await withRole('authenticated', learnerA, (c) => c.query(`SELECT public.has_staff_role($1) AS is_staff`, [ownerId]));
      assert.equal(learnerProbeStaff.rows[0].is_staff, false);
      const ownRoleRes = await withRole('authenticated', editorId, (c) => c.query(`SELECT public.get_user_role($1) AS r`, [editorId]));
      assert.equal(ownRoleRes.rows[0].r, 'editor');

      // Fix #3: ZERO TRUNCATE / REFERENCES / TRIGGER privileges on public tables for anon or authenticated
      const unsafePrivs = await pool.query(`
        SELECT grantee, table_name, privilege_type
        FROM information_schema.role_table_grants
        WHERE grantee IN ('anon', 'authenticated')
          AND table_schema = 'public'
          AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER')
      `);
      assert.equal(unsafePrivs.rows.length, 0, `Unexpected unsafe privileges: ${JSON.stringify(unsafePrivs.rows)}`);

      // Fix #4: Direct writes & workflow bypasses fail
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) => c.query(`UPDATE public.questions SET review_status = 'published' WHERE id = 'SEC-Q1'`)),
        /permission denied|WORKFLOW_BYPASS_DENIED/
      );
      await assert.rejects(
        () => pool.query(`INSERT INTO public.tests(slug, title_en, title_hi, status) VALUES ('bypass-test', 'Bypass', 'Bypass', 'published')`),
        /WORKFLOW_BYPASS_DENIED/
      );
      // Editor trying approved status via upsert_question_cms gets downgraded to pending_review
      const edUpsert = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb) AS out`, [
          JSON.stringify({
            id: 'WF-Q1',
            subjectPool: 'quant',
            question_en: 'Workflow test Q1',
            options_en: ['A', 'B', 'C', 'D'],
            correctIndex: 0,
            reviewStatus: 'approved',
          }),
        ])
      );
      assert.equal(edUpsert.rows[0].out.review_status, 'pending_review');
      // Reviewer cannot jump pending_review directly to published without approving first
      await assert.rejects(
        () => withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.transition_question_status('WF-Q1', 'published')`)),
        /INVALID_TRANSITION/
      );

      // Fix #5: Confirm pgcrypto extension installed cleanly in extensions schema
      const extNs = await pool.query(`
        SELECT n.nspname
        FROM pg_extension e
        JOIN pg_namespace n ON n.oid = e.extnamespace
        WHERE e.extname = 'pgcrypto'
      `);
      assert.equal(extNs.rows[0]?.nspname, 'extensions');
    });

    // Test 7 & 8: Service-role importer + Full Admin Test Builder CMS RPC workflow + Leaderboard cohort >= 10
    await t.test('Fixes #7, #8, #10: import_question_service, full CMS test builder/mapping/publish & >=10 leaderboard unlock', async () => {
      // Learners & anon cannot invoke service importer or get_question_for_cms
      await assert.rejects(
        () => withRole('authenticated', ownerId, (c) => c.query(`SELECT public.import_question_service('{}'::jsonb)`)),
        /permission denied/
      );
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_question_for_cms('SEC-Q1')`)),
        /FORBIDDEN/
      );

      // service_role import_question_service imports idempotently into pending_review with private answer key
      const imp1 = await withRole('service_role', null, (c) =>
        c.query(`SELECT public.import_question_service($1::jsonb) AS out`, [
          JSON.stringify({
            id: 'IMP-Q1',
            subjectPool: 'reasoning',
            topic: 'series',
            difficulty: 'easy',
            question_en: 'Imported Q1',
            options_en: ['A', 'B', 'C', 'D'],
            correctIndex: 2,
            explanation_en: 'C is right',
          }),
        ])
      );
      assert.equal(imp1.rows[0].out.ok, true);
      assert.equal(imp1.rows[0].out.review_status, 'pending_review');
      const impRepeat = await withRole('service_role', null, (c) =>
        c.query(`SELECT public.import_question_service($1::jsonb) AS out`, [
          JSON.stringify({
            id: 'IMP-Q1',
            subjectPool: 'reasoning',
            topic: 'series',
            difficulty: 'easy',
            question_en: 'Imported Q1',
            options_en: ['A', 'B', 'C', 'D'],
            correctIndex: 2,
            explanation_en: 'C is right',
          }),
        ])
      );
      assert.equal(impRepeat.rows[0].out.unchanged, true);

      // Staff can inspect full question including answer key via get_question_for_cms
      const cmsQ = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.get_question_for_cms('IMP-Q1') AS out`)
      );
      assert.equal(cmsQ.rows[0].out.correctIndex, 2);

      // Approve WF-Q1 and IMP-Q1
      await withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.transition_question_status('WF-Q1', 'approved')`));
      await withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.transition_question_status('IMP-Q1', 'approved')`));

      // Editor creates test, configures sections, maps questions via CMS RPCs
      const created = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_test_cms($1::jsonb) AS out`, [
          JSON.stringify({
            slug: 'cms-built-01',
            title_en: 'CMS Built Test 01',
            title_hi: 'सीएमएस निर्मित टेस्ट 01',
            mode: 'full_mock',
            durationMin: 20,
            positiveNum: 2,
            positiveDen: 1,
            negativeNum: 1,
            negativeDen: 2,
            isPublic: true,
            isRankedEligible: true,
          }),
        ])
      );
      const cmsTestId = created.rows[0].out.test_id;

      const secSave = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.save_test_sections_cms($1, $2::jsonb) AS out`, [
          cmsTestId,
          JSON.stringify([
            { subject_id: 'quant', title_en: 'Quant Section', required_count: 1, language_policy: 'bilingual' },
            { subject_id: 'reasoning', title_en: 'Reasoning Section', required_count: 1, language_policy: 'bilingual' },
          ]),
        ])
      );
      const savedSecs = secSave.rows[0].out.sections;
      assert.equal(savedSecs.length, 2);

      const mapSave = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.set_test_question_mapping_cms($1, $2::jsonb) AS out`, [
          cmsTestId,
          JSON.stringify([
            { section_id: savedSecs[0].id, question_id: 'WF-Q1' },
            { section_id: savedSecs[1].id, question_id: 'IMP-Q1' },
          ]),
        ])
      );
      assert.equal(mapSave.rows[0].out.mapped_count, 2);

      // Reviewer publishes & anon sees it immediately in public_published_tests_summary
      const pubCms = await withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.publish_test($1) AS out`, [cmsTestId]));
      assert.equal(pubCms.rows[0].out.status, 'published');
      const anonBuilt = await withRole('anon', null, (c) =>
        c.query(`SELECT slug, total_questions FROM public.public_published_tests_summary WHERE slug = 'cms-built-01'`)
      );
      assert.equal(Number(anonBuilt.rows[0].total_questions), 2);

      // Leaderboard unlock test: add 9 more learners submitting sec-test-01 -> total 10 eligible learners!
      for (let idx = 1; idx <= 9; idx += 1) {
        const uid = `99999999-9999-9999-9999-00000000000${idx}`;
        await pool.query('INSERT INTO auth.users(id, email) VALUES ($1, $2)', [uid, `l${idx}@test.local`]);
        await pool.query('INSERT INTO public.profiles(id, display_name) VALUES ($1, $2)', [uid, `L${idx}`]);
        await pool.query(`INSERT INTO public.user_roles(user_id, role) VALUES ($1, 'learner')`, [uid]);
        const st = await withRole('authenticated', uid, (c) =>
          c.query(`SELECT public.start_attempt('sec-test-01', 'full_mock', null, null) AS out`)
        );
        const aId = st.rows[0].out.attempt.id;
        await withRole('authenticated', uid, (c) =>
          c.query(`SELECT public.finalize_attempt($1, true, null)`, [aId])
        );
      }
      const rkUnlocked = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.get_rank($1, $2) AS out`, [tvRow.id, attemptId])
      );
      assert.equal(rkUnlocked.rows[0].out.suppressed, false);
      assert.equal(rkUnlocked.rows[0].out.eligible_cohort_size, 10);
      assert.equal(rkUnlocked.rows[0].out.rank, 1); // Every newcomer skipped (0/1), while learnerA got 0/1 too or tied #1
    });

    // Fix #9: Re-running PRODUCTION_FIX.sql idempotently preserves existing rows & policies
    await t.test('Fix #9: PRODUCTION_FIX.sql runs idempotently on populated DB without deleting data', async () => {
      const beforeAttempts = Number((await pool.query('SELECT COUNT(*) FROM public.attempts')).rows[0].count);
      const beforeQuestions = Number((await pool.query('SELECT COUNT(*) FROM public.questions')).rows[0].count);
      const fixSql = fs.readFileSync(path.join(ROOT, 'PRODUCTION_FIX.sql'), 'utf8');
      await pool.query(fixSql);
      await pool.query(fixSql); // Run twice to guarantee repeatable idempotency
      const afterAttempts = Number((await pool.query('SELECT COUNT(*) FROM public.attempts')).rows[0].count);
      const afterQuestions = Number((await pool.query('SELECT COUNT(*) FROM public.questions')).rows[0].count);
      assert.equal(afterAttempts, beforeAttempts);
      assert.equal(afterQuestions, beforeQuestions);
    });

    // Migration 006: Owner Protection, Admin Stats, Passage/Media, Bulk Transitions, Exam Pattern CMS, Mistake Notebook
    await t.test('Migration 006: owner protection, overview KPIs, user directory, exam pattern CMS, bulk transitions & mistake notebook', async () => {
      const mig006 = fs.readFileSync(path.join(MIGRATIONS_DIR, '006_production_hardening_and_admin.sql'), 'utf8');
      await pool.query(mig006);
      await pool.query(mig006); // Verify 006 is idempotent when re-applied

      // Create an admin actor via owner
      const adminId = '66666666-6666-6666-6666-666666666666';
      await pool.query('INSERT INTO auth.users(id, email) VALUES ($1, $2)', [adminId, 'admin@test.local']);
      await pool.query('INSERT INTO public.profiles(id, display_name) VALUES ($1, $2)', [adminId, 'Admin']);
      await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.set_user_role_cms($1, 'admin')`, [adminId])
      );

      // Admin CANNOT delete or demote owner, and CANNOT promote anyone to owner
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) => c.query(`SELECT public.set_user_role_cms($1, 'learner')`, [ownerId])),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) => c.query(`DELETE FROM public.user_roles WHERE user_id = $1`, [ownerId])),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) => c.query(`SELECT public.set_user_role_cms($1, 'owner')`, [editorId])),
        /FORBIDDEN/
      );
      // Owner cannot demote the last remaining owner
      await assert.rejects(
        () => withRole('authenticated', ownerId, (c) => c.query(`SELECT public.set_user_role_cms($1, 'learner')`, [ownerId])),
        /OWNER_PROTECTION/
      );

      // Owner & Admin can read directory & real overview KPIs; learner is rejected
      const dir = await withRole('authenticated', adminId, (c) => c.query(`SELECT public.list_user_directory_cms('admin', 20) AS out`));
      assert.ok(dir.rows[0].out.some((u) => u.email === 'admin@test.local'));
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_admin_overview_stats_cms()`)),
        /FORBIDDEN/
      );
      const ov = await withRole('authenticated', editorId, (c) => c.query(`SELECT public.get_admin_overview_stats_cms() AS out`));
      assert.ok(ov.rows[0].out.total_questions >= 6);
      assert.ok(ov.rows[0].out.completed_attempts >= 10);

      // Passage & media URL validation + bulk transition
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
            JSON.stringify({
              id: 'MEDIA-BAD',
              subjectPool: 'quant',
              question_en: 'Test',
              mediaUrl: 'javascript:alert(1)',
              options_en: ['A', 'B', 'C', 'D'],
              correctIndex: 0,
            }),
          ])
        ),
        /INVALID_MEDIA_URL/
      );
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'MEDIA-OK',
            subjectPool: 'english',
            question_en: 'Based on the passage',
            passage_en: 'Sample comprehension text.',
            mediaUrl: 'https://mock-setu-jet.vercel.app/assets/logo.webp',
            options_en: ['A', 'B', 'C', 'D'],
            correctIndex: 1,
          }),
        ])
      );
      const cmsRead = await withRole('authenticated', editorId, (c) => c.query(`SELECT public.get_question_for_cms('MEDIA-OK') AS out`));
      assert.equal(cmsRead.rows[0].out.passage_en, 'Sample comprehension text.');
      assert.equal(cmsRead.rows[0].out.mediaUrl, 'https://mock-setu-jet.vercel.app/assets/logo.webp');

      const bulkRes = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.bulk_transition_questions_cms(ARRAY['MEDIA-OK'], 'approved', 'Bulk verified') AS out`)
      );
      assert.equal(bulkRes.rows[0].out.updated, 1);

      // Category/Subject/Topic/Exam pattern CMS RPCs
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_exam_full_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'ssc_cgl',
            category_id: 'ssc',
            title_en: 'SSC CGL',
            is_public: true,
            verification_status: 'practice_draft',
            duration_min: 60,
          }),
        ])
      );
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_exam_full_cms($1::jsonb)`, [
            JSON.stringify({ id: 'ssc_cgl', category_id: 'ssc', title_en: 'SSC CGL', verification_status: 'verified' }),
          ])
        ),
        /FORBIDDEN/
      );

      // Student Mistake Notebook isolation: learnerA sees exact 3 wrong items, learnerB sees 0 of learnerA's mistakes
      const mA = await withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_my_mistakes(null, 50) AS out`));
      assert.equal(mA.rows[0].out.length, 3);
      assert.equal(mA.rows[0].out[0].options_en[mA.rows[0].out[0].correct_index], 'Opt1');
      const mB = await withRole('authenticated', learnerB, (c) => c.query(`SELECT public.get_my_mistakes(null, 50) AS out`));
      assert.equal(mB.rows[0].out.length, 0);
    });

    // Migration 007: Automatic Student Profile + Default Learner Role Trigger, Google Avatar Sanitization, & Owner Preservation
    await t.test('Migration 007: automatic student profile/avatar trigger, learner-only default role, & owner role preservation', async () => {
      const mig007 = fs.readFileSync(path.join(MIGRATIONS_DIR, '007_auth_profiles_and_avatars.sql'), 'utf8');
      await pool.query(mig007);
      await pool.query(mig007); // Idempotent re-apply

      // 1. Insert new Google-like user forging owner metadata -> trigger must force 'learner'
      const googleStudentId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
      await pool.query(
        `INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
        [
          googleStudentId,
          'google.student@example.com',
          JSON.stringify({
            full_name: 'Google Student',
            avatar_url: 'https://lh3.googleusercontent.com/a/test-avatar',
            role: 'owner',
            is_admin: true,
          }),
        ]
      );

      const gProfile = await pool.query(`SELECT display_name, avatar_url FROM public.profiles WHERE id = $1`, [googleStudentId]);
      assert.equal(gProfile.rows.length, 1);
      assert.equal(gProfile.rows[0].display_name, 'Google Student');
      assert.equal(gProfile.rows[0].avatar_url, 'https://lh3.googleusercontent.com/a/test-avatar');

      const gRole = await pool.query(`SELECT role FROM public.user_roles WHERE user_id = $1`, [googleStudentId]);
      assert.equal(gRole.rows.length, 1);
      assert.equal(gRole.rows[0].role, 'learner');

      // 2. Unsafe javascript: avatar_url in OAuth metadata must be stripped cleanly to NULL without blocking signup
      const unsafeAvatarId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
      await pool.query(
        `INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
        [
          unsafeAvatarId,
          'unsafe.avatar@example.com',
          JSON.stringify({
            name: 'Safe Fallback Name',
            picture: 'javascript:alert(1)',
          }),
        ]
      );
      const uProfile = await pool.query(`SELECT display_name, avatar_url FROM public.profiles WHERE id = $1`, [unsafeAvatarId]);
      assert.equal(uProfile.rows[0].display_name, 'Safe Fallback Name');
      assert.equal(uProfile.rows[0].avatar_url, null);

      // 3. Updating metadata on an existing owner NEVER downgrades their 'owner' role
      await pool.query(
        `UPDATE auth.users SET raw_user_meta_data = $2::jsonb WHERE id = $1`,
        [
          ownerId,
          JSON.stringify({
            full_name: 'Platform Owner',
            avatar_url: 'https://lh3.googleusercontent.com/a/owner-avatar',
            role: 'learner',
          }),
        ]
      );
      const ownerRoleAfter = await pool.query(`SELECT role FROM public.user_roles WHERE user_id = $1`, [ownerId]);
      assert.equal(ownerRoleAfter.rows[0].role, 'owner');
      const ownerProfAfter = await pool.query(`SELECT avatar_url FROM public.profiles WHERE id = $1`, [ownerId]);
      assert.equal(ownerProfAfter.rows[0].avatar_url, 'https://lh3.googleusercontent.com/a/owner-avatar');
    });

    // Migration 008: 100k+ Indexes, Keyset Pagination, Resource CMS, Student Analytics & Targeted Mistake Reattempt
    await t.test('Migration 008: keyset pagination, FTS search, resources workflow, streaks/analytics & targeted mistake revision', async () => {
      const mig008 = fs.readFileSync(path.join(MIGRATIONS_DIR, '008_mock_setu_4_scale_and_analytics.sql'), 'utf8');
      await pool.query(mig008);
      await pool.query(mig008); // Idempotent re-apply

      // 1. Verify scale indexes created
      const idxRes = await pool.query(`
        SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname IN ('idx_questions_cms_keyset', 'idx_question_versions_fts', 'idx_questions_status_pool_diff_updated')
      `);
      assert.equal(idxRes.rows.length, 3);

      // 2. Keyset pagination & FTS search authorization + isolation
      await assert.rejects(
        () => withRole('anon', null, (c) => c.query(`SELECT public.list_questions_paginated_cms('', null, null, null, null, false, null, null, 10)`)),
        /permission denied/
      );
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.list_questions_paginated_cms('', null, null, null, null, false, null, null, 10)`)),
        /FORBIDDEN/
      );

      const page1 = await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.list_questions_paginated_cms('', 'quant', 'published', null, null, true, null, null, 2) AS out`)
      );
      const p1 = page1.rows[0].out;
      assert.equal(p1.items.length, 2);
      assert.equal(p1.has_more, true);
      assert.equal('correct_index' in p1.items[0], false);

      const page2 = await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.list_questions_paginated_cms('', 'quant', 'published', null, null, true, $1, $2, 2) AS out`, [
          p1.next_cursor_updated_at,
          p1.next_cursor_id,
        ])
      );
      const p2 = page2.rows[0].out;
      assert.ok(p2.items.length >= 1);
      const page1Ids = new Set(p1.items.map((x) => x.id));
      assert.ok(p2.items.every((x) => !page1Ids.has(x.id)), 'Keyset pages must not overlap');

      const ftsRes = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.list_questions_paginated_cms('Workflow', null, null, null, null, false, null, null, 10) AS out`)
      );
      assert.ok(ftsRes.rows[0].out.items.some((x) => x.id === 'WF-Q1'));

      // 3. Resources CMS workflow (editor cannot self-publish; javascript: URL rejected; reviewer publishes cleanly)
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_resource_cms($1::jsonb)`, [
            JSON.stringify({ kind: 'formula', title_en: 'Bad Link', source_url: 'javascript:alert(1)' }),
          ])
        ),
        /INVALID_SOURCE_URL/
      );

      const edRes = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_resource_cms($1::jsonb) AS out`, [
          JSON.stringify({
            kind: 'formula',
            subject_id: 'quant',
            title_en: 'Percentage & Ratio Formulas',
            title_hi: 'प्रतिशत और अनुपात सूत्र',
            summary_en: 'Core arithmetic conversions',
            body_en: 'x% = x/100',
            source_title: 'Mock Setu Original Compendium',
            review_status: 'published',
          }),
        ])
      );
      assert.equal(edRes.rows[0].out.review_status, 'pending_review');
      const resId = edRes.rows[0].out.id;

      // Anon cannot read pending_review resource
      const anonPending = await withRole('anon', null, (c) => c.query(`SELECT id FROM public.resources WHERE id = $1`, [resId]));
      assert.equal(anonPending.rows.length, 0);

      // Reviewer publishes cleanly; anon can now read it
      const revRes = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.upsert_resource_cms($1::jsonb) AS out`, [
          JSON.stringify({
            id: resId,
            kind: 'formula',
            subject_id: 'quant',
            title_en: 'Percentage & Ratio Formulas',
            title_hi: 'प्रतिशत और अनुपात सूत्र',
            summary_en: 'Core arithmetic conversions',
            body_en: 'x% = x/100',
            review_status: 'published',
          }),
        ])
      );
      assert.equal(revRes.rows[0].out.review_status, 'published');
      const anonPub = await withRole('anon', null, (c) => c.query(`SELECT id, kind FROM public.resources WHERE id = $1`, [resId]));
      assert.equal(anonPub.rows.length, 1);

      // 4. Enriched User Directory includes attempt metrics
      const dirRes = await withRole('authenticated', ownerId, (c) => c.query(`SELECT public.list_user_directory_cms('learner', 50) AS out`));
      const rowA = dirRes.rows[0].out.find((u) => u.user_id === learnerA);
      assert.ok(rowA && rowA.submitted_attempts >= 1);

      // 5. Student Analytics, Streaks & Bookmark isolation (NO answer keys!)
      await withRole('authenticated', learnerA, (c) =>
        c.query(`INSERT INTO public.bookmarks(user_id, question_id) VALUES ($1, 'SEC-Q1') ON CONFLICT DO NOTHING`, [learnerA])
      );
      const analyticsA = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.get_student_dashboard_analytics() AS out`)
      );
      const aOut = analyticsA.rows[0].out;
      assert.ok(aOut.streak.current_streak_days >= 1);
      assert.ok(aOut.overall.submitted_attempts >= 1);
      assert.ok(aOut.subject_stats.length >= 1);
      assert.ok(aOut.weak_topics.length >= 1);
      assert.equal(aOut.bookmarks.length, 1);
      assert.equal(aOut.bookmarks[0].question_id, 'SEC-Q1');
      assert.equal('correct_index' in aOut.bookmarks[0], false);

      const analyticsB = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.get_student_dashboard_analytics() AS out`)
      );
      assert.equal(analyticsB.rows[0].out.bookmarks.length, 0);

      // 6. Targeted Mistake Reattempt strictly filters to published questions & scores cleanly
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'UNPUB-M8-1',
            subjectPool: 'quant',
            question_en: 'Unpublished Draft Q',
            options_en: ['A', 'B', 'C', 'D'],
            correctIndex: 0,
            reviewStatus: 'pending_review',
          }),
        ])
      );
      const revStart = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.start_attempt(null, 'mistake_revision', $1::jsonb, null) AS out`, [
          JSON.stringify({
            title: 'Targeted Mistake Practice',
            durationMin: 0,
            questionIds: ['SEC-Q1', 'SEC-Q2', 'UNPUB-M8-1'],
          }),
        ])
      );
      const revAttempt = revStart.rows[0].out;
      assert.equal(revAttempt.items.length, 2, 'Unpublished UNPUB-M8-1 must be excluded from targeted revision');
      assert.equal(revAttempt.attempt.is_ranked_eligible, false);
      assert.equal('correct_index' in revAttempt.items[0], false);
    });

    // Migration 009: Enterprise Admin Panel, Subtopics, Clone/Bulk/Review, Account Restrictions, Announcements, Settings, Analytics & Export RBAC
    await t.test('Migration 009: enterprise admin panel schema, RBAC, workflows, restrictions, settings, search & audit exports', async () => {
      const mig009 = fs.readFileSync(path.join(MIGRATIONS_DIR, '009_enterprise_admin_panel.sql'), 'utf8');
      await pool.query(mig009);
      await pool.query(mig009); // Verify full idempotency on populated DB

      const adminId = '66666666-6666-6666-6666-666666666666';

      // 1. Enterprise Dashboard Analytics + Date Range (learner blocked, staff allowed)
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) => c.query(`SELECT public.get_admin_dashboard_analytics_cms(30, null, null)`)),
        /FORBIDDEN/
      );
      const dashRes = await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.get_admin_dashboard_analytics_cms(7, '2020-01-01'::date, '2030-12-31'::date) AS out`)
      );
      const dash = dashRes.rows[0].out;
      assert.ok(dash.kpis.total_questions >= 6);
      assert.ok(dash.daily_series.length >= 1);
      assert.ok(Array.isArray(dash.popular_tests));
      assert.ok(Array.isArray(dash.recent_activities));

      // 2. Hierarchical Taxonomy: Topic + Subtopic CRUD + Exam Version pattern extensions + Category archive
      const topicCreate = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_topic_cms($1::jsonb) AS out`, [
          JSON.stringify({ subject_id: 'quant', slug: 'interest-math', name_en: 'Simple & Compound Interest', name_hi: 'ब्याज' }),
        ])
      );
      const topicRow = topicCreate.rows[0].out;
      const subRes = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_subtopic_cms($1::jsonb) AS out`, [
          JSON.stringify({
            topic_id: topicRow.id,
            slug: 'compound-interest-sub',
            name_en: 'Compound Interest',
            name_hi: 'चक्रवृद्धि ब्याज',
          }),
        ])
      );
      assert.equal(subRes.rows[0].out.slug, 'compound-interest-sub');

      const examUp = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.upsert_exam_full_cms($1::jsonb) AS out`, [
          JSON.stringify({
            id: 'ssc-cgl',
            category_id: 'ssc',
            title_en: 'SSC CGL Tier I',
            description_en: 'Combined Graduate Level Tier 1 exam',
            is_public: true,
            is_featured: true,
            total_questions: 100,
            total_marks: 200,
            instructions_en: 'Negative marking 0.50 per wrong answer.',
          }),
        ])
      );
      assert.equal(examUp.rows[0].out.ok, true);

      // 3. Question CMS: Subtopic, Clone as Draft, Bulk Metadata, Reviewer Reject/Restore, and 11-arg Paginated Filters
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'M9-Q1',
            subjectPool: 'quant',
            topic: 'percentage',
            subtopic: 'compound-interest-sub',
            difficulty: 'medium',
            origin: 'original_practice',
            question_en: 'Find compound interest on Rs 1000 at 10% for 2 years.',
            options_en: ['Rs 200', 'Rs 210', 'Rs 220', 'Rs 190'],
            correctIndex: 1,
            explanation_en: '1000 * 1.1^2 - 1000 = 210',
            reviewStatus: 'pending_review',
          }),
        ])
      );

      const cloneRes = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.clone_question_cms('M9-Q1', 'M9-Q1-CLONE') AS out`)
      );
      assert.equal(cloneRes.rows[0].out.review_status, 'draft');

      // Reviewer moves M9-Q1 to in_review then rejects back to draft with correction notes
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M9-Q1', 'in_review', 'Checking formula accuracy')`)
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M9-Q1', 'draft', 'Add Hindi option labels')`)
      );

      // Archive then restore M9-Q1-CLONE back to draft
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M9-Q1-CLONE', 'archived', 'Duplicate check')`)
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M9-Q1-CLONE', 'draft', 'Restored for revision')`)
      );

      const qDetail = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.get_question_for_cms('M9-Q1') AS out`)
      );
      assert.equal(qDetail.rows[0].out.subtopic, 'compound-interest-sub');
      assert.ok(qDetail.rows[0].out.reviewEvents.length >= 2);

      const bulkMeta = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.bulk_assign_question_metadata_cms($1::text[], 'arithmetic', 'compound-interest-sub', $2::text[], false) AS out`, [
          ['M9-Q1', 'M9-Q1-CLONE'],
          ['tier1', 'ci'],
        ])
      );
      assert.equal(bulkMeta.rows[0].out.updated, 2);

      // 11-arg paginated query with origin + subtopic filters
      const page11 = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.list_questions_paginated_cms('', 'quant', '', '', 'arithmetic', false, null, null, 20, 'original_practice', 'compound-interest-sub') AS out`)
      );
      assert.ok(page11.rows[0].out.items.some((x) => x.id === 'M9-Q1'));

      // 4. Test Builder: Auto-Pick live counts (only picks approved/published, excludes drafts/excludeIds)
      const autoRes = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.auto_select_questions_for_section_cms('quant', '', '', 5, $1::text[]) AS out`, [['SEC-Q2']])
      );
      assert.ok(autoRes.rows[0].out.available_count >= 1);
      assert.ok(!autoRes.rows[0].out.items.some((x) => x.question_id === 'M9-Q1' || x.question_id === 'SEC-Q2'));

      // 5. Student Management & Server-Side Restriction Enforcement
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) => c.query(`SELECT public.get_student_detail_cms($1)`, [learnerB])),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) => c.query(`SELECT public.set_user_account_status_cms($1, 'restricted', 'test')`, [ownerId])),
        /FORBIDDEN/
      );

      await withRole('authenticated', adminId, (c) =>
        c.query(`SELECT public.set_user_account_status_cms($1, 'restricted', 'Multiple spam reports') AS out`, [learnerB])
      );
      await assert.rejects(
        () => withRole('authenticated', learnerB, (c) => c.query(`SELECT public.start_attempt('sec-test-01', 'full_mock', null, null)`)),
        /ACCOUNT_RESTRICTED/
      );
      await withRole('authenticated', adminId, (c) =>
        c.query(`SELECT public.set_user_account_status_cms($1, 'active', 'Appeal verified') AS out`, [learnerB])
      );
      const restoredStart = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.start_attempt('sec-test-01', 'full_mock', null, null) AS out`)
      );
      assert.ok(restoredStart.rows[0].out.attempt.id);

      const stuDetail = await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.get_student_detail_cms($1) AS out`, [learnerA])
      );
      assert.equal(stuDetail.rows[0].out.account_status, 'active');
      assert.ok(Array.isArray(stuDetail.rows[0].out.attempts));

      // 6. Study Material Kinds (8 types) + Unsafe Attachment URL Rejected
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_resource_cms($1::jsonb)`, [
            JSON.stringify({ kind: 'chapter_notes', title_en: 'Bad Attachment', attachment_url: 'javascript:alert(1)' }),
          ])
        ),
        /INVALID_ATTACHMENT_URL/
      );
      const chNote = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.upsert_resource_cms($1::jsonb) AS out`, [
          JSON.stringify({
            kind: 'chapter_notes',
            subject_id: 'quant',
            title_en: 'Ratio & Proportion PDF Guide',
            attachment_url: 'https://example.supabase.co/storage/v1/object/public/study-materials/ratio.pdf',
            attachment_name: 'ratio.pdf',
            attachment_mime: 'application/pdf',
            review_status: 'published',
          }),
        ])
      );
      assert.equal(chNote.rows[0].out.kind, 'chapter_notes');

      // 7. Support Issue Assignment & Resolution
      await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.submit_issue_report('SEC-Q1', null, 'wrong_answer', 'Please verify step 2')`)
      );
      const issueList = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.list_issues_cms('open', null, 10) AS out`)
      );
      assert.ok(issueList.rows[0].out.length >= 1);
      const issueUpd = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.update_issue_report_cms($1, 'resolved', $2, 'Explanation clarified') AS out`, [
          issueList.rows[0].out[0].id,
          reviewerId,
        ])
      );
      assert.equal(issueUpd.rows[0].out.status, 'resolved');

      // 8. Announcements & Website Settings RBAC + Public Visibility
      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_announcement_cms($1::jsonb)`, [
            JSON.stringify({ kind: 'announcement', title_en: 'Test', is_published: true }),
          ])
        ),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) =>
          c.query(`SELECT public.upsert_announcement_cms($1::jsonb)`, [
            JSON.stringify({ kind: 'announcement', title_en: 'Test', link_url: 'javascript:evil()', is_published: true }),
          ])
        ),
        /INVALID_LINK_URL/
      );
      await withRole('authenticated', adminId, (c) =>
        c.query(`SELECT public.upsert_announcement_cms($1::jsonb) AS out`, [
          JSON.stringify({ kind: 'test_release', title_en: 'New SSC Test Live', link_url: '/tests', is_published: true, is_pinned: true }),
        ])
      );
      const anonAnn = await withRole('anon', null, (c) => c.query(`SELECT title_en FROM public.announcements`));
      assert.ok(anonAnn.rows.some((r) => r.title_en === 'New SSC Test Live'));

      await assert.rejects(
        () => withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.upsert_site_settings_cms($1::jsonb)`, [JSON.stringify({ platform_name: 'Hacked' })])
        ),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', adminId, (c) =>
          c.query(`SELECT public.upsert_site_settings_cms($1::jsonb)`, [JSON.stringify({ support_email: 'not-an-email' })])
        ),
        /INVALID_EMAIL/
      );
      const setRes = await withRole('authenticated', adminId, (c) =>
        c.query(`SELECT public.upsert_site_settings_cms($1::jsonb) AS out`, [
          JSON.stringify({
            platform_name: 'Mock Setu',
            support_email: 'support@mocksetu.example',
            footer_notice_en: 'All mock tests are practice aids.',
            social_links: { telegram: 'https://t.me/mocksetu' },
          }),
        ])
      );
      assert.equal(setRes.rows[0].out.support_email, 'support@mocksetu.example');

      // 9. Reporting Analytics, Global Search, Audit Logs & Export RBAC
      const repRes = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.get_admin_reporting_analytics_cms(10) AS out`)
      );
      assert.ok(repRes.rows[0].out.most_attempted_tests.length >= 1);

      const gSearchEditor = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.global_admin_search_cms('SSC', 5) AS out`)
      );
      assert.equal(gSearchEditor.rows[0].out.users.length, 0, 'Editors must NOT receive user search results');
      assert.ok(gSearchEditor.rows[0].out.exams.length >= 1);

      await assert.rejects(
        () => withRole('authenticated', editorId, (c) => c.query(`SELECT public.list_audit_logs_cms(null, null, 20)`)),
        /FORBIDDEN/
      );
      const logsRev = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.list_audit_logs_cms(null, null, 20) AS out`)
      );
      assert.ok(logsRev.rows[0].out.length >= 3);

      // Export with answer keys strictly restricted to owner/admin
      await assert.rejects(
        () => withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.admin_export_bundle_cms('questions', true)`)),
        /FORBIDDEN/
      );
      const revExportSafe = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.admin_export_bundle_cms('questions', false) AS out`)
      );
      assert.equal('correctIndex' in revExportSafe.rows[0].out.data[0], false);
      const ownerExportKeys = await withRole('authenticated', ownerId, (c) =>
        c.query(`SELECT public.admin_export_bundle_cms('questions', true) AS out`)
      );
      assert.ok('correctIndex' in ownerExportKeys.rows[0].out.data[0]);

      // Verify zero TRUNCATE/REFERENCES/TRIGGER privileges leaked onto public schema
      const unsafePriv = await pool.query(`
        SELECT COUNT(*)::int AS cnt FROM information_schema.role_table_grants
        WHERE grantee IN ('anon', 'authenticated') AND table_schema = 'public'
          AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER')
      `);
      assert.equal(unsafePriv.rows[0].cnt, 0);
    });

    // Migration 010: Phase 2 Subjects (9), Exams, PYQ Provenance, Difficulty Tiers, Smart Custom Pool & Import Batches
    await t.test('Migration 010: phase 2 taxonomy, PYQ fields, difficulty/origin constraints, reuse mapping, custom pool & CA metadata', async () => {
      const mig010 = fs.readFileSync(path.join(MIGRATIONS_DIR, '010_phase2_content_architecture.sql'), 'utf8');
      await pool.query(mig010);
      await pool.query(mig010); // Verify idempotency on populated DB

      // 1. All 9 subject pools and all 7 exam categories exist
      const subjCount = Number((await pool.query('SELECT COUNT(*) FROM public.subjects')).rows[0].count);
      const catCount = Number((await pool.query('SELECT COUNT(*) FROM public.categories')).rows[0].count);
      const examCount = Number((await pool.query('SELECT COUNT(*) FROM public.exams')).rows[0].count);
      assert.ok(subjCount >= 9, `Expected >= 9 subjects, got ${subjCount}`);
      assert.ok(catCount >= 7, `Expected >= 7 categories, got ${catCount}`);
      assert.ok(examCount >= 28, `Expected >= 28 exams, got ${examCount}`);

      // 2. Question CMS supports extended difficulties ('foundation', 'moderate', 'advanced'), new origin, PYQ fields & formulas
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'M10-COMP-1',
            subjectPool: 'computer',
            topic: 'networking',
            subtopic: 'osi_layers',
            difficulty: 'moderate',
            origin: 'pyq_pattern_original',
            examCompatibility: ['gate_cs', 'ccc', 'ssc_cgl'],
            estimatedTimeSec: 45,
            formula_en: '7 OSI layers from Physical to Application',
            shortcut_en: 'Remember: Please Do Not Throw Sausage Pizza Away',
            common_mistakes_en: 'Confusing Transport (Layer 4) with Network (Layer 3)',
            question_en: 'Which OSI layer handles end-to-end process-to-process transport and TCP/UDP port addressing?',
            question_hi: 'कौन-सी OSI परत एंड-टू-एंड ट्रांसपोर्ट और TCP/UDP पोर्ट एड्रेसिंग संभालती है?',
            options_en: ['Network Layer', 'Transport Layer', 'Session Layer', 'Data Link Layer'],
            options_hi: ['नेटवर्क लेयर', 'ट्रांसपोर्ट लेयर', 'सेशन लेयर', 'डेटा लिंक लेयर'],
            correctIndex: 1,
            explanation_en: 'Layer 4 (Transport Layer) manages TCP/UDP segments and port numbers.',
            explanation_hi: 'लेयर 4 (ट्रांसपोर्ट लेयर) TCP/UDP सेगमेंट और पोर्ट नंबर प्रबंधित करती है।',
            reviewStatus: 'pending_review',
          }),
        ])
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M10-COMP-1', 'approved', 'Verified technical details')`)
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M10-COMP-1', 'published', 'Published for Phase 2 computer track')`)
      );

      const q10 = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.get_question_for_cms('M10-COMP-1') AS out`)
      );
      assert.equal(q10.rows[0].out.difficulty, 'moderate');
      assert.equal(q10.rows[0].out.origin, 'pyq_pattern_original');
      assert.ok(q10.rows[0].out.shortcut_en.includes('Pizza'));

      // 3. Language purity check: 'hindi' subject starts attempt cleanly as hindi_only without key leaks
      await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.upsert_question_cms($1::jsonb)`, [
          JSON.stringify({
            id: 'M10-HIN-1',
            subjectPool: 'hindi',
            topic: 'sandhi_samas',
            difficulty: 'foundation',
            origin: 'original_practice',
            question_en: "'विद्या + आलय' की संधि क्या होगी?",
            question_hi: "'विद्या + आलय' की संधि क्या होगी?",
            options_en: ['विद्यालय', 'विद्याल्य', 'विदयालय', 'विद्यालाय'],
            options_hi: ['विद्यालय', 'विद्याल्य', 'विदयालय', 'विद्यालाय'],
            correctIndex: 0,
            explanation_en: 'दीर्घ स्वर संधि (आ + आ = आ) से विद्यालय बनता है।',
            reviewStatus: 'pending_review',
          }),
        ])
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M10-HIN-1', 'approved', 'Verified Hindi')`)
      );
      await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.transition_question_status('M10-HIN-1', 'published', 'Published Hindi')`)
      );

      // 4. Smart custom pool check & strict count enforcement
      const poolCnt = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.count_custom_practice_pool(ARRAY['computer'], 'moderate', '', 'gate_cs', 'all') AS out`)
      );
      assert.equal(Number(poolCnt.rows[0].out.available_count), 1);

      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) =>
          c.query(`SELECT public.start_attempt(null, 'custom_shared', $1::jsonb, null)`, [
            JSON.stringify({ subjectPools: ['computer'], count: 10, difficulty: 'moderate', examId: 'gate_cs', strictCount: true }),
          ])
        ),
        /INSUFFICIENT_POOL/
      );

      const customHin = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.start_attempt(null, 'custom_shared', $1::jsonb, null) AS out`, [
          JSON.stringify({ subjectPools: ['hindi'], count: 1, difficulty: 'foundation' }),
        ])
      );
      assert.equal(customHin.rows[0].out.items[0].language_policy, 'hindi_only');
      assert.equal('correct_index' in customHin.rows[0].out.items[0], false);

      // Unauthenticated call with 'incorrect' source filter is blocked cleanly
      const anonInc = await withRole('anon', null, (c) =>
        c.query(`SELECT public.count_custom_practice_pool(ARRAY['quant'], 'all', '', '', 'incorrect') AS out`)
      );
      assert.equal(anonInc.rows[0].out.requires_auth, true);

      // 5. Batch tracking & question-to-exam reuse mapping
      const evRow = (await pool.query(`SELECT id FROM public.exam_versions WHERE exam_id = 'ssc_cgl' LIMIT 1`)).rows[0];
      if (evRow) {
        const mapOut = await withRole('authenticated', editorId, (c) =>
          c.query(`SELECT public.map_questions_to_exam_cms($1, 'computer', ARRAY['M10-COMP-1']) AS out`, [evRow.id])
        );
        assert.equal(mapOut.rows[0].out.ok, true);
      }

      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) =>
          c.query(`SELECT public.record_import_batch_cms($1::jsonb)`, [JSON.stringify({ batchId: 'b-hack', subjectPool: 'quant' })])
        ),
        /FORBIDDEN/
      );
      const bOut = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.record_import_batch_cms($1::jsonb) AS out`, [
          JSON.stringify({ batchId: 'batch-test-01', targetExamId: 'ssc_cgl', subjectPool: 'quant', topic: 'percentage', generatedCount: 50, validCount: 50 }),
        ])
      );
      assert.equal(bOut.rows[0].out.review_status, 'pending_review');

      // 6. Current Affairs resource metadata
      const caRes = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.upsert_resource_cms($1::jsonb) AS out`, [
          JSON.stringify({
            kind: 'current_affairs',
            ca_category: 'science_tech',
            event_date: '2026-12-01',
            publication_date: '2026-12-07',
            title_en: 'ISRO Mission Milestone Summary',
            source_title: 'PIB India Official Release',
            source_url: 'https://pib.gov.in/',
            linked_question_ids: ['SEC-Q1'],
            review_status: 'published',
          }),
        ])
      );
      assert.equal(caRes.rows[0].out.ca_category, 'science_tech');
    });

    await t.test('Migration 011: Exam Categories question sync, bulk exam compatibility & import service compat diff', async () => {
      const mig011 = fs.readFileSync(path.join(MIGRATIONS_DIR, '011_exam_category_question_sync.sql'), 'utf8');
      await pool.query(mig011);
      await pool.query(mig011); // Double-run idempotency

      // Learner and anon strictly forbidden from bulk exam compatibility & sync RPCs
      await assert.rejects(
        () => withRole('authenticated', learnerA, (c) =>
          c.query(`SELECT public.sync_questions_to_exam_categories_cms('ssc', true)`)
        ),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('anon', null, (c) =>
          c.query(`SELECT public.bulk_assign_question_exam_compat_cms(ARRAY['SEC-Q1'], ARRAY['ssc_cgl'], false)`)
        ),
        /permission denied/
      );

      // Sync via editor role updates ssc_cgl pool and ensures published question is queryable by exam_id
      const syncOut = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.sync_questions_to_exam_categories_cms('ssc', true) AS out`)
      );
      assert.equal(syncOut.rows[0].out.ok, true);

      const sscPool = await withRole('anon', null, (c) =>
        c.query(`SELECT public.count_custom_practice_pool(null, 'all', '', 'ssc_cgl', 'all') AS out`)
      );
      assert.ok(Number(sscPool.rows[0].out.available_count) >= 1, 'SSC CGL pool must include synced published questions');

      // Bulk assign exam compatibility (replace mode)
      const bulkCompat = await withRole('authenticated', editorId, (c) =>
        c.query(`SELECT public.bulk_assign_question_exam_compat_cms(ARRAY['M10-HIN-1'], ARRAY['up_police', 'ctet'], true) AS out`)
      );
      assert.equal(bulkCompat.rows[0].out.updated, 1);

      const upPolicePool = await withRole('authenticated', learnerA, (c) =>
        c.query(`SELECT public.count_custom_practice_pool(ARRAY['hindi'], 'all', '', 'up_police', 'all') AS out`)
      );
      assert.equal(Number(upPolicePool.rows[0].out.available_count), 1);

      // service_role import_question_service updates examCompatibility cleanly even when stem matches
      const svcCompat = await pool.query(`
        SELECT public.import_question_service($1::jsonb) AS out
      `, [
        JSON.stringify({
          id: 'M10-COMP-1',
          subjectPool: 'computer',
          topic: 'networking',
          question_en: 'Which OSI layer handles end-to-end process-to-process transport and TCP/UDP port addressing?',
          options_en: ['Network Layer', 'Transport Layer', 'Session Layer', 'Data Link Layer'],
          correctIndex: 1,
          examCompatibility: ['gate_cs', 'ssc_cgl', 'rrb_ntpc'],
        }),
      ]);
      assert.equal(svcCompat.rows[0].out.ok, true);
      assert.equal(svcCompat.rows[0].out.compat_updated, true);
      assert.equal(svcCompat.rows[0].out.review_status, 'published');
    });

    await t.test('Phase 2B E2E: Import Phase 2B batch & SSC CGL mock -> enforce review gate -> publish -> CBT lifecycle + exact +2/-0.50 score + mistake notebook', async () => {
      const starterQs = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/private-imports/question_bank_v2.json'), 'utf8')).questions || [];
      const phase2bQs = fs
        .readdirSync(path.join(ROOT, 'content/phase-2b'))
        .filter((f) => /^batch-\d+\.json$/.test(f))
        .sort()
        .flatMap((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/phase-2b', f), 'utf8')).questions || []);
      const qById = new Map([...starterQs, ...phase2bQs].map((q) => [q.id, q]));

      const fullMocks = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/phase-2b/blueprints/full_mocks.json'), 'utf8')).tests || [];
      const sscMock = fullMocks.find((m) => m.slug === 'ssc-cgl-full-mock-01');
      assert.ok(sscMock, 'ssc-cgl-full-mock-01 blueprint must exist');
      const sscQuestionIds = sscMock.sections.flatMap((s) => s.questionIds);
      assert.equal(sscQuestionIds.length, 100);

      // 1. Bulk import all 100 referenced questions as pending_review via service_role RPC
      for (const qid of sscQuestionIds) {
        const q = qById.get(qid);
        assert.ok(q, `Referenced question ${qid} missing`);
        const impQ = await pool.query(`SELECT public.import_question_service($1::jsonb) AS out`, [
          JSON.stringify({ ...q, reviewStatus: 'pending_review' }),
        ]);
        assert.equal(impQ.rows[0].out.ok, true);
      }

      // Confirm new Phase 2B items imported strictly in pending_review
      const ms2bIds = sscQuestionIds.filter((id) => id.startsWith('MS2B-'));
      assert.ok(ms2bIds.length > 0);
      const { rows: statusRows } = await pool.query(
        `SELECT review_status FROM public.questions WHERE id = ANY($1::text[])`,
        [ms2bIds]
      );
      assert.ok(statusRows.every((r) => r.review_status === 'pending_review'));

      // 2. Import draft blueprint via service_role RPC
      const impBp = await pool.query(`SELECT public.import_test_blueprint_service($1::jsonb) AS out`, [
        JSON.stringify(sscMock),
      ]);
      assert.equal(impBp.rows[0].out.ok, true);
      assert.equal(impBp.rows[0].out.mapped, 100);
      assert.equal(impBp.rows[0].out.status, 'draft');
      const testId = impBp.rows[0].out.test_id;

      // 3. Student cannot publish; Reviewer cannot publish while questions remain pending_review
      await assert.rejects(
        () => withRole('authenticated', learnerB, (c) => c.query(`SELECT public.publish_test($1)`, [testId])),
        /FORBIDDEN/
      );
      await assert.rejects(
        () => withRole('authenticated', reviewerId, (c) => c.query(`SELECT public.publish_test($1)`, [testId])),
        /UNREVIEWED_ITEMS/
      );

      // 4. Reviewer bulk-approves all 100 questions and publishes test
      const bulkApp = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.bulk_transition_questions_cms($1::text[], 'approved', 'Phase 2B test approved') AS out`, [
          sscQuestionIds,
        ])
      );
      assert.equal(bulkApp.rows[0].out.ok, true);

      const pub = await withRole('authenticated', reviewerId, (c) =>
        c.query(`SELECT public.publish_test($1) AS out`, [testId])
      );
      assert.equal(pub.rows[0].out.status, 'published');

      // 5. Verify public catalog view exposes 100Q / +2 / -0.50 SSC CGL mock cleanly without leaking answer keys
      const catRows = await withRole('anon', null, (c) =>
        c.query(`SELECT slug, total_questions, positive_num, positive_den, negative_num, negative_den FROM public.public_published_tests_summary WHERE slug = 'ssc-cgl-full-mock-01'`)
      );
      assert.equal(catRows.rows.length, 1);
      assert.equal(Number(catRows.rows[0].total_questions), 100);
      assert.equal(Number(catRows.rows[0].positive_num), 2);
      assert.equal(Number(catRows.rows[0].negative_num), 1);
      assert.equal(Number(catRows.rows[0].negative_den), 2);

      // 6. Student starts CBT attempt, verifies zero answer-key leak & persistence across reload, submits & verifies score
      const startedRes = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.start_attempt('ssc-cgl-full-mock-01', 'full_mock', null, null) AS out`)
      );
      const started = startedRes.rows[0].out;
      const attemptId = started.attempt.id;
      assert.equal(started.items.length, 100);
      assert.equal('correct_index' in started.items[0], false);
      assert.equal('explanation_en' in started.items[0], false);

      await assert.rejects(
        () => withRole('authenticated', learnerB, (c) => c.query(`SELECT public.get_review($1, null)`, [attemptId])),
        /FORBIDDEN/
      );

      // Resolve correct/wrong slots for Q0 (right), Q1 (right), Q2 (wrong)
      const q0Src = qById.get(started.items[0].question_id);
      const q1Src = qById.get(started.items[1].question_id);
      const q2Src = qById.get(started.items[2].question_id);
      const q0Right = started.items[0].options_en.indexOf(q0Src.options_en[q0Src.correctIndex]);
      const q1Right = started.items[1].options_en.indexOf(q1Src.options_en[q1Src.correctIndex]);
      const q2Right = started.items[2].options_en.indexOf(q2Src.options_en[q2Src.correctIndex]);
      const q2Wrong = (q2Right + 1) % 4;
      assert.ok(q0Right >= 0 && q1Right >= 0 && q2Wrong !== q2Right);

      // Save responses + mark Q2 reviewed
      await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.save_responses($1, $2::jsonb, 0, 2, 'en', 0, null)`, [
          attemptId,
          JSON.stringify([
            { question_index: 0, saved_index: q0Right, is_visited: true, time_spent_ms: 4000 },
            { question_index: 1, saved_index: q1Right, is_visited: true, time_spent_ms: 5000 },
            { question_index: 2, saved_index: q2Wrong, is_visited: true, time_spent_ms: 6000 },
          ]),
        ])
      );

      // Simulate browser refresh / resume via get_attempt_questions -> saved responses persist!
      const resumed = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.get_attempt_questions($1, null) AS out`, [attemptId])
      );
      const savedByIdx = new Map(resumed.rows[0].out.responses.map((r) => [r.question_index, r.saved_index]));
      assert.equal(savedByIdx.get(0), q0Right);
      assert.equal(savedByIdx.get(1), q1Right);
      assert.equal(savedByIdx.get(2), q2Wrong);

      // Finalize attempt -> 2 correct (+4) + 1 wrong (-0.50) + 97 skipped = 3.5 = 7/2 out of 200
      const finRes = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.finalize_attempt($1, true, null) AS out`, [attemptId])
      );
      const scoreObj = finRes.rows[0].out.result;
      assert.equal(scoreObj.correct_count, 2);
      assert.equal(scoreObj.wrong_count, 1);
      assert.equal(scoreObj.skipped_count, 97);
      assert.equal(scoreObj.attempted_count, 3);
      assert.equal(scoreObj.score_num, 7);
      assert.equal(scoreObj.score_den, 2);
      assert.equal(scoreObj.max_score_num, 200);
      assert.equal(scoreObj.max_score_den, 1);
      assert.equal(scoreObj.negative_deducted_num, 1);
      assert.equal(scoreObj.negative_deducted_den, 2);

      // Post-submit review returns explanations and exact answer keys
      const reviewRes = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.get_review($1, null) AS out`, [attemptId])
      );
      const rev0 = reviewRes.rows[0].out.items[0];
      assert.equal(rev0.options_en[rev0.correct_index], q0Src.options_en[q0Src.correctIndex]);
      assert.equal(rev0.explanation_en, q0Src.explanation_en);

      // Wrong Q2 populates learnerB's Mistake Notebook automatically
      const mistakesRes = await withRole('authenticated', learnerB, (c) =>
        c.query(`SELECT public.get_my_mistakes(null, 20) AS out`)
      );
      const mistakes = mistakesRes.rows[0].out;
      assert.ok(mistakes.some((m) => m.question_id === started.items[2].question_id));
    });
  } finally {
    await pool.end().catch(() => {});
    try {
      execFileSync(pgCtlBin, ['-D', pgDir, 'stop', '-m', 'immediate'], { stdio: 'ignore' });
    } catch {
      // Ignore stop errors
    }
    fs.rmSync(pgDir, { recursive: true, force: true });
  }
});
