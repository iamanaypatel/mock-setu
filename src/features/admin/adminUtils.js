/**
 * Shared helpers for the Enterprise Admin Panel: status badges, safe CSV export, empty states, and modals.
 */
import { el } from '../../lib/dom.js';
import { closeModal, openModal } from '../../components/shell.js';
import { icon } from './adminIcons.js';

export const STATUS_LABELS = Object.freeze({
  draft: 'Draft',
  pending_review: 'Pending Review',
  in_review: 'In Review',
  approved: 'Approved',
  published: 'Published',
  archived: 'Archived',
  active: 'Active',
  restricted: 'Restricted',
  open: 'Open',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
  verified: 'Verified',
});

export function statusBadge(status) {
  const s = String(status || 'draft').toLowerCase();
  return el('span', {
    className: `status-badge status-${s.replace(/[^a-z0-9_]/g, '')}`,
    text: STATUS_LABELS[s] || s.replace(/_/g, ' '),
  });
}

export function emptyStateCard(iconName, title, hint, actionNode = null) {
  return el('div', { className: 'card stack-sm', style: { textAlign: 'center', padding: '32px 20px', alignItems: 'center' } }, [
    el('div', { style: { color: '#64748B' } }, [icon(iconName, 30)]),
    el('h3', { text: title, style: { margin: 0 } }),
    el('p', { className: 'small muted', text: hint, style: { maxWidth: '460px', margin: 0 } }),
    actionNode || null,
  ]);
}

/**
 * Mitigates CSV spreadsheet formula injection (=, +, -, @, tab, CR) and quotes RFC-4180 cells safely.
 */
export function csvEscapeCell(val) {
  let str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function arrayToCsv(headers, rows) {
  const lines = [headers.map(csvEscapeCell).join(',')];
  rows.forEach((row) => {
    lines.push(row.map(csvEscapeCell).join(','));
  });
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadTextFile(filename, content, mimeType = 'application/json;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 500);
}

export function openConfirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, onConfirm }) {
  openModal({
    title,
    bodyNodes: [el('p', { text: message, style: { margin: 0 } })],
    actions: [
      { label: 'Cancel' },
      {
        label: confirmLabel,
        variant: danger ? 'btn-danger' : 'btn-primary',
        onClick: async () => {
          await onConfirm?.();
        },
      },
    ],
  });
}

export function getPublicTestShareUrl(slug) {
  return `${window.location.origin}/test/${encodeURIComponent(slug)}`;
}
