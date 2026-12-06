/**
 * Safe rendering, escaping, and input sanitization utilities.
 * Prevents HTML/XSS injection when displaying imported or user-authored content.
 */

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\r\n/g, '\n').trim();
}

export function containsUnsafeMarkup(value) {
  const s = String(value || '');
  return /<\s*script\b|<\s*iframe\b|<\s*object\b|<\s*embed\b|on[a-z]+\s*=|javascript\s*:/i.test(s);
}

export function isSafeHttpUrl(url) {
  if (url === null || url === undefined || url === '') return true;
  try {
    const parsed = new URL(String(url).trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeStemKey(text) {
  return cleanText(text)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}
