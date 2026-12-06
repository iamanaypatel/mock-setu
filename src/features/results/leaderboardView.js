/**
 * Transparent Cohort Leaderboard View:
 * Excludes guests, retakes, custom variants, and suppresses small cohorts (< 10).
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { navigate } from '../../lib/router.js';

export async function renderLeaderboardView(ctx, routeInfo) {
  const testVersionId = routeInfo.param;
  const client = getSupabaseClient();

  if (!testVersionId) {
    const { data: tests } = await client
      .from('public_published_tests_summary')
      .select('test_version_id, title_en, slug')
      .eq('is_ranked_eligible', true);
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Leaderboards' }),
      el('p', { className: 'muted', text: 'Rankings apply only to fixed published tests with at least 10 eligible signed-in first attempts.' }),
      ...(tests || []).length === 0
        ? [el('p', { className: 'muted', text: 'No ranked published tests available yet.' })]
        : (tests || []).map((tItem) =>
            el('div', { className: 'space-between card-pale' }, [
              el('strong', { text: tItem.title_en }),
              el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'View Cohort', onClick: () => navigate(`/leaderboard/${tItem.test_version_id}`) }),
            ])
          ),
    ]);
  }

  const { data: rk, error } = await client.rpc('get_rank', { p_test_version_id: testVersionId });
  if (error || !rk) {
    return el('div', { className: 'card notice-banner danger', text: error?.message || 'Unable to load leaderboard.' });
  }

  return el('div', { className: 'card stack-md' }, [
    el('h1', { text: 'Test Cohort Leaderboard (Not Official AIR)' }),
    el('p', { className: 'small muted', text: `Tie policy: ${rk.tie_policy} | Cohort: ${rk.eligible_cohort_size} | Computed: ${formatDateTime(rk.computed_at, ctx.state.lang)}` }),
    rk.suppressed
      ? el('div', { className: 'notice-banner', text: rk.reason })
      : el('div', { className: 'table-wrap' }, [
          el('table', {}, [
            el('thead', {}, el('tr', {}, [el('th', { text: 'Rank' }), el('th', { text: 'Learner' }), el('th', { text: 'Score' }), el('th', { text: 'Accuracy' })])),
            el('tbody', {}, (rk.top_entries || []).map((row) =>
              el('tr', {}, [
                el('td', { text: `#${row.rank}` }),
                el('td', { text: row.display_name }),
                el('td', { text: String(row.score) }),
                el('td', { text: row.accuracy_pct != null ? `${row.accuracy_pct}%` : 'N/A' }),
              ])
            )),
          ]),
        ]),
  ]);
}
