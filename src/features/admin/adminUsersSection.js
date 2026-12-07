/**
 * Enterprise Student & Staff Management Section (Owner & Admin Only):
 * Searchable user directory, role assignment matrix (with strict Owner protection),
 * activity & exam filters, authorized student profile inspection modal, and audited account restriction/restoration.
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { emptyStateCard, openConfirmDialog, statusBadge } from './adminUtils.js';

export async function renderAdminUsersSection(host, adminCtx) {
  const { client, verifiedRole, canManageRoles } = adminCtx;

  if (!canManageRoles) {
    host.replaceChildren(el('div', { className: 'notice-banner danger', text: 'Only Owner or Admin accounts can manage students and staff roles.' }));
    return () => {};
  }

  let search = '';
  let roleFilter = 'all';
  let statusFilter = 'all';
  let activityFilter = 'all';

  async function openStudentDetailModal(u) {
    const { data, error } = await client.rpc('get_student_detail_cms', { p_target_user_id: u.user_id });
    if (error || !data) return showToast(error?.message || 'Unable to load student profile.', 'danger');

    const attempts = Array.isArray(data.attempts) ? data.attempts : [];
    const issues = Array.isArray(data.issues) ? data.issues : [];

    openModal({
      title: `Student Profile — ${data.display_name || 'Learner'}`,
      bodyNodes: [
        el('div', { className: 'card-pale stack-sm' }, [
          el('div', { className: 'row-between' }, [
            el('div', {}, [el('strong', { text: data.email }), el('div', { className: 'small muted', text: `Joined ${formatDateTime(data.created_at)}` })]),
            el('div', { className: 'row' }, [statusBadge(data.role), statusBadge(data.account_status)]),
          ]),
          data.restriction_reason ? el('div', { className: 'small danger', text: `Restriction Reason: ${data.restriction_reason}` }) : null,
          el('div', { className: 'small', text: `Target Exams: ${(data.enrolled_exam_ids || []).length ? data.enrolled_exam_ids.join(', ') : 'None selected'}` }),
        ]),
        el('strong', { className: 'small', text: `Attempt History (${attempts.length})` }),
        attempts.length
          ? el('div', { className: 'admin-table-wrap' }, [
              el('table', { className: 'admin-table' }, [
                el('thead', {}, el('tr', {}, [el('th', { text: 'Test' }), el('th', { text: 'Mode' }), el('th', { text: 'Status' }), el('th', { text: 'Accuracy' })])),
                el('tbody', {}, attempts.slice(0, 12).map((a) =>
                  el('tr', {}, [
                    el('td', { className: 'small', text: a.title_snapshot || 'Mock Test' }),
                    el('td', { className: 'small', text: a.mode }),
                    el('td', {}, statusBadge(a.status)),
                    el('td', { className: 'small', text: a.accuracy_pct !== null && a.accuracy_pct !== undefined ? `${a.accuracy_pct}%` : '—' }),
                  ])
                )),
              ]),
            ])
          : el('p', { className: 'small muted', text: 'No attempts started yet.' }),
        el('strong', { className: 'small', text: `Reported Issues (${issues.length})` }),
        issues.length
          ? el('ul', { className: 'stack-sm small' }, issues.slice(0, 8).map((ir) => el('li', { text: `${ir.question_id || 'General'} · ${ir.reason} (${ir.status})` })))
          : el('p', { className: 'small muted', text: 'No issue reports submitted.' }),
      ],
      actions: [{ label: 'Close' }],
    });
  }

  function openRestrictModal(u) {
    const isRestricted = u.account_status === 'restricted';
    const nextStatus = isRestricted ? 'active' : 'restricted';
    const reasonIn = el('textarea', {
      rows: '3',
      value: isRestricted ? 'Account reviewed and restored' : '',
      placeholder: 'Audit reason (recorded permanently in audit_logs)...',
    });

    openModal({
      title: isRestricted ? `Restore Student Access — ${u.display_name}` : `Restrict Account — ${u.display_name}`,
      bodyNodes: [
        el('p', {
          className: 'small muted',
          text: isRestricted
            ? 'Restoring returns full exam attempt access while preserving historical attempts.'
            : 'Restricting blocks new test attempts via server-side start_attempt() without deleting Auth credentials or attempt history.',
        }),
        el('div', { className: 'field' }, [el('label', { text: 'Audited Administrative Reason *' }), reasonIn]),
      ],
      actions: [
        { label: 'Cancel' },
        {
          label: isRestricted ? 'Restore Active Access' : 'Restrict Account',
          variant: isRestricted ? 'btn-primary' : 'btn-danger',
          onClick: async () => {
            if (!reasonIn.value.trim()) {
              showToast('Provide a short administrative reason.', 'warning');
              return false;
            }
            const { error } = await client.rpc('set_user_account_status_cms', {
              p_target_user_id: u.user_id,
              p_status: nextStatus,
              p_reason: reasonIn.value.trim(),
            });
            if (error) {
              showToast(error.message, 'danger');
              return false;
            }
            showToast(`Updated ${u.display_name} -> ${nextStatus}.`);
            closeModal();
            await loadAndRender();
            return true;
          },
        },
      ],
    });
  }

  async function loadAndRender() {
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading verified user & student directory...' }));

    const { data, error } = await client.rpc('list_user_directory_cms', { p_search: search, p_limit: 120 });
    if (error) {
      host.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
      return;
    }

    const allUsers = Array.isArray(data) ? data : [];
    const filtered = allUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && (u.account_status || 'active') !== statusFilter) return false;
      if (activityFilter === 'with_attempts' && Number(u.submitted_attempts || 0) <= 0) return false;
      if (activityFilter === 'with_issues' && Number(u.reported_issues || 0) <= 0) return false;
      return true;
    });

    const sIn = el('input', { value: search, placeholder: 'Search name, email, role, or account status...' });
    const rSel = el('select', {}, ['all', 'learner', 'editor', 'reviewer', 'admin', 'owner'].map((r) => el('option', { value: r, text: `Role: ${r}`, selected: r === roleFilter })));
    const stSel = el('select', {}, ['all', 'active', 'restricted'].map((s) => el('option', { value: s, text: `Account: ${s}`, selected: s === statusFilter })));
    const actSel = el('select', {}, [
      el('option', { value: 'all', text: 'Activity: All', selected: activityFilter === 'all' }),
      el('option', { value: 'with_attempts', text: 'Has Completed Attempts', selected: activityFilter === 'with_attempts' }),
      el('option', { value: 'with_issues', text: 'Has Reported Issues', selected: activityFilter === 'with_issues' }),
    ]);

    const assignableRoles = verifiedRole === 'owner'
      ? ['learner', 'editor', 'reviewer', 'admin', 'owner']
      : ['learner', 'editor', 'reviewer'];

    const header = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h1', { text: 'Student Directory & Role Management', style: { margin: 0, fontSize: '1.3rem' } }),
          el('p', { className: 'small muted', text: 'Database-enforced RBAC hierarchy. Owner accounts cannot be demoted, deleted, or restricted by subordinate roles.', style: { margin: '2px 0 0' } }),
        ]),
        el('span', { className: 'pill', text: `Signed in as ${verifiedRole.toUpperCase()}` }),
      ]),
      el('div', { className: 'grid-auto' }, [sIn, rSel, stSel, actSel]),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: () => {
            search = sIn.value.trim();
            roleFilter = rSel.value;
            statusFilter = stSel.value;
            activityFilter = actSel.value;
            void loadAndRender();
          },
        }, [iconBtnLabel('filter', 'Filter Directory')]),
      ]),
    ]);

    const table = filtered.length
      ? el('div', { className: 'admin-table-wrap' }, [
          el('table', { className: 'admin-table' }, [
            el('thead', {}, el('tr', {}, [
              el('th', { text: 'User & Email' }),
              el('th', { text: 'Role & State' }),
              el('th', { text: 'Attempts / Accuracy' }),
              el('th', { text: 'Activity & Issues' }),
              el('th', { text: 'Actions' }),
            ])),
            el('tbody', {}, filtered.map((u) => {
              const isOwnerRow = u.role === 'owner';
              const roleSel = el('select', {
                disabled: isOwnerRow && verifiedRole !== 'owner',
                'aria-label': `Role for ${u.email}`,
              }, assignableRoles.map((r) => el('option', { value: r, text: r, selected: r === u.role })));
              if (!assignableRoles.includes(u.role)) {
                roleSel.appendChild(el('option', { value: u.role, text: u.role, selected: true }));
              }
              roleSel.addEventListener('change', () => {
                const targetRole = roleSel.value;
                openConfirmDialog({
                  title: 'Confirm Role Change',
                  message: `Change ${u.email} role from "${u.role}" to "${targetRole}"?`,
                  confirmLabel: 'Assign Role',
                  onConfirm: async () => {
                    const { error: rErr } = await client.rpc('set_user_role_cms', { p_target_user_id: u.user_id, p_role: targetRole });
                    if (rErr) showToast(rErr.message, 'danger');
                    else showToast(`Assigned ${targetRole} to ${u.email}.`);
                    await loadAndRender();
                  },
                });
              });

              return el('tr', {}, [
                el('td', {}, [
                  el('strong', { text: u.display_name || 'Learner' }),
                  el('div', { className: 'small muted', text: u.email }),
                  el('div', { className: 'small muted', text: `Joined ${String(u.created_at || '').slice(0, 10)}` }),
                ]),
                el('td', { className: 'stack-sm' }, [
                  el('div', { className: 'row' }, [statusBadge(u.role), statusBadge(u.account_status || 'active')]),
                  isOwnerRow && verifiedRole !== 'owner' ? el('span', { className: 'small muted', text: 'Owner Protected' }) : roleSel,
                ]),
                el('td', { className: 'small' }, [
                  el('div', { text: `${u.submitted_attempts || 0} completed` }),
                  el('div', { className: 'muted', text: u.avg_accuracy_pct !== null && u.avg_accuracy_pct !== undefined ? `${u.avg_accuracy_pct}% avg` : 'No scores yet' }),
                ]),
                el('td', { className: 'small muted' }, [
                  el('div', { text: u.last_active_at ? `Last: ${formatDateTime(u.last_active_at)}` : 'Never attempted' }),
                  el('div', { text: `${u.reported_issues || 0} issue report(s)` }),
                ]),
                el('td', {}, el('div', { className: 'row' }, [
                  el('button', { type: 'button', className: 'btn btn-sm', onClick: () => openStudentDetailModal(u) }, [iconBtnLabel('eye', 'Inspect')]),
                  !isOwnerRow
                    ? el('button', {
                        type: 'button',
                        className: `btn btn-sm ${u.account_status === 'restricted' ? '' : 'btn-danger-outline'}`,
                        onClick: () => openRestrictModal(u),
                      }, [iconBtnLabel(u.account_status === 'restricted' ? 'unlock' : 'lock', u.account_status === 'restricted' ? 'Restore' : 'Restrict')])
                    : null,
                ])),
              ]);
            })),
          ]),
        ])
      : emptyStateCard('users', 'No Users Match Filters', 'Try widening search or switching role/activity filters.');

    host.replaceChildren(el('div', { className: 'stack-md' }, [header, table]));
  }

  await loadAndRender();
  return () => {};
}
