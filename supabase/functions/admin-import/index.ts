// Mock Setu 3.0 Edge Function: admin-import
// Staff-only batch importer calling upsert_question_cms RPC per validated row (never bypasses RLS/roles).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXECUTABLE_RE = /<\s*script\b|<\s*iframe\b|on[a-z]+\s*=|javascript\s*:/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const client = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { questions = [] } = await req.json();
    if (!Array.isArray(questions) || questions.length === 0 || questions.length > 500) {
      return new Response(JSON.stringify({ error: 'questions array (1..500) required' }), { status: 400, headers: corsHeaders });
    }

    const results = [];
    for (const q of questions) {
      const textBlob = `${q.question_en || ''} ${q.question_hi || ''} ${(q.options_en || []).join(' ')} ${(q.options_hi || []).join(' ')}`;
      if (EXECUTABLE_RE.test(textBlob)) {
        return new Response(JSON.stringify({ error: `Executable markup rejected on ${q.id || 'item'}` }), { status: 400, headers: corsHeaders });
      }
      const { data, error } = await client.rpc('upsert_question_cms', { p_payload: q });
      if (error) {
        const code = error.message.includes('FORBIDDEN') ? 403 : 400;
        return new Response(JSON.stringify({ error: error.message, failedId: q.id }), { status: code, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      results.push(data);
    }

    return new Response(JSON.stringify({ ok: true, count: results.length, results }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
