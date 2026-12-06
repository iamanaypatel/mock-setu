// Stage B Supabase Edge Function: submit-attempt
// Verifies ownership, persists final responses (before deadline check),
// calls atomic submit_test_attempt RPC (row-locked against double submit),
// and ONLY THEN returns correct_index and explanations.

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

    const { attemptId, responses = [], guestToken, autoSubmitted = false } = await req.json();
    if (!attemptId) {
      return new Response(JSON.stringify({ error: 'attemptId required' }), { status: 400, headers: corsHeaders });
    }

    const guestHash = guestToken
      ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(guestToken))))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : null;

    // Fetch attempt to verify ownership before saving responses
    const { data: existing, error: fetchErr } = await admin
      .from('attempts')
      .select('id, user_id, guest_token_hash, status, deadline_at')
      .eq('id', attemptId)
      .single();

    if (fetchErr || !existing) {
      return new Response(JSON.stringify({ error: 'Attempt not found' }), { status: 404, headers: corsHeaders });
    }
    if ((existing.user_id && existing.user_id !== userId) || (!existing.user_id && existing.guest_token_hash !== guestHash)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: corsHeaders });
    }

    if (existing.status === 'in_progress' && Array.isArray(responses) && responses.length > 0) {
      const rows = responses.map((r) => ({
        attempt_id: attemptId,
        question_index: r.questionIndex,
        question_id: r.questionId,
        selected_index: r.selectedIndex ?? null,
        is_marked: Boolean(r.isMarked),
        is_visited: Boolean(r.isVisited),
        time_spent_ms: Math.max(0, Number(r.timeSpentMs || 0))
      }));
      await admin.from('responses').upsert(rows, { onConflict: 'attempt_id,question_index' });
    }

    const { data: scored, error: rpcErr } = await admin.rpc('submit_test_attempt', {
      p_attempt_id: attemptId,
      p_user_id: userId,
      p_guest_token_hash: userId ? null : guestHash,
      p_auto_submitted: Boolean(autoSubmitted)
    });
    if (rpcErr) throw rpcErr;

    // Return solution review keys ONLY now that attempt status is 'submitted'
    const versionIds = (scored.frozen_questions || []).map((x: { question_version_id: string }) => x.question_version_id);
    const { data: keys } = await admin
      .from('question_versions')
      .select('id, question_id, correct_index, explanation_en, explanation_hi')
      .in('id', versionIds);

    return new Response(JSON.stringify({ attempt: scored, solutions: keys || [] }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
  }
});
