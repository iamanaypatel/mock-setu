/**
 * Catalog API reading strictly published public views and authorized metadata from Supabase.
 */
import { getSupabaseClient } from '../../lib/supabase.js';

function unwrapResponse(res) {
  if (res.error) {
    const err = new Error(res.error.message || 'Backend query error');
    err.code = res.error.code || '';
    err.details = res.error.details || '';
    err.hint = res.error.hint || '';
    err.status = res.status || res.error.status || 0;
    throw err;
  }
  return res.data;
}

export async function fetchPublicDiscovery() {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const [catsRes, examsRes, testsRes, seriesRes] = await Promise.all([
    client.from('categories').select('*').eq('is_public', true).order('sort_order', { ascending: true }),
    client.from('exams').select('*, exam_versions(*)').eq('is_public', true).order('title_en'),
    client.from('public_published_tests_summary').select('*').order('published_at', { ascending: false }),
    client.from('test_series').select('*').eq('status', 'published').order('created_at', { ascending: false }),
  ]);

  const categories = unwrapResponse(catsRes) || [];
  const exams = unwrapResponse(examsRes) || [];
  const publishedTests = unwrapResponse(testsRes) || [];
  const testSeries = unwrapResponse(seriesRes) || [];

  return { categories, exams, publishedTests, testSeries };
}

export async function fetchPublishedTestDetail(slug) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const summary = unwrapResponse(
    await client
      .from('public_published_tests_summary')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
  );
  if (!summary) return null;

  const sections = unwrapResponse(
    await client
      .from('test_sections')
      .select('*')
      .eq('test_version_id', summary.test_version_id)
      .order('sort_order', { ascending: true })
  );

  return { ...summary, sections: sections || [] };
}

export async function fetchPublishedResources(kind = null) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');
  let query = client.from('resources').select('*').eq('review_status', 'published').order('created_at', { ascending: false });
  if (kind) query = query.eq('kind', kind);
  return unwrapResponse(await query) || [];
}

export async function fetchSubjects() {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');
  return unwrapResponse(await client.from('subjects').select('*').order('name_en')) || [];
}
