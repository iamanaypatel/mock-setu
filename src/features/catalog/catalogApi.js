/**
 * Catalog API reading strictly published public views and authorized metadata from Supabase.
 */
import { getSupabaseClient } from '../../lib/supabase.js';

export async function fetchPublicDiscovery() {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const [catsRes, examsRes, testsRes, seriesRes] = await Promise.all([
    client.from('categories').select('*').eq('is_public', true).order('sort_order', { ascending: true }),
    client.from('exams').select('*, exam_versions(*)').eq('is_public', true).order('title_en'),
    client.from('public_published_tests_summary').select('*').order('published_at', { ascending: false }),
    client.from('test_series').select('*').eq('status', 'published').order('created_at', { ascending: false }),
  ]);

  if (catsRes.error) throw catsRes.error;
  if (examsRes.error) throw examsRes.error;
  if (testsRes.error) throw testsRes.error;

  return {
    categories: catsRes.data || [],
    exams: examsRes.data || [],
    publishedTests: testsRes.data || [],
    testSeries: seriesRes.data || [],
  };
}

export async function fetchPublishedTestDetail(slug) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const { data: summary, error } = await client
    .from('public_published_tests_summary')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw error;
  if (!summary) return null;

  const { data: sections, error: secErr } = await client
    .from('test_sections')
    .select('*')
    .eq('test_version_id', summary.test_version_id)
    .order('sort_order', { ascending: true });

  if (secErr) throw secErr;
  return { ...summary, sections: sections || [] };
}

export async function fetchPublishedResources(kind = null) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');
  let query = client.from('resources').select('*').eq('review_status', 'published').order('created_at', { ascending: false });
  if (kind) query = query.eq('kind', kind);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchSubjects() {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');
  const { data, error } = await client.from('subjects').select('*').order('name_en');
  if (error) throw error;
  return data || [];
}
