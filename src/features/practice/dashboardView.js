/**
 * Student Dashboard, My Tests, Bookmarks, Mistake Notebook & Profile
 * (Preferred Exam Selection, Language, Password Change, Data Export & Deletion).
 */
import { getPublicConfig } from '../../lib/config.js';
import { el, formatDateTime, renderMathSafeText } from '../../lib/dom.js';
import { formatRationalDisplay } from '../../lib/fraction.js';
import { navigate } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { pickOptions, pickText, t } from '../../i18n/strings.js';
import { linkGoogleIdentity, signOutUser, updateUserPassword } from '../auth/authService.js';
import { openModal, showToast } from '../../components/shell.js';
import { renderStudentAnalyticsPanels } from './dashboardAnalyticsSection.js';

export async function renderDashboardView(ctx, tab = 'dashboard') {
  const { lang, user, profile } = ctx.state;
  const client = getSupabaseClient();

  if (!user || ctx.state.passwordRecovery) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: ctx.state.passwordRecovery ? 'Complete Password Reset First' : 'Sign In Required for Personal Dashboard' }),
      el('p', {
        className: 'muted',
        text: ctx.state.passwordRecovery
          ? 'Finish setting your new password and sign in again to access your dashboard.'
          : 'Your attempt history, bookmarks, weekly goals, and mistake notebook sync across devices when signed in.',
      }),
      el('div', { className: 'flex-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: ctx.state.passwordRecovery ? 'Continue Password Reset' : 'Sign In',
          onClick: () => navigate(ctx.state.passwordRecovery ? '/login?recovery=1' : '/login'),
        }),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Browse Public Tests', onClick: () => navigate('/test-series') }),
      ]),
    ]);
  }

  if (tab === 'mistakes') {
    const { data: mistakes, error } = await client.rpc('get_my_mistakes', { p_topic: null, p_limit: 80 });
    const rows = mistakes || [];
    const topics = Array.from(new Set(rows.map((m) => m.topic))).sort();
    let topicFilter = '';
    const listWrap = el('div', { className: 'stack-md' });

    function renderMistakeList() {
      const filtered = rows.filter((m) => !topicFilter || m.topic === topicFilter);
      if (filtered.length === 0) {
        listWrap.replaceChildren(
          el('div', { className: 'card-pale muted', text: error ? error.message : 'No incorrect responses recorded from submitted attempts yet.' })
        );
        return;
      }
      listWrap.replaceChildren(
        ...filtered.map((m) => {
          const stem = pickText(m, 'question', lang, m.language_policy);
          const opts = pickOptions(m, lang, m.language_policy);
          const expl = pickText(m, 'explanation', lang, m.language_policy);
          const stemNode = el('p', { className: 'q-stem' });
          stemNode.appendChild(renderMathSafeText(stem));
          return el('article', { className: 'card stack-sm' }, [
            el('div', { className: 'space-between' }, [
              el('div', { className: 'flex-row' }, [
                el('span', { className: 'badge badge-blue', text: m.subject_pool }),
                el('span', { className: 'badge', text: m.topic }),
                el('span', { className: 'small muted', text: `${m.test_title} • ${formatDateTime(m.submitted_at, lang)}` }),
              ]),
              el('button', { type: 'button', className: 'btn btn-sm', text: 'Open Report', onClick: () => navigate(`/results/${m.attempt_id}`) }),
            ]),
            stemNode,
            el('div', { className: 'stack-sm' }, [
              el('div', { className: 'review-opt is-wrong' }, [
                el('strong', { text: 'Your Answer: ' }),
                renderMathSafeText(opts[m.chosen_index] ?? '—'),
              ]),
              el('div', { className: 'review-opt is-correct' }, [
                el('strong', { text: 'Correct Answer: ' }),
                renderMathSafeText(opts[m.correct_index] ?? '—'),
              ]),
            ]),
            expl
              ? el('div', { className: 'card-pale small' }, [el('strong', { text: 'Explanation: ' }), renderMathSafeText(expl)])
              : null,
          ]);
        })
      );
    }
    renderMistakeList();

    const weakPools = Array.from(new Set(rows.map((m) => m.subject_pool))).slice(0, 4);
    const getFilteredUniqueQids = () => Array.from(new Set(
      rows.filter((m) => !topicFilter || m.topic === topicFilter).map((m) => m.question_id)
    )).slice(0, 50);

    return el('div', { className: 'stack-lg' }, [
      el('section', { className: 'card stack-md' }, [
        el('div', { className: 'space-between' }, [
          el('div', {}, [
            el('h1', { text: `Mistake Notebook (${rows.length})` }),
            el('p', { className: 'small muted', text: 'Incorrect responses from your submitted attempts with bilingual solutions and exact targeted reattempt.' }),
          ]),
          el('div', { className: 'flex-row' }, [
            rows.length > 0
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-sm',
                  text: 'Reattempt Exact Mistakes',
                  onClick: async () => {
                    const qids = getFilteredUniqueQids();
                    if (qids.length === 0) return;
                    const { data, error: stErr } = await client.rpc('start_attempt', {
                      p_test_slug: null,
                      p_mode: 'mistake_revision',
                      p_custom_config: {
                        title: topicFilter ? `Mistake Reattempt: ${topicFilter}` : 'Exact Mistake Reattempt',
                        questionIds: qids,
                        count: qids.length,
                        durationMin: 0,
                        positiveNum: 1,
                        negativeNum: 0,
                        negativeDen: 1,
                      },
                      p_guest_token: null,
                    });
                    if (stErr) showToast(stErr.message);
                    else navigate(`/attempt/${data.attempt.id}`);
                  },
                })
              : null,
            weakPools.length > 0
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Practice Similar Pool Questions',
                  onClick: async () => {
                    const { data, error: stErr } = await client.rpc('start_attempt', {
                      p_test_slug: null,
                      p_mode: 'topic',
                      p_custom_config: {
                        title: `Weak Topics Revision (${weakPools.join(', ')})`,
                        subjectPools: weakPools,
                        count: Math.min(20, Math.max(5, rows.length)),
                        durationMin: 15,
                        positiveNum: 1,
                        negativeNum: 0,
                        negativeDen: 1,
                      },
                      p_guest_token: null,
                    });
                    if (stErr) showToast(stErr.message);
                    else navigate(`/attempt/${data.attempt.id}`);
                  },
                })
              : null,
            el('button', { type: 'button', className: 'btn btn-sm', text: 'Back to Dashboard', onClick: () => navigate('/dashboard') }),
          ]),
        ]),
        topics.length > 0
          ? el('select', {
              style: { maxWidth: '300px' },
              onChange: (e) => { topicFilter = e.target.value; renderMistakeList(); },
            }, [
              el('option', { value: '', text: 'All Topics' }),
              ...topics.map((tp) => el('option', { value: tp, text: tp })),
            ])
          : null,
      ]),
      listWrap,
    ]);
  }

  const [{ data: attempts }, { data: bookmarks }, { data: publicExams }, { data: analyticsData }] = await Promise.all([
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
    client
      .from('exams')
      .select('id, title_en, title_hi')
      .eq('is_public', true)
      .order('title_en'),
    client.rpc('get_student_dashboard_analytics').then((res) => (res.error ? { data: null } : res)),
  ]);
  const analytics = analyticsData || null;

  const list = attempts || [];
  const submitted = list.filter((a) => a.status === 'submitted');
  const unfinished = list.filter((a) => a.status === 'in_progress');

  if (tab === 'profile') {
    let dispName = profile?.display_name || 'Learner';
    let dailyGoal = profile?.daily_goal_questions || 25;
    let weeklyGoal = profile?.weekly_goal_tests || 4;
    let prefLang = profile?.preferred_lang || lang;
    const enrolledIds = new Set(profile?.enrolled_exam_ids || []);
    let newPassword = '';
    let confirmPwd = '';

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
            onClick: async (ev) => {
              const btn = ev.currentTarget;
              btn.disabled = true;
              try {
                await signOutUser();
                await ctx.refreshAuth(null);
                navigate('/');
              } catch (err) {
                btn.disabled = false;
                showToast(err?.message || 'Failed to sign out');
              }
            },
          }),
        ]),
        el('div', { className: 'flex-row' }, [
          (() => {
            const safeAv = sanitizeHttpUrl(profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || '');
            return safeAv
              ? el('img', {
                  src: safeAv,
                  alt: dispName,
                  width: 48,
                  height: 48,
                  referrerPolicy: 'no-referrer',
                  style: { borderRadius: '50%', objectFit: 'cover', width: '48px', height: '48px', border: '1px solid var(--border)' },
                })
              : null;
          })(),
          el('p', { className: 'small muted', text: `Signed in as ${user.email || user.id} (Role: ${ctx.state.staffRole})` }),
        ]),
        el('div', { className: 'form-grid' }, [
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Display Name' }),
            el('input', { type: 'text', value: dispName, onInput: (e) => { dispName = e.target.value; } }),
          ]),
          el('div', {}, [
            el('label', { className: 'field-label', text: 'Preferred Language' }),
            el('select', { onChange: (e) => { prefLang = e.target.value; } }, [
              el('option', { value: 'en', text: 'English', selected: prefLang === 'en' }),
              el('option', { value: 'hi', text: 'हिन्दी (Hindi)', selected: prefLang === 'hi' }),
            ]),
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
        (publicExams || []).length > 0
          ? el('div', { className: 'stack-sm' }, [
              el('label', { className: 'field-label', text: 'Target Examinations' }),
              el('div', { className: 'flex-row' }, (publicExams || []).map((ex) =>
                el('label', { className: 'checkbox-row small card-pale', style: { padding: '6px 10px' } }, [
                  el('input', {
                    type: 'checkbox',
                    checked: enrolledIds.has(ex.id),
                    onChange: (e) => {
                      if (e.target.checked) enrolledIds.add(ex.id);
                      else enrolledIds.delete(ex.id);
                    },
                  }),
                  el('span', { text: lang === 'hi' ? ex.title_hi : ex.title_en }),
                ])
              )),
            ])
          : null,
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Save Profile Preferences',
          onClick: async () => {
            const { error } = await client.from('profiles').upsert({
              id: user.id,
              display_name: dispName.trim() || 'Learner',
              daily_goal_questions: dailyGoal,
              weekly_goal_tests: weeklyGoal,
              preferred_lang: prefLang,
              enrolled_exam_ids: Array.from(enrolledIds),
            });
            if (error) showToast(error.message);
            else {
              await ctx.refreshAuth();
              if (prefLang !== ctx.state.lang) ctx.toggleLang();
              showToast('Profile saved');
            }
          },
        }),
      ]),

      el('section', { className: 'card stack-sm' }, [
        el('h2', { text: 'Security: Linked Accounts & Password' }),
        (() => {
          const cfg = getPublicConfig();
          const providers = (user.identities || []).map((idn) => idn.provider);
          const hasGoogle = providers.includes('google');
          return el('div', { className: 'space-between card-pale' }, [
            el('div', { className: 'flex-row' }, [
              el('span', { className: 'small muted', text: 'Sign-in Methods:' }),
              ...(providers.length ? providers : ['email']).map((p) => el('span', { className: 'badge badge-blue', text: p })),
            ]),
            cfg.enableGoogleOAuth && !hasGoogle
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Link Google Account',
                  onClick: async (ev) => {
                    const btn = ev.currentTarget;
                    btn.disabled = true;
                    btn.textContent = 'Redirecting to Google...';
                    try {
                      await linkGoogleIdentity();
                    } catch (err) {
                      btn.disabled = false;
                      btn.textContent = 'Link Google Account';
                      showToast(err.message);
                    }
                  },
                })
              : hasGoogle
                ? el('span', { className: 'badge badge-green', text: 'Google Linked ✓' })
                : null,
          ]);
        })(),
        el('div', { className: 'form-grid' }, [
          el('input', { type: 'password', minLength: 8, placeholder: 'New password (min 8 chars)', onInput: (e) => { newPassword = e.target.value; } }),
          el('input', { type: 'password', minLength: 8, placeholder: 'Confirm new password', onInput: (e) => { confirmPwd = e.target.value; } }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Update Password',
          onClick: async () => {
            if (newPassword.length < 8 || newPassword !== confirmPwd) {
              showToast('Passwords must match and be at least 8 characters.');
              return;
            }
            try {
              await updateUserPassword(newPassword);
              showToast('Password updated cleanly');
            } catch (err) {
              showToast(err.message);
            }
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
                bodyNodes: [el('p', { text: 'This permanently removes your attempts, scores, bookmarks, and profile details from Mock Setu and signs you out.' })],
                actions: [
                  { label: 'Cancel' },
                  {
                    label: 'Delete My Data',
                    variant: 'btn-danger',
                    onClick: async () => {
                      const { error } = await client.rpc('delete_my_account_data');
                      if (error) showToast(error.message);
                      else {
                        await signOutUser();
                        await ctx.refreshAuth(null);
                        showToast('Personal records deleted');
                        navigate('/');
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
    const richBookmarks = (analytics?.bookmarks && analytics.bookmarks.length >= (bookmarks || []).length)
      ? analytics.bookmarks
      : (bookmarks || []);
    return el('div', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h1', { text: `Bookmarks (${richBookmarks.length})` }),
          el('p', { className: 'small muted', text: 'Saved questions for fast pre-exam revision.' }),
        ]),
        el('div', { className: 'flex-row' }, [
          richBookmarks.length > 0
            ? el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: 'Practice Bookmarked Questions',
                onClick: async () => {
                  const qids = richBookmarks.map((b) => b.question_id).slice(0, 50);
                  const { data, error: stErr } = await client.rpc('start_attempt', {
                    p_test_slug: null,
                    p_mode: 'mistake_revision',
                    p_custom_config: {
                      title: 'Bookmarked Questions Revision',
                      questionIds: qids,
                      count: qids.length,
                      durationMin: 0,
                      positiveNum: 1,
                      negativeNum: 0,
                      negativeDen: 1,
                    },
                    p_guest_token: null,
                  });
                  if (stErr) showToast(stErr.message);
                  else navigate(`/attempt/${data.attempt.id}`);
                },
              })
            : null,
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Back to Dashboard', onClick: () => navigate('/dashboard') }),
        ]),
      ]),
      richBookmarks.length === 0
        ? el('p', { className: 'muted', text: 'No bookmarked questions yet. Bookmark questions in your post-test review.' })
        : el('div', { className: 'stack-sm' }, richBookmarks.map((b) => {
            const stemText = lang === 'hi' ? (b.question_hi || b.question_en || '') : (b.question_en || '');
            return el('article', { className: 'card-pale stack-sm' }, [
              el('div', { className: 'space-between' }, [
                el('div', { className: 'flex-row' }, [
                  el('strong', { text: b.question_id }),
                  b.subject_pool ? el('span', { className: 'badge badge-blue', text: b.subject_pool }) : null,
                  b.topic ? el('span', { className: 'badge', text: b.topic }) : null,
                  b.difficulty ? el('span', { className: 'badge', text: b.difficulty }) : null,
                ]),
                el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: 'Remove',
                  onClick: async () => {
                    await client.from('bookmarks').delete().eq('user_id', user.id).eq('question_id', b.question_id);
                    navigate('/bookmarks');
                  },
                }),
              ]),
              stemText ? renderMathSafeText(stemText) : null,
            ]);
          })),
    ]);
  }

  return el('div', { className: 'stack-lg' }, [
    el('section', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', { className: 'flex-row' }, [
          (() => {
            const safeAv = sanitizeHttpUrl(profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || '');
            return safeAv
              ? el('img', {
                  src: safeAv,
                  alt: profile?.display_name || 'Learner',
                  width: 44,
                  height: 44,
                  referrerPolicy: 'no-referrer',
                  style: { borderRadius: '50%', objectFit: 'cover', width: '44px', height: '44px', border: '1px solid var(--border)' },
                })
              : null;
          })(),
          el('div', {}, [
            el('h1', { text: tab === 'my-tests' ? 'My Tests' : 'Student Dashboard' }),
            el('p', { className: 'small muted', text: `Welcome, ${profile?.display_name || user.email}.` }),
          ]),
        ]),
        el('div', { className: 'flex-row' }, [
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Mistake Notebook', onClick: () => navigate('/mistakes') }),
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Bookmarks', onClick: () => navigate('/bookmarks') }),
          el('button', { type: 'button', className: 'btn btn-sm', text: 'Profile & Data', onClick: () => navigate('/profile') }),
        ]),
      ]),
    ]),

    ...renderStudentAnalyticsPanels({
      analytics,
      lang,
      fallbackStats: {
        submittedCount: submitted.length,
        inProgressCount: unfinished.length,
      },
    }),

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
