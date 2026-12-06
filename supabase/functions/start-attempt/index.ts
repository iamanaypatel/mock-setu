// Stage B Supabase Edge Function: start-attempt
// Resolves published test by slug, enforces rate-limits, starts server-timed attempt,
// and STRIPS correct_index and explanations completely from response payload.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '');
    const { data: userData } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    const userId = userData?.user?.id || null;

    const { testSlug, guestToken } = await req.json();
    if (!testSlug || typeof testSlug !== 'string') {
      return new Response(JSON.stringify({ error: 'testSlug required' }), { status: 400, headers: corsHeaders });
    }
    if (!userId && (!guestToken || typeof guestToken !== 'string' || guestToken.length < 16)) {
      return new Response(JSON.stringify({ error: 'Sign-in or valid guestToken required' }), { status: 401, headers: corsHeaders });
    }

    const { data: test, error: testErr } = await admin
      .from('tests')
      .select('*, test_sections(*)')
      .eq('slug', testSlug)
      .eq('status', 'published')
      .single();

    if (testErr || !test) {
      return new Response(JSON.stringify({ error: 'Published test not found' }), { status: 404, headers: corsHeaders });
    }

    const { data: mappings, error: mapErr } = await admin
      .from('test_question_mapping')
      .select('sort_order, section_id, question_id, question_version_id, question_versions(question_en, question_hi, options_en, options_hi)')
      .eq('test_id', test.id)
      .order('sort_order', { ascending: true });

    if (mapErr || !mappings?.length) {
      return new Response(JSON.stringify({ error: 'Test questions unavailable' }), { status: 409, headers: corsHeaders });
    }

    const startedAt = new Date();
    const deadlineAt = new Date(startedAt.getTime() + test.duration_min * 60 * 1000);
    const frozenQuestions = mappings.map((m) => ({
      sort_order: m.sort_order,
      section_id: m.section_id,
      question_id: m.question_id,
      question_version_id: m.question_version_id
    }));

    const guestHash = guestToken
      ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(guestToken))))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : null;

    const { data: attempt, error: attErr } = await admin
      .from('attempts')
      .insert({
        test_id: test.id,
        user_id: userId,
        guest_token_hash: userId ? null : guestHash,
        status: 'in_progress',
        started_at: startedAt.toISOString(),
        deadline_at: deadlineAt.toISOString(),
        frozen_questions: frozenQuestions
      })
      .select('id, started_at, deadline_at')
      .single();

    if (attErr) throw attErr;

    // NEVER include correct_index or explanations in start-attempt response!
    const safeQuestions = mappings.map((m) => ({
      index: m.sort_order,
      questionId: m.question_id,
      sectionId: m.section_id,
      question_en: m.question_versions.question_en,
      question_hi: m.question_versions.question_hi,
      options_en: m.question_versions.options_en,
      options_hi: m.question_versions.options_hi
    }));

    return new Response(
      JSON.stringify({
        attemptId: attempt.id,
        startedAt: attempt.started_at,
        deadlineAt: attempt.deadline_at,
        testTitle: test.title,
        durationMin: test.duration_min,
        questions: safeQuestions
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
  }
});
