// Stage B Supabase Edge Function: admin-import
// Requires authenticated admin/editor role in public.roles,
// validates canonical V2 records, writes idempotently, and records audit_logs.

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
    if (!jwt) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const { data: userData } = await admin.auth.getUser(jwt);
    const userId = userData?.user?.id;
    if (!userId) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const { data: roleRow } = await admin.from('roles').select('role').eq('user_id', userId).single();
    if (!roleRow || !['admin', 'editor'].includes(roleRow.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden: admin or editor role required' }), { status: 403, headers: corsHeaders });
    }

    const { bundle } = await req.json();
    if (!bundle || !Array.isArray(bundle.questions) || bundle.questions.length === 0) {
      return new Response(JSON.stringify({ error: 'Invalid V2 bundle payload' }), { status: 400, headers: corsHeaders });
    }

    let inserted = 0;
    for (const q of bundle.questions) {
      if (
        !q.id ||
        !q.subjectPool ||
        !q.question_en?.trim() ||
        !q.question_hi?.trim() ||
        !Array.isArray(q.options_en) ||
        q.options_en.length !== 4 ||
        !Array.isArray(q.options_hi) ||
        q.options_hi.length !== 4 ||
        !Number.isInteger(q.correctIndex) ||
        q.correctIndex < 0 ||
        q.correctIndex > 3
      ) {
        return new Response(JSON.stringify({ error: `Validation failed on question ${q?.id || 'unknown'}` }), { status: 400, headers: corsHeaders });
      }

      const { data: existing } = await admin.from('questions').select('id').eq('id', q.id).maybeSingle();
      if (existing) continue;

      await admin.from('questions').insert({
        id: q.id,
        subject_pool: q.subjectPool,
        topic: q.topic || 'general',
        difficulty: q.difficulty || 'medium',
        origin: q.origin || 'original_practice',
        review_status: q.reviewStatus || 'pending_review',
        tags: q.tags || [],
        current_version: 1,
        created_by: userId
      });

      await admin.from('question_versions').insert({
        question_id: q.id,
        version: 1,
        question_en: q.question_en.trim(),
        question_hi: q.question_hi.trim(),
        options_en: q.options_en.map((o: string) => o.trim()),
        options_hi: q.options_hi.map((o: string) => o.trim()),
        correct_index: q.correctIndex,
        explanation_en: q.explanation_en || null,
        explanation_hi: q.explanation_hi || null,
        edited_by: userId
      });

      inserted += 1;
    }

    await admin.from('audit_logs').insert({
      actor_id: userId,
      action: 'admin_import_batch',
      entity_type: 'questions',
      entity_id: `batch_${Date.now()}`,
      metadata: { inserted }
    });

    return new Response(JSON.stringify({ ok: true, inserted }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
  }
});
