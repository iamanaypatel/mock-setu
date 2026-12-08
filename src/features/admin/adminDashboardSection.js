/**
 * Enterprise Admin Overview Dashboard Section:
 * Real PostgreSQL KPIs, quick actions, Today / 7d / 30d / custom date filters, Chart.js trends, & recent activity feed.
 */
import Chart from 'chart.js/auto';
import { el, formatDateTime } from '../../lib/dom.js';
import { createBrandLoader } from '../../components/shell.js';
import { icon, iconBtnLabel } from './adminIcons.js';
import { emptyStateCard, statusBadge } from './adminUtils.js';

export async function renderAdminDashboardSection(host, adminCtx) {
  const { client, canEdit, canApprove, navigateToSection } = adminCtx;
  let rangePreset = 30;
  let customStart = '';
  let customEnd = '';
  const activeCharts = [];

  function destroyCharts() {
    while (activeCharts.length) {
      try { activeCharts.pop().destroy(); } catch {}
    }
  }

  async function loadAndRender() {
    destroyCharts();
    host.replaceChildren(createBrandLoader('Loading live analytics from database...'));

    const params = {
      p_days: rangePreset,
      p_start_date: customStart && customEnd ? customStart : null,
      p_end_date: customStart && customEnd ? customEnd : null,
    };

    const { data, error } = await client.rpc('get_admin_dashboard_analytics_cms', params);
    if (error || !data) {
      const msg = String(error?.message || '');
      const isSchemaCache = error?.code === 'PGRST202' || /schema cache|could not find the function/i.test(msg);
      host.replaceChildren(el('div', {
        className: 'notice-banner danger',
        text: isSchemaCache
          ? `${msg} — Run supabase/PENDING_MIGRATIONS.sql (or 009_enterprise_admin_panel.sql + NOTIFY pgrst, 'reload schema';) in Supabase SQL Editor and refresh.`
          : (msg || 'Unable to fetch dashboard analytics (ensure Migration 009 is applied).'),
      }));
      return;
    }

    const k = data.kpis || {};
    const daily = Array.isArray(data.daily_series) ? data.daily_series : [];
    const popTests = Array.isArray(data.popular_tests) ? data.popular_tests : [];
    const comp = data.test_completion || {};
    const recent = Array.isArray(data.recent_activities) ? data.recent_activities : [];

    // Header + Date Controls + Quick Actions
    const startInput = el('input', { type: 'date', value: customStart || data.range?.start || '', 'aria-label': 'Start date' });
    const endInput = el('input', { type: 'date', value: customEnd || data.range?.end || '', 'aria-label': 'End date' });

    const headerBar = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h1', { text: 'Administration Dashboard', style: { fontSize: '1.35rem', margin: 0 } }),
          el('p', { className: 'small muted', text: `Live database telemetry (${data.range?.start || ''} to ${data.range?.end || ''})`, style: { margin: '2px 0 0' } }),
        ]),
        el('div', { className: 'row' }, [
          ...[
            { days: 1, label: 'Today' },
            { days: 7, label: '7 Days' },
            { days: 30, label: '30 Days' },
          ].map((p) =>
            el('button', {
              type: 'button',
              className: `btn btn-sm ${!customStart && rangePreset === p.days ? 'btn-primary' : ''}`,
              text: p.label,
              onClick: () => {
                rangePreset = p.days;
                customStart = '';
                customEnd = '';
                void loadAndRender();
              },
            })
          ),
          startInput,
          endInput,
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: 'Apply Range',
            onClick: () => {
              customStart = startInput.value;
              customEnd = endInput.value;
              void loadAndRender();
            },
          }),
        ]),
      ]),
      el('div', { className: 'row' }, [
        canEdit
          ? el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              onClick: () => navigateToSection('questions', { openNewQuestion: true }),
            }, [iconBtnLabel('plus', 'Add Question')])
          : null,
        canEdit
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              onClick: () => navigateToSection('import'),
            }, [iconBtnLabel('upload', 'Bulk Import')])
          : null,
        canEdit
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              onClick: () => navigateToSection('tests', { openNewTest: true }),
            }, [iconBtnLabel('tests', 'Build Mock Test')])
          : null,
        canApprove
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              onClick: () => navigateToSection('review'),
            }, [iconBtnLabel('review', `Review Queue (${k.pending_questions ?? 0})`)])
          : null,
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          onClick: () => navigateToSection('support'),
        }, [iconBtnLabel('issues', `Open Issues (${k.open_issues ?? 0})`)]),
      ]),
    ]);

    // Real Database KPI Cards
    const kpiCard = (label, value, sub, iconName) =>
      el('div', { className: 'admin-kpi-card' }, [
        el('div', { className: 'admin-kpi-label' }, [el('span', { text: label }), icon(iconName, 15)]),
        el('div', { className: 'admin-kpi-val', text: String(value ?? 0) }),
        sub ? el('div', { className: 'small muted', text: sub }) : null,
      ]);

    const kpiGrid = el('div', { className: 'admin-kpi-grid' }, [
      kpiCard('Registered Students', k.registered_students, `+${k.new_registrations ?? 0} in period`, 'users'),
      kpiCard('Active Students', k.active_students, `${k.completed_attempts ?? 0} attempts finished`, 'review'),
      kpiCard('Avg Student Accuracy', k.avg_student_accuracy !== null && k.avg_student_accuracy !== undefined ? `${k.avg_student_accuracy}%` : 'N/A', 'Across submitted tests', 'analytics'),
      kpiCard('Question Bank', k.total_questions, `${k.published_questions ?? 0} published · ${k.draft_questions ?? 0} draft`, 'questions'),
      kpiCard('Review Queue', k.pending_questions, `${k.approved_questions ?? 0} ready · ${k.archived_questions ?? 0} archived`, 'check'),
      kpiCard('Mock Tests', k.published_tests, `${k.draft_tests ?? 0} drafts in progress`, 'tests'),
      kpiCard('Exams & Taxonomy', k.total_exams, `${k.public_exams ?? 0} public · ${k.total_topics ?? 0} topics · ${k.total_subtopics ?? 0} subtopics`, 'taxonomy'),
      kpiCard('Open Content Issues', k.open_issues, `${k.draft_resources ?? 0} study materials pending`, 'issues'),
    ]);

    // Charts Grid (4 real database visualizations via Chart.js)
    const cActivity = el('canvas', { height: 195 });
    const cGrowth = el('canvas', { height: 195 });
    const cTests = el('canvas', { height: 195 });
    const cStatus = el('canvas', { height: 195 });

    const chartGrid = el('div', { className: 'admin-chart-grid' }, [
      el('div', { className: 'card stack-sm' }, [
        el('h3', { text: 'Daily Student Activity & Registrations', style: { margin: 0, fontSize: '1rem' } }),
        cActivity,
      ]),
      el('div', { className: 'card stack-sm' }, [
        el('h3', { text: 'Question Bank & Content Publishing', style: { margin: 0, fontSize: '1rem' } }),
        cGrowth,
      ]),
      el('div', { className: 'card stack-sm' }, [
        el('h3', { text: 'Top Published Tests by Attempts', style: { margin: 0, fontSize: '1rem' } }),
        cTests,
      ]),
      el('div', { className: 'card stack-sm' }, [
        el('h3', { text: 'Attempt Completion & Question Pipeline', style: { margin: 0, fontSize: '1rem' } }),
        cStatus,
      ]),
    ]);

    const labels = daily.map((d) => String(d.day || '').slice(5));
    activeCharts.push(
      new Chart(cActivity, {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: 'Attempts Started', data: daily.map((d) => Number(d.attempts || 0)), borderColor: '#1D4ED8', backgroundColor: 'rgba(29,78,216,0.1)', fill: true, tension: 0.25 },
            { label: 'Registrations', data: daily.map((d) => Number(d.registrations || 0)), borderColor: '#0F766E', tension: 0.25 },
          ],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } },
      }),
      new Chart(cGrowth, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Questions Created', data: daily.map((d) => Number(d.questions_created || 0)), backgroundColor: '#1D4ED8' },
            { label: 'Published Reviews', data: daily.map((d) => Number(d.published_events || 0)), backgroundColor: '#16A34A' },
          ],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } },
      }),
      new Chart(cTests, {
        type: 'bar',
        data: {
          labels: popTests.length ? popTests.map((t) => String(t.title_en || t.slug).slice(0, 22)) : ['No Tests Yet'],
          datasets: [
            { label: 'Attempts', data: popTests.length ? popTests.map((t) => Number(t.attempts_count || 0)) : [0], backgroundColor: '#2563EB' },
            { label: 'Completed', data: popTests.length ? popTests.map((t) => Number(t.completed_count || 0)) : [0], backgroundColor: '#10B981' },
          ],
        },
        options: { responsive: true, indexAxis: 'y', plugins: { legend: { position: 'bottom' } }, scales: { x: { beginAtZero: true } } },
      }),
      new Chart(cStatus, {
        type: 'doughnut',
        data: {
          labels: ['Submitted Attempts', 'In Progress', 'Expired', 'Published Qs', 'Pending Review Qs'],
          datasets: [{
            data: [
              Number(comp.submitted || 0),
              Number(comp.in_progress || 0),
              Number(comp.expired || 0),
              Number(k.published_questions || 0),
              Number(k.pending_questions || 0),
            ],
            backgroundColor: ['#16A34A', '#F59E0B', '#DC2626', '#1D4ED8', '#8B5CF6'],
          }],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
      })
    );

    // Recent Admin Activity Feed
    const activitySection = el('div', { className: 'card stack-sm' }, [
      el('div', { className: 'row-between' }, [
        el('h3', { text: 'Recent Administrative Activity', style: { margin: 0, fontSize: '1rem' } }),
        el('button', { type: 'button', className: 'btn btn-sm', text: 'Full Audit Log', onClick: () => navigateToSection('governance') }),
      ]),
      recent.length
        ? el('div', { className: 'admin-table-wrap' }, [
            el('table', { className: 'admin-table' }, [
              el('thead', {}, el('tr', {}, [
                el('th', { text: 'Time' }),
                el('th', { text: 'Actor Role' }),
                el('th', { text: 'Action' }),
                el('th', { text: 'Target' }),
                el('th', { text: 'Summary' }),
              ])),
              el('tbody', {}, recent.map((a) =>
                el('tr', {}, [
                  el('td', { className: 'small muted', text: formatDateTime(a.created_at) }),
                  el('td', {}, statusBadge(a.actor_role || 'staff')),
                  el('td', { className: 'small', text: a.action }),
                  el('td', { className: 'small muted', text: `${a.entity_type}:${a.entity_id || ''}` }),
                  el('td', { className: 'small', text: a.summary || '' }),
                ])
              )),
            ]),
          ])
        : emptyStateCard('security', 'No Recent Activity Yet', 'Administrative changes to questions, tests, taxonomy, and roles appear here.'),
    ]);

    host.replaceChildren(el('div', { className: 'stack-lg' }, [headerBar, kpiGrid, chartGrid, activitySection]));
  }

  await loadAndRender();
  return () => destroyCharts();
}
