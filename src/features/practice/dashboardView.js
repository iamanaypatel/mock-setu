/**
 * Student Dashboard, My Tests, Bookmarks, Mistake Notebook & Profile (Export/Delete/V1 Migration Export).
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { formatRationalDisplay } from '../../lib/fraction.js';
import { navigate } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { t } from '../../i18n/strings.js';
import { signOutUser } from '../auth/authService.js';
import { openModal, showToast } from '../../components/shell.js';

export async function renderDashboardView(ctx, tab = 'dashboard') {
  const { lang, user, profile } = ctx.state;
  const client = getSupabaseClient();

  if (!user) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: 'Sign In Required for Personal Dashboard' }),
      el('p', { className: 'muted', text: 'Your attempt history, bookmarks, weekly goals, and mistake notebook sync across devices when signed in.' }),
      el('div', { className: 'flex-row' }, [
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Sign In', onClick: () => navigate('/login') }),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Browse Public Tests', onClick: () => navigate('/test-series') }),
      ]),
    ]);
  }

  const [{ data: attempts }, { data: bookmarks }] = await Promise.all([
    client
      .from('attempts')
      .select('*, attempt_results(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    client
      .from('bookmarks')
      .select('question_id, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

  const list = attempts || [];
  const submitted = list.filter((a) => a.status === 'submitted');
  const unfinished = list.filter((a) => a.status === 'in_progress');

  // Rule-based weak-topic recommendation (only when >= 10 total attempts or wrong counts)
  const topicErrors = new Map();
  for (const att of submitted) {
    const ar = Array.isArray(att.attempt_results) ? att.attempt_results[0] : att.attempt_results;
    for (const tp of ar?.topic_breakdown || []) {
      const prev = topicErrors.get(tp.topic) || { wrong: 0, attempted: 0 };
      prev.wrong += Number(tp.wrong || 0);
      prev.attempted += Number(tp.correct || 0) + Number(tp.wrong || 0);
      topicErrors.set(tp.topic, prev);
    }
  }
  const recommendations = Array.from(topicErrors.entries())
    .filter(([, v]) => v.attempted >= 3 && v.wrong / v.attempted > 0.35)
    .map(([topic, v]) => ({ topic, accuracy: Math.round(((v.attempted - v.wrong) / v.attempted) * 100), wrong: v.wrong }))
    .slice(0, 5);

  if (tab === 'profile') {
    let dispName = profile?.display_name || 'Learner';
    let dailyGoal = profile?.daily_goal_questions || 25;
    let weeklyGoal = profile?.weekly_goal_tests || 4;
    const legacyV1Raw = (() => {
      try {
        return localStorage.getItem('mock_setu_question_bank_v1');
      } catch {
        return null;
      }
    })();

    return el('div', { className: 'stack-lg' }, [
      el('section', { className: 'card stack-md' }, [
        el('div', { className: 'space-between' }, [
          el('h1', { text: 'Profile & Data Controls' }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Sign Out',
            onClick: async () => {
              await signOutUser();
              await ctx.refreshAuth();
              navigate('/');
            },
          }),
        ]),
        el('p', { className: 'small muted', text: `Signed in as ${user.email || user.id} (Role: ${ctx.state.staffRole})` }),
        el('div', { className: 'form-grid' }, [
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Display Name' }),
            el('input', { type: 'text', value: dispName, onInput: (e) => { dispName = e.target.value; } }),
          ]),
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Daily Question Goal' }),
            el('input', { type: 'number', min: 5, max: 500, value: dailyGoal, onInput: (e) => { dailyGoal = Number(e.target.value) || 25; } }),
          ]),
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Weekly Mock Goal' }),
            el('input', { type: 'number', min: 1, max: 50, value: weeklyGoal, onInput: (e) => { weeklyGoal = Number(e.target.value) || 4; } }),
          ]),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Save Profile Preferences',
          onClick: async () => {
            await client.from('profiles').upsert({
              id: user.id,
              display_name: dispName.trim() || 'Learner',
              daily_goal_questions: dailyGoal,
              weekly_goal_tests: weeklyGoal,
              preferred_lang: lang,
            });
            await ctx.refreshAuth();
            showToast('Profile saved');
          },
        }),
      ]),
      legacyV1Raw
        ? el('section', { className: 'card stack-sm' }, [
            el('h2', { text: 'Legacy Browser Data Backup (V1)' }),
            el('p', { className: 'small muted', text: 'Legacy localStorage data (mock_setu_question_bank_v1) detected on this device. Export it safely as JSON; local V1 banks are not automatically merged into ranked production cohorts.' }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              text: 'Export Legacy V1 JSON Backup',
              onClick: () => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([legacyV1Raw], { type: 'application/json' }));
                a.download = 'mock_setu_v1_legacy_export.json';
                a.click();
              },
            }),
          ])
        : null,
      el('section', { className: 'card stack-sm' }, [
        el('h2', { text: 'Account Data Export & Deletion' }),
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Export My Data (JSON)',
            onClick: async () => {
              const { data, error } = await client.rpc('export_my_data');
              if (error) return showToast(error.message);
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
              a.download = 'mock-setu-my-data.json';
              a.click();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-danger-outline btn-sm',
            text: 'Delete My Personal Attempts & Bookmarks',
            onClick: () => {
              openModal({
                title: 'Delete All Personal Attempts & Bookmarks?',
                bodyNodes: [el('p', { text: 'This permanently removes your attempts, scores, and bookmarks from Mock Setu.' })],
                actions: [
                  { label: 'Cancel' },
                  {
                    label: 'Delete My Data',
                    variant: 'btn-danger',
                    onClick: async () => {
                      const { error } = await client.rpc('delete_my_account_data');
                      if (error) showToast(error.message);
                      else {
                        showToast('Personal records deleted');
                        navigate('/dashboard');
                      }
                    },
                  },
                ],
              });
            },
          }),
        ]),
      ]),
    ]);
  }

  if (tab === 'bookmarks') {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: `Bookmarks (${(bookmarks || []).length})` }),
      (bookmarks || []).length === 0
        ? el('p', { className: 'muted', text: 'No bookmarked questions yet. Bookmark questions in your post-test review.' })
        : el('ul', { className: 'stack-sm' }, (bookmarks || []).map((b) =>
            el('li', { className: 'space-between card-pale' }, [
              el('span', { text: `Question ID: ${b.question_id}` }),
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Remove',
                onClick: async () => {
                  await client.from('bookmarks').delete().eq('user_id', user.id).eq('question_id', b.question_id);
                  navigate('/bookmarks');
                },
              }),
            ])
          )),
    ]);
  }

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h1', { text: tab === 'mistakes' ? 'Mistake Notebook' : tab === 'my-tests' ? 'My Tests' : 'Student Dashboard' }),
          el('p', { className: 'small muted', text: `Welcome, ${profile?.display_name || user.email}.` }),
        ]),
        el('div', { className: 'flex-row' }, [
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Bookmarks', onClick: () => navigate('/bookmarks') }),
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Profile & Data', onClick: () => navigate('/profile') }),
        ]),
      ]),
      el('div', { className: 'grid-4' }, [
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Completed Tests' }), el('strong', { style: { fontSize: '1.4rem' }, text: String(submitted.length) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'In Progress' }), el('strong', { style: { fontSize: '1.4rem' }, text: String(unfinished.length) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Bookmarks' }), el('strong', { style: { fontSize: '1.4rem' }, text: String((bookmarks || []).length) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Weekly Goal' }), el('strong', { style: { fontSize: '1.4rem' }, text: `${profile?.weekly_goal_tests || 4} mocks` })]),
      ]),
    ]),

    recommendations.length > 0
      ? el('section', { className: 'card stack-sm' }, [
          el('h2', { text: 'Rule-Based Practice Recommendations' }),
          el('p', { className: 'small muted', text: 'Topics with >= 3 attempted items and < 65% accuracy from your submitted attempts:' }),
          el('div', { className: 'flex-row' }, recommendations.map((r) =>
            el('span', { className: 'badge badge-warn', text: `${r.topic}: ${r.accuracy}% accuracy (${r.wrong} mistakes)` })
          )),
        ])
      : null,

    unfinished.length > 0
      ? el('section', { className: 'card stack-sm' }, [
          el('h2', { text: 'Unfinished Attempts' }),
          ...unfinished.map((u) =>
            el('div', { className: 'space-between card-pale' }, [
              el('div', {}, [
                el('strong', { text: u.title_snapshot }),
                el('div', { className: 'small muted', text: `Started: ${formatDateTime(u.started_at, lang)}` }),
              ]),
              el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Resume', onClick: () => navigate(`/attempt/${u.id}`) }),
            ])
          ),
        ])
      : null,

    el('section', { className: 'card stack-md' }, [
      el('h2', { text: 'Attempt History' }),
      submitted.length === 0
        ? el('p', { className: 'muted', text: t('emptyAttempts', lang) })
        : el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [el('th', { text: 'Test' }), el('th', { text: 'Submitted' }), el('th', { text: 'Score' }), el('th', { text: 'Accuracy' }), el('th', { text: 'Report' })])),
              el('tbody', {}, submitted.map((att) => {
                const ar = Array.isArray(att.attempt_results) ? att.attempt_results[0] : att.attempt_results;
                return el('tr', {}, [
                  el('td', { text: att.title_snapshot }),
                  el('td', { text: formatDateTime(att.submitted_at, lang) }),
                  el('td', { text: ar ? `${formatRationalDisplay(ar.score_num, ar.score_den)} / ${formatRationalDisplay(ar.max_score_num, ar.max_score_den)}` : '—' }),
                  el('td', { text: ar?.accuracy_pct != null ? `${ar.accuracy_pct}%` : 'N/A' }),
                  el('td', {}, el('button', { type: 'button', className: 'btn btn-sm', text: 'Analysis & Review', onClick: () => navigate(`/results/${att.id}`) })),
                ]);
              })),
            ]),
          ]),
    ]),
  ]);
}
