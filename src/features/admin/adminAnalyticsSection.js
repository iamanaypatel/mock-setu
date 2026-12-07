/**
 * Enterprise Reporting & Analytics Section:
 * Real PostgreSQL aggregates: test popularity, completion rate, subject accuracy, difficulty breakdown,
 * most skipped & most reported questions + Chart.js visualization & safe CSV export.
 */
import Chart from 'chart.js/auto';
import { el } from '../../lib/dom.js';
import { iconBtnLabel } from './adminIcons.js';
import { arrayToCsv, downloadTextFile, emptyStateCard } from './adminUtils.js';

export async function renderAdminAnalyticsSection(host, adminCtx) {
  const { client, navigateToSection } = adminCtx;
  const activeCharts = [];
  function destroyCharts() {
    while (activeCharts.length) {
      try { activeCharts.pop().destroy(); } catch {}
    }
  }

  host.replaceChildren(el('div', { className: 'card muted', text: 'Aggregating test, subject, and difficulty reporting metrics...' }));
  const { data, error } = await client.rpc('get_admin_reporting_analytics_cms', { p_limit: 25 });
  if (error || !data) {
    host.replaceChildren(el('div', { className: 'notice-banner danger', text: error?.message || 'Unable to load reporting analytics.' }));
    return () => {};
  }

  const tests = data.most_attempted_tests || [];
  const exams = data.most_attempted_exams || [];
  const diffPerf = data.difficulty_performance || [];
  const subjPerf = data.subject_performance || [];
  const skipped = data.most_skipped_questions || [];
  const reported = data.most_reported_questions || [];

  const cSubj = el('canvas', { height: 200 });
  const cDiff = el('canvas', { height: 200 });

  activeCharts.push(
    new Chart(cSubj, {
      type: 'bar',
      data: {
        labels: subjPerf.length ? subjPerf.map((s) => s.subject_pool) : ['No Data'],
        datasets: [{ label: 'Accuracy %', data: subjPerf.length ? subjPerf.map((s) => Number(s.accuracy_pct || 0)) : [0], backgroundColor: '#1D4ED8' }],
      },
      options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } },
    }),
    new Chart(cDiff, {
      type: 'bar',
      data: {
        labels: diffPerf.length ? diffPerf.map((d) => d.difficulty) : ['No Data'],
        datasets: [{ label: 'Correctness %', data: diffPerf.length ? diffPerf.map((d) => Number(d.correctness_pct || 0)) : [0], backgroundColor: ['#16A34A', '#F59E0B', '#DC2626'] }],
      },
      options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } },
    })
  );

  const exportCsvBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary btn-sm',
    onClick: () => {
      const csv = arrayToCsv(
        ['test_slug', 'title_en', 'mode', 'total_attempts', 'completed_attempts', 'completion_rate_pct', 'avg_accuracy_pct'],
        tests.map((t) => [t.slug, t.title_en, t.mode, t.total_attempts, t.completed_attempts, t.completion_rate_pct, t.avg_accuracy_pct ?? ''])
      );
      downloadTextFile('mock-setu-reporting.csv', csv, 'text/csv;charset=utf-8');
    },
  }, [iconBtnLabel('download', 'Export Test Report CSV')]);

  const exportSkipBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    onClick: () => {
      const csv = arrayToCsv(
        ['question_id', 'subject_pool', 'topic', 'total_served', 'skipped_count'],
        skipped.map((q) => [q.question_id, q.subject_pool, q.topic, q.total_served, q.skipped_count])
      );
      downloadTextFile('mock-setu-most-skipped-questions.csv', csv, 'text/csv;charset=utf-8');
    },
  }, [iconBtnLabel('download', 'Export Skipped Qs CSV')]);

  host.replaceChildren(
    el('div', { className: 'stack-lg' }, [
      el('div', { className: 'card row-between' }, [
        el('div', {}, [
          el('h1', { text: 'Reporting & Content Performance Analytics', style: { margin: 0, fontSize: '1.3rem' } }),
          el('p', { className: 'small muted', text: 'Real database aggregates computed from submitted student attempts, item accuracy, skips, and reported errors.', style: { margin: '2px 0 0' } }),
        ]),
        el('div', { className: 'row' }, [exportCsvBtn, exportSkipBtn]),
      ]),
      el('div', { className: 'admin-chart-grid' }, [
        el('div', { className: 'card stack-sm' }, [el('h3', { text: 'Accuracy by Subject Pool (%)', style: { margin: 0 } }), cSubj]),
        el('div', { className: 'card stack-sm' }, [el('h3', { text: 'Accuracy by Question Difficulty (%)', style: { margin: 0 } }), cDiff]),
      ]),
      el('div', { className: 'card stack-sm' }, [
        el('h3', { text: 'Most Attempted Tests & Completion Rates', style: { margin: 0 } }),
        tests.length
          ? el('div', { className: 'admin-table-wrap' }, [
              el('table', { className: 'admin-table' }, [
                el('thead', {}, el('tr', {}, [el('th', { text: 'Test' }), el('th', { text: 'Mode' }), el('th', { text: 'Attempts' }), el('th', { text: 'Completed' }), el('th', { text: 'Completion %' }), el('th', { text: 'Avg Accuracy' })])),
                el('tbody', {}, tests.map((t) =>
                  el('tr', {}, [
                    el('td', {}, [el('strong', { text: t.title_en }), el('div', { className: 'small muted', text: t.slug })]),
                    el('td', { className: 'small', text: t.mode }),
                    el('td', { className: 'small', text: String(t.total_attempts) }),
                    el('td', { className: 'small', text: String(t.completed_attempts) }),
                    el('td', { className: 'small', text: `${t.completion_rate_pct}%` }),
                    el('td', { className: 'small', text: t.avg_accuracy_pct !== null && t.avg_accuracy_pct !== undefined ? `${t.avg_accuracy_pct}%` : '—' }),
                  ])
                )),
              ]),
            ])
          : emptyStateCard('analytics', 'No Test Attempts Recorded Yet', 'Test attempt completion and accuracy analytics will populate automatically once learners attempt tests.'),
      ]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'card stack-sm' }, [
          el('h3', { text: 'Most Skipped Questions', style: { margin: 0 } }),
          skipped.length
            ? el('ul', { className: 'stack-sm small' }, skipped.map((q) =>
                el('li', { className: 'row-between' }, [
                  el('span', { text: `${q.question_id} (${q.subject_pool} · ${q.topic}) — skipped ${q.skipped_count}/${q.total_served}` }),
                  el('button', { type: 'button', className: 'btn btn-sm', text: 'Inspect', onClick: () => navigateToSection('questions', { search: q.question_id }) }),
                ])
              ))
            : el('p', { className: 'small muted', text: 'No skipped items recorded yet.' }),
        ]),
        el('div', { className: 'card stack-sm' }, [
          el('h3', { text: 'Most Reported Questions & Popular Exams', style: { margin: 0 } }),
          reported.length
            ? el('ul', { className: 'stack-sm small' }, reported.map((r) =>
                el('li', { className: 'row-between' }, [
                  el('span', { text: `${r.question_id}: ${r.report_count} report(s) (${r.latest_reason})` }),
                  el('button', { type: 'button', className: 'btn btn-sm', text: 'Fix', onClick: () => navigateToSection('questions', { search: r.question_id }) }),
                ])
              ))
            : el('p', { className: 'small muted', text: 'Zero reported questions so far.' }),
          exams.length
            ? el('div', { className: 'card-pale stack-sm' }, [
                el('strong', { className: 'small', text: 'Top Exams by Attempt Volume' }),
                ...exams.slice(0, 6).map((e) => el('div', { className: 'small', text: `${e.title_en}: ${e.attempts_count} attempt(s)` })),
              ])
            : null,
        ]),
      ]),
    ])
  );

  return () => destroyCharts();
}
