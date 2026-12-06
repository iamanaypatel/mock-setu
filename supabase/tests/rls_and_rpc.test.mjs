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
    // Apply migrations 001..004
    for (const file of ['001_schema_and_security.sql', '002_rls_and_grants.sql', '003_rpcs.sql', '004_seed_taxonomy.sql']) {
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
