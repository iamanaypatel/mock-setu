/**
 * Student Dashboard Analytics Cards & Chart.js Subject Performance Visualization.
 * Renders real DB study streaks, goal progress, subject accuracy chart, and topic recommendations.
 */
import Chart from 'chart.js/auto';
import { el } from '../../lib/dom.js';
import { navigate } from '../../lib/router.js';

export function buildProgressBar(value, max, labelText) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return el('div', { className: 'stack-sm' }, [
    el('div', { className: 'space-between small' }, [
      el('span', { text: labelText }),
      el('strong', { text: `${value} / ${max} (${pct}%)` }),
    ]),
    el('div', {
      style: {
        width: '100%',
        height: '10px',
        background: '#E5E7EB',
        borderRadius: '999px',
        overflow: 'hidden',
      },
    }, [
      el('div', {
        style: {
          width: `${pct}%`,
          height: '100%',
          background: pct >= 100 ? 'var(--success)' : 'var(--accent)',
          transition: 'width 200ms ease',
        },
      }),
    ]),
  ]);
}

export function renderStudentAnalyticsPanels({ analytics, lang, fallbackStats }) {
  const streak = analytics?.streak || {
    current_streak_days: 0,
    longest_streak_days: 0,
    today_questions_answered: 0,
    daily_goal_questions: 25,
    weekly_mocks_completed: 0,
    weekly_goal_tests: 4,
  };
  const overall = analytics?.overall || {
    submitted_attempts: fallbackStats?.submittedCount || 0,
    in_progress_attempts: fallbackStats?.inProgressCount || 0,
    overall_accuracy_pct: fallbackStats?.avgAcc ?? null,
    best_accuracy_pct: null,
  };
  const subjects = analytics?.subject_stats || [];
  const weakTopics = analytics?.weak_topics || [];

  const chartBox = el('canvas', { height: 220, 'aria-label': 'Subject Accuracy Bar Chart' });

  if (subjects.length > 0) {
    setTimeout(() => {
      if (!chartBox.isConnected) return;
      new Chart(chartBox.getContext('2d'), {
        type: 'bar',
        data: {
          labels: subjects.map((s) => (lang === 'hi' ? s.name_hi : s.name_en) || s.section_id),
          datasets: [
            {
              label: 'Accuracy (%)',
              data: subjects.map((s) => (s.accuracy_pct != null ? Number(s.accuracy_pct) : 0)),
              backgroundColor: '#1D4ED8',
              borderRadius: 6,
            },
            {
              label: 'Correct',
              data: subjects.map((s) => s.correct || 0),
              backgroundColor: '#059669',
              borderRadius: 6,
            },
            {
              label: 'Wrong',
              data: subjects.map((s) => s.wrong || 0),
              backgroundColor: '#DC2626',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true },
          },
        },
      });
    }, 25);
  }

  return [
    // Top KPI row
    el('div', { className: 'grid-4' }, [
      el('div', { className: 'card-pale stack-sm' }, [
        el('div', { className: 'small muted', text: 'Study Streak' }),
        el('strong', { style: { fontSize: '1.35rem', color: 'var(--accent)' }, text: `${streak.current_streak_days} day${streak.current_streak_days === 1 ? '' : 's'}` }),
        el('span', { className: 'small muted', text: `Best streak: ${streak.longest_streak_days} day(s)` }),
      ]),
      el('div', { className: 'card-pale stack-sm' }, [
        el('div', { className: 'small muted', text: 'Overall Accuracy' }),
        el('strong', { style: { fontSize: '1.35rem' }, text: overall.overall_accuracy_pct != null ? `${overall.overall_accuracy_pct}%` : '—' }),
        el('span', { className: 'small muted', text: overall.best_accuracy_pct != null ? `Best attempt: ${overall.best_accuracy_pct}%` : 'Complete a test to track' }),
      ]),
      el('div', { className: 'card-pale stack-sm' }, [
        el('div', { className: 'small muted', text: 'Mocks Completed' }),
        el('strong', { style: { fontSize: '1.35rem' }, text: String(overall.submitted_attempts) }),
        el('span', { className: 'small muted', text: `${overall.in_progress_attempts} in progress` }),
      ]),
      el('div', { className: 'card-pale stack-sm' }, [
        el('div', { className: 'small muted', text: 'Saved Bookmarks' }),
        el('strong', { style: { fontSize: '1.35rem' }, text: String((analytics?.bookmarks || []).length) }),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Open Bookmarks', onClick: () => navigate('/bookmarks') }),
      ]),
    ]),

    // Daily & Weekly Goals
    el('div', { className: 'card grid-2' }, [
      buildProgressBar(streak.today_questions_answered, streak.daily_goal_questions, 'Today’s Question Target'),
      buildProgressBar(streak.weekly_mocks_completed, streak.weekly_goal_tests, '7-Day Mock Test Target'),
    ]),

    // Subject Mastery Chart + Subject Breakdown
    subjects.length > 0
      ? el('section', { className: 'card stack-md' }, [
          el('h2', { text: 'Subject-Wise Performance & Accuracy' }),
          el('div', { style: { height: '240px', position: 'relative' } }, chartBox),
          el('div', { className: 'table-wrap' }, [
            el('table', {}, [
              el('thead', {}, el('tr', {}, [
                el('th', { text: 'Subject / Section' }),
                el('th', { text: 'Attempted' }),
                el('th', { text: 'Correct' }),
                el('th', { text: 'Wrong' }),
                el('th', { text: 'Accuracy' }),
              ])),
              el('tbody', {}, subjects.map((s) =>
                el('tr', {}, [
                  el('td', { text: (lang === 'hi' ? s.name_hi : s.name_en) || s.section_id }),
                  el('td', { text: String((s.correct || 0) + (s.wrong || 0)) }),
                  el('td', { text: String(s.correct || 0) }),
                  el('td', { text: String(s.wrong || 0) }),
                  el('td', {}, el('span', {
                    className: `badge ${s.accuracy_pct != null && Number(s.accuracy_pct) >= 70 ? 'badge-green' : 'badge-warn'}`,
                    text: s.accuracy_pct != null ? `${s.accuracy_pct}%` : '—',
                  })),
                ])
              )),
            ]),
          ]),
        ])
      : el('div', { className: 'card-pale muted', text: 'Complete your first mock or custom practice set to unlock subject-wise accuracy charts.' }),

    // Personalized Revision Recommendations (Real Weak Topics)
    weakTopics.length > 0
      ? el('section', { className: 'card stack-md' }, [
          el('div', { className: 'space-between' }, [
            el('div', {}, [
              el('h2', { text: 'Weak Topics & Personalized Revision' }),
              el('p', { className: 'small muted', text: 'Ranked by lowest historical accuracy across your submitted tests.' }),
            ]),
            el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Open Mistake Notebook', onClick: () => navigate('/mistakes') }),
          ]),
          el('div', { className: 'grid-2' }, weakTopics.slice(0, 6).map((w) =>
            el('div', { className: 'card-pale space-between' }, [
              el('div', {}, [
                el('strong', { text: `${w.topic.replace(/_/g, ' ')} (${w.subject_pool})` }),
                el('div', { className: 'small muted', text: `${w.wrong} wrong / ${w.attempted} attempted • ${w.accuracy_pct ?? 0}% acc` }),
              ]),
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                text: 'Practice Topic →',
                onClick: () => navigate('/custom-test', { pools: w.subject_pool, topic: w.topic, count: '15' }),
              }),
            ])
          )),
        ])
      : null,
  ];
}
