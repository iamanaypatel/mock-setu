// Mock Setu 3.0 Edge Function: sitemap
// Generates dynamic sitemap.xml strictly from public exams & published test slugs.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const publicKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || '';
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || Deno.env.get('VITE_SITE_URL') || 'https://mock-setu-jet.vercel.app').replace(/\/+$/, '');
  const client = createClient(supabaseUrl, publicKey);

  const staticPaths = ['/', '/exams', '/test-series', '/daily', '/pyqs', '/study', '/current-affairs', '/about', '/contact', '/privacy', '/terms'];
  const [{ data: exams }, { data: tests }] = await Promise.all([
    client.from('exams').select('slug').eq('is_public', true),
    client.from('tests').select('slug').eq('status', 'published').eq('is_public', true),
  ]);

  const urls = [
    ...staticPaths,
    ...(exams || []).map((e) => `/exams/${e.slug}`),
    ...(tests || []).map((t) => `/test/${t.slug}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((p) => `  <url><loc>${siteUrl}${p}</loc></url>`)
    .join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
});
