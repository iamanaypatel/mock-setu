/**
 * Catalog API reading strictly published public views and authorized metadata from Supabase.
 */
import { getSupabaseClient } from '../../lib/supabase.js';
import { SUBJECT_TARGETS } from '../../lib/examPatterns.js';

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

let cachedDiscovery = null;
let cachedDiscoveryAt = 0;
let inflightDiscovery = null;

export async function fetchPublicDiscovery({ forceRefresh = false } = {}) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  if (!forceRefresh && cachedDiscovery && (Date.now() - cachedDiscoveryAt < 30000)) {
    return cachedDiscovery;
  }
  if (!forceRefresh && inflightDiscovery) {
    return inflightDiscovery;
  }

  inflightDiscovery = (async () => {
    try {
      const [catsRes, examsRes, testsRes, seriesRes, annRes, setRes] = await Promise.all([
        client.from('categories').select('*').eq('is_public', true).order('sort_order', { ascending: true }),
        client.from('exams').select('*, exam_versions(*)').eq('is_public', true).order('title_en'),
        client.from('public_published_tests_summary').select('*').order('published_at', { ascending: false }),
        client.from('test_series').select('*').eq('status', 'published').order('created_at', { ascending: false }),
        client.from('announcements').select('*').eq('is_published', true).order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(5).then((r) => r, () => ({ data: [], error: null })),
        client.from('site_settings').select('*').eq('id', 'default').maybeSingle().then((r) => r, () => ({ data: null, error: null })),
      ]);

      const categories = (unwrapResponse(catsRes) || []).filter((c) => !c.is_archived);
      const exams = (unwrapResponse(examsRes) || []).filter((e) => !e.is_archived);
      const publishedTests = unwrapResponse(testsRes) || [];
      const testSeries = unwrapResponse(seriesRes) || [];
      const announcements = !annRes?.error && Array.isArray(annRes?.data) ? annRes.data : [];
      const siteSettings = !setRes?.error ? setRes?.data || null : null;

      cachedDiscovery = { categories, exams, publishedTests, testSeries, announcements, siteSettings };
      cachedDiscoveryAt = Date.now();
      return cachedDiscovery;
    } finally {
      inflightDiscovery = null;
    }
  })();

  return inflightDiscovery;
}

export async function fetchPublicSiteSettingsSafe() {
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.from('site_settings').select('*').eq('id', 'default').maybeSingle();
    if (error) return null;
    return data || null;
  } catch {
    return null;
  }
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

export async function fetchTopicsSafe() {
  try {
    const client = getSupabaseClient();
    if (!client) return [];
    const { data, error } = await client.from('topics').select('*').eq('is_archived', false).order('name_en');
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}

export async function countCustomPracticePool({ pools = [], difficulty = 'all', topic = '', examId = '', sourceFilter = 'all' } = {}) {
  try {
    const client = getSupabaseClient();
    if (!client) return { available_count: 0, unavailable: true };
    const { data, error } = await client.rpc('count_custom_practice_pool', {
      p_pools: pools.length ? pools : null,
      p_difficulty: difficulty,
      p_topic: topic,
      p_exam_id: examId,
      p_source_filter: sourceFilter,
    });
    if (error) return { available_count: null, error: error.message };
    return data || { available_count: 0 };
  } catch (err) {
    return { available_count: null, error: err.message };
  }
}

let cachedPoolCounts = null;
let cachedPoolCountsAt = 0;

export async function fetchSubjectPoolCountsSafe(poolIds = SUBJECT_TARGETS.map((s) => s.id)) {
  const uniquePools = Array.from(new Set((poolIds || []).filter(Boolean)));
  if (!uniquePools.length) return {};

  const allMissingFromCache = !cachedPoolCounts || (Date.now() - cachedPoolCountsAt > 60000);
  if (!allMissingFromCache && uniquePools.every((p) => p in cachedPoolCounts)) {
    return Object.fromEntries(uniquePools.map((p) => [p, cachedPoolCounts[p]]));
  }

  const withTimeout = Promise.race([
    Promise.all(
      uniquePools.map(async (pool) => {
        const res = await countCustomPracticePool({ pools: [pool] });
        return [pool, Number(res?.available_count || 0)];
      })
    ).then((entries) => {
      const map = Object.fromEntries(entries);
      cachedPoolCounts = { ...(cachedPoolCounts || {}), ...map };
      cachedPoolCountsAt = Date.now();
      return map;
    }),
    new Promise((resolve) => setTimeout(() => resolve(cachedPoolCounts || {}), 3500)),
  ]);
  return withTimeout;
}

export async function fetchStudentExamActivitySafe(userId) {
  if (!userId) return [];
  try {
    const client = getSupabaseClient();
    if (!client) return [];
    const { data, error } = await client
      .from('attempts')
      .select('id, title_snapshot, mode, status, started_at, submitted_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) return [];
    return data || [];
  } catch {
    return [];
  }
}
