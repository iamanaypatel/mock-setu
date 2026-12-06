// Mock Setu 3.0 Edge Function: submit-attempt
// Saves optional final response delta before deadline, runs atomic finalize_attempt RPC,
// and returns scored result + review solutions only after submission.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization') || `Bearer ${anonKey}`;
    const client = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { attemptId, responses = [], guestToken = null, autoSubmitted = false } = await req.json();
    if (!attemptId) {
      return new Response(JSON.stringify({ error: 'attemptId required' }), { status: 400, headers: corsHeaders });
    }

    if (Array.isArray(responses) && responses.length > 0) {
      await client.rpc('save_responses', {
        p_attempt_id: attemptId,
        p_responses: responses,
        p_guest_token: guestToken,
      });
    }

    const { data: finalized, error: finErr } = await client.rpc('finalize_attempt', {
      p_attempt_id: attemptId,
      p_auto_submitted: Boolean(autoSubmitted),
      p_guest_token: guestToken,
    });
    if (finErr) {
      const code = finErr.message.includes('FORBIDDEN') ? 403 : 400;
      return new Response(JSON.stringify({ error: finErr.message }), { status: code, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: review } = await client.rpc('get_review', {
      p_attempt_id: attemptId,
      p_guest_token: guestToken,
    });

    return new Response(JSON.stringify({ ...finalized, reviewItems: review?.items || [] }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
