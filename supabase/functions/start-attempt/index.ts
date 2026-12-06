// Mock Setu 3.0 Edge Function: start-attempt
// Thin authorized proxy over hardened start_attempt PostgreSQL RPC (never exposes answer keys).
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

    const body = await req.json();
    const { data, error } = await client.rpc('start_attempt', {
      p_test_slug: body?.testSlug || null,
      p_mode: body?.mode || 'full_mock',
      p_custom_config: body?.customConfig || null,
      p_guest_token: body?.guestToken || null,
    });

    if (error) {
      const code = error.message.includes('FORBIDDEN') ? 403 : error.message.includes('QUOTA') || error.message.includes('RATE_LIMIT') ? 429 : 400;
      return new Response(JSON.stringify({ error: error.message }), { status: code, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify(data), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
