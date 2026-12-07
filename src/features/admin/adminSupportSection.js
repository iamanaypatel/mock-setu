/**
 * Enterprise Issue Reports & Content Support Desk:
 * Filter by status & reason, assign issue to staff member, record resolution notes, and jump straight to the affected question.
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { emptyStateCard, statusBadge } from './adminUtils.js';

export async function renderAdminSupportSection(host, adminCtx) {
  const { client, ctx, navigateToSection } = adminCtx;
  let statusFilter = '';
  let reasonFilter = '';

  function openResolveModal(issue) {
    const statusSel = el('select', {}, ['open', 'in_review', 'resolved', 'dismissed'].map((s) =>
      el('option', { value: s, text: s.replace(/_/g, ' '), selected: s === issue.status })
    ));
    const assignChk = el('input', { type: 'checkbox', checked: issue.assigned_to === ctx.state.user?.id });
    const noteIn = el('textarea', { rows: '3', value: issue.resolution_note || '', placeholder: 'Resolution notes or correction taken...' });

    openModal({
      title: `Resolve Issue Report — ${issue.question_id || 'Support Ticket'}`,
      bodyNodes: [
        el('div', { className: 'card-pale stack-sm' }, [
          el('div', { className: 'row' }, [statusBadge(issue.status), el('span', { className: 'pill', text: issue.reason || 'general' })]),
          el('p', { className: 'small', text: issue.notes || '(No additional learner notes)', style: { margin: 0 } }),
          issue.reporter_name ? el('div', { className: 'small muted', text: `Submitted by: ${issue.reporter_name}` }) : null,
        ]),
        el('div', { className: 'field' }, [el('label', { text: 'Resolution Status' }), statusSel]),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [assignChk, el('span', { className: 'small', text: 'Assign this issue to me' })]),
        el('div', { className: 'field' }, [el('label', { text: 'Internal / Resolution Notes' }), noteIn]),
      ],
      actions: [
        { label: 'Cancel' },
        {
          label: 'Update Ticket',
          variant: 'btn-primary',
          onClick: async () => {
            const { error } = await client.rpc('update_issue_report_cms', {
              p_issue_id: issue.id,
              p_status: statusSel.value,
              p_assigned_to: assignChk.checked ? ctx.state.user?.id : (issue.assigned_to || null),
              p_resolution_note: noteIn.value.trim() || null,
            });
            if (error) {
              showToast(error.message, 'danger');
              return false;
            }
            showToast(`Issue updated to ${statusSel.value}.`);
            closeModal();
            await loadAndRender();
            return true;
          },
        },
      ],
    });
  }

  async function loadAndRender() {
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading reported issues...' }));
    const { data, error } = await client.rpc('list_issues_cms', {
      p_status: statusFilter || null,
      p_reason: reasonFilter || null,
      p_limit: 80,
    });
    if (error) {
      host.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
      return;
    }

    const items = Array.isArray(data) ? data : [];
    const stSel = el('select', {}, [
      el('option', { value: '', text: 'All Statuses', selected: statusFilter === '' }),
      ...['open', 'in_review', 'resolved', 'dismissed'].map((s) => el('option', { value: s, text: s.replace(/_/g, ' '), selected: statusFilter === s })),
    ]);
    const rsSel = el('select', {}, [
      el('option', { value: '', text: 'All Reasons', selected: reasonFilter === '' }),
      ...['wrong_answer', 'typo_or_translation', 'out_of_syllabus', 'formatting', 'other'].map((r) => el('option', { value: r, text: r.replace(/_/g, ' '), selected: reasonFilter === r })),
    ]);

    const head = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h1', { text: 'Reported Questions & Support Desk', style: { margin: 0, fontSize: '1.3rem' } }),
          el('p', { className: 'small muted', text: 'Triage learner question reports, assign reviewers, jump directly to edit affected items, and record audit resolutions.', style: { margin: '2px 0 0' } }),
        ]),
      ]),
      el('div', { className: 'grid-auto' }, [
        stSel,
        rsSel,
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: () => { statusFilter = stSel.value; reasonFilter = rsSel.value; void loadAndRender(); },
        }, [iconBtnLabel('filter', 'Apply Filter')]),
      ]),
    ]);

    const table = items.length
      ? el('div', { className: 'admin-table-wrap' }, [
          el('table', { className: 'admin-table' }, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'Question / Target' }),
              el('th', { text: 'Reason & Notes' }),
              el('th', { text: 'Status & Assignee' }),
              el('th', { text: 'Submitted' }),
              el('th', { text: 'Actions' }),
            ])),
            el('tbody', {}, items.map((ir) =>
              el('tr', {}, [
                el('td', {}, [
                  el('strong', { className: 'small', text: ir.question_id || 'Platform Issue' }),
                  ir.reporter_name ? el('div', { className: 'small muted', text: `By: ${ir.reporter_name}` }) : null,
                ]),
                el('td', { className: 'small' }, [
                  el('span', { className: 'pill', text: ir.reason }),
                  el('div', { className: 'small', text: ir.notes || '' }),
                  ir.resolution_note ? el('div', { className: 'small muted', text: `Resolution: ${ir.resolution_note}` }) : null,
                ]),
                el('td', {}, [
                  statusBadge(ir.status),
                  ir.assignee_name ? el('div', { className: 'small muted', text: `Assigned: ${ir.assignee_name}` }) : null,
                ]),
                el('td', { className: 'small muted', text: formatDateTime(ir.created_at) }),
                el('td', {}, el('div', { className: 'row' }, [
                  el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openResolveModal(ir) }, [iconBtnLabel('edit', 'Manage')]),
                  ir.question_id
                    ? el('button', {
                        type: 'button',
                        className: 'btn btn-sm',
                        onClick: () => navigateToSection('questions', { search: ir.question_id }),
                      }, [iconBtnLabel('external', 'Open Q')])
                    : null,
                ])),
              ])
            )),
          ]),
        ])
      : emptyStateCard('issues', 'No Reported Issues Found', 'All learner issue reports matching the current filter are cleared.');

    host.replaceChildren(el('div', { className: 'stack-md' }, [head, table]));
  }

  await loadAndRender();
  return () => {};
}
