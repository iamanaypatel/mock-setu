// Mock Setu 3.0 Edge Function: admin-import
// Authenticated staff-only batch importer calling upsert_question_cms RPC per validated row.
// Never bypasses RLS, never exposes service_role key or private answer keys.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const EXECUTABLE_RE = /<\s*script\b|<\s*iframe\b|on[a-z]+\s*=|javascript\s*:/i;
const ALLOWED_POOLS = new Set(['quant', 'reasoning', 'ga', 'english', 'science', 'home_science']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || '';
    const authHeader = req.headers.get('Authorization') || '';
    if (!supabaseUrl || !publicKey) {
      return new Response(JSON.stringify({ error: 'Edge function Supabase configuration missing' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Bearer session required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const client = createClient(supabaseUrl, publicKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await client.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid user session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: staffRole, error: roleErr } = await client.rpc('get_user_role', { p_uid: userData.user.id });
    if (roleErr || !['owner', 'admin', 'editor'].includes(String(staffRole || ''))) {
      return new Response(JSON.stringify({ error: 'Forbidden: Editor, Admin, or Owner role required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { questions = [] } = await req.json();
    if (!Array.isArray(questions) || questions.length === 0 || questions.length > 500) {
      return new Response(JSON.stringify({ error: 'questions array (1..500) required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results = [];
    for (const raw of questions) {
      const q = { ...raw, reviewStatus: 'pending_review' };
      const textBlob = `${q.question_en || ''} ${q.question_hi || ''} ${(q.options_en || []).join(' ')} ${(q.options_hi || []).join(' ')}`;
      if (EXECUTABLE_RE.test(textBlob)) {
        return new Response(JSON.stringify({ error: `Executable markup rejected on ${q.id || 'item'}` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!q.id || !ALLOWED_POOLS.has(q.subjectPool) || !Array.isArray(q.options_en) || q.options_en.length !== 4 || q.correctIndex < 0 || q.correctIndex > 3) {
        return new Response(JSON.stringify({ error: `Invalid question schema on ${q.id || 'item'}` }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data, error } = await client.rpc('upsert_question_cms', { p_payload: q });
      if (error) {
        const code = error.message.includes('FORBIDDEN') ? 403 : 400;
        return new Response(JSON.stringify({ error: error.message, failedId: q.id }), {
          status: code,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      results.push(data);
    }

    return new Response(JSON.stringify({ ok: true, count: results.length, results }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
