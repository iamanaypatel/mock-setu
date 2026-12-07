/**
 * Enterprise Governance Section: Immutable Audit Logs + Protected Content Exports + Backup/Restore Guide.
 * Enforces RBAC: audit logs require reviewer/admin/owner; key-included exports require owner/admin; zero destructive DB reset buttons.
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { arrayToCsv, downloadTextFile, emptyStateCard, statusBadge } from './adminUtils.js';

export async function renderAdminGovernanceSection(host, adminCtx) {
  const { client, canApprove, canManageRoles } = adminCtx;
  let actionFilter = '';
  let entityFilter = '';

  async function loadAndRender() {
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading audit logs & governance tools...' }));

    let logs = [];
    let logErr = null;
    if (canApprove) {
      const res = await client.rpc('list_audit_logs_cms', {
        p_action: actionFilter || null,
        p_entity_type: entityFilter || null,
        p_limit: 120,
      });
      logs = Array.isArray(res.data) ? res.data : [];
      logErr = res.error;
    }

    const scopeSel = el('select', {}, ['catalog', 'questions', 'tests', 'resources', 'issues'].map((s) => el('option', { value: s, text: `Export Scope: ${s}` })));
    const fmtSel = el('select', {}, [el('option', { value: 'json', text: 'JSON Bundle' }), el('option', { value: 'csv', text: 'CSV Spreadsheet (Flat Scopes)' })]);
    const keysChk = el('input', { type: 'checkbox', disabled: !canManageRoles });

    const exportCard = el('div', { className: 'card stack-md' }, [
      el('h3', { text: '1. Authorized Content Export & Database Backup Guide', style: { margin: 0 } }),
      el('p', {
        className: 'small muted',
        text: 'Export structured CMS content bundles with server audit logging. Answer keys and explanations remain restricted exclusively to Owner and Admin accounts.',
        style: { margin: 0 },
      }),
      el('div', { className: 'grid-auto' }, [scopeSel, fmtSel]),
      el('div', { className: 'row' }, [
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [
          keysChk,
          el('span', { className: 'small', text: canManageRoles ? 'Include Protected Answer Keys (Owner/Admin Only)' : 'Answer Keys Restricted (Owner/Admin Only)' }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: async () => {
            const scope = scopeSel.value;
            const includeKeys = Boolean(keysChk.checked && canManageRoles);
            const { data, error } = await client.rpc('admin_export_bundle_cms', { p_scope: scope, p_include_keys: includeKeys });
            if (error) return showToast(error.message, 'danger');
            if (fmtSel.value === 'csv' && Array.isArray(data?.data)) {
              const rows = data.data;
              const cols = rows.length ? Object.keys(rows[0]) : ['empty'];
              const csv = arrayToCsv(cols, rows.map((r) => cols.map((c) => typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c])));
              downloadTextFile(`mock-setu-${scope}-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
            } else {
              downloadTextFile(`mock-setu-${scope}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
            }
            showToast(`Exported "${scope}" bundle.`);
          },
        }, [iconBtnLabel('download', 'Generate & Download Export')]),
      ]),
      el('div', { className: 'notice-banner warn stack-sm' }, [
        el('strong', { text: 'Full Database Backup & Disaster Recovery Notice' }),
        el('p', {
          className: 'small',
          style: { margin: 0 },
          text: 'Browser exports cover portable CMS content only — NOT PostgreSQL schemas, auth.users, or RLS policies. For complete backups, run CLI pg_dump --format=custom against Supabase Postgres or enable Supabase PITR. No destructive database reset control exists in the browser UI.',
        }),
      ]),
    ]);

    const actIn = el('input', { value: actionFilter, placeholder: 'Action filter e.g. upsert_question_cms' });
    const entSel = el('select', {}, [
      el('option', { value: '', text: 'All Entity Types', selected: entityFilter === '' }),
      ...['question', 'test', 'exam', 'category', 'subtopic', 'resource', 'issue_report', 'user_role', 'user_account', 'announcement', 'site_settings', 'export'].map((t) =>
        el('option', { value: t, text: t, selected: entityFilter === t })
      ),
    ]);

    const auditCard = canApprove
      ? el('div', { className: 'card stack-md' }, [
          el('div', { className: 'row-between' }, [
            el('h3', { text: '2. Immutable Audit Logs', style: { margin: 0 } }),
            el('div', { className: 'row' }, [
              el('button', {
                type: 'button',
                className: 'btn btn-sm',
                onClick: () => {
                  const csv = arrayToCsv(
                    ['created_at', 'actor_name', 'actor_role', 'action', 'entity_type', 'entity_id', 'summary'],
                    logs.map((l) => [l.created_at, l.actor_name, l.actor_role, l.action, l.entity_type, l.entity_id, l.summary])
                  );
                  downloadTextFile('mock-setu-audit-logs.csv', csv, 'text/csv;charset=utf-8');
                },
              }, [iconBtnLabel('download', 'Export Logs CSV')]),
            ]),
          ]),
          el('div', { className: 'grid-auto' }, [
            actIn,
            entSel,
            el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              onClick: () => { actionFilter = actIn.value.trim(); entityFilter = entSel.value; void loadAndRender(); },
            }, [iconBtnLabel('filter', 'Filter Audit Logs')]),
          ]),
          logErr
            ? el('div', { className: 'notice-banner danger', text: logErr.message })
            : logs.length
              ? el('div', { className: 'admin-table-wrap' }, [
                  el('table', { className: 'admin-table' }, [
                    el('thead', {}, el('tr', {}, [el('th', { text: 'Timestamp' }), el('th', { text: 'Actor' }), el('th', { text: 'Action' }), el('th', { text: 'Entity' }), el('th', { text: 'Summary' })])),
                    el('tbody', {}, logs.map((l) =>
                      el('tr', {}, [
                        el('td', { className: 'small muted', text: formatDateTime(l.created_at) }),
                        el('td', {}, [el('strong', { className: 'small', text: l.actor_name || 'system' }), el('div', {}, statusBadge(l.actor_role || 'staff'))]),
                        el('td', { className: 'small', text: l.action }),
                        el('td', { className: 'small muted', text: `${l.entity_type}: ${l.entity_id || ''}` }),
                        el('td', { className: 'small', text: l.summary || '' }),
                      ])
                    )),
                  ]),
                ])
              : emptyStateCard('security', 'No Matching Audit Events', 'No audit logs matched your current action or entity filter.'),
        ])
      : el('div', { className: 'notice-banner warn', text: 'Audit logs are restricted to Reviewer, Admin, and Owner accounts.' });

    host.replaceChildren(el('div', { className: 'stack-lg' }, [exportCard, auditCard]));
  }

  await loadAndRender();
  return () => {};
}
