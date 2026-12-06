/**
 * Safe DOM manipulation and KaTeX math rendering utilities.
 * Never assigns untrusted strings via innerHTML.
 */
import katex from 'katex';

export function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') node.className = String(v);
    else if (k === 'text') node.textContent = String(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (['checked', 'disabled', 'selected', 'readOnly', 'required'].includes(k)) {
      node[k] = Boolean(v);
    } else if (k === 'value') {
      node.value = String(v);
    } else if (k === 'htmlFor') {
      node.htmlFor = String(v);
    } else {
      node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  }
  return node;
}

/**
 * Safely renders plain text containing optional $...$ or $$...$$ KaTeX delimiters.
 * Plain text outside delimiters is added as text nodes (100% XSS-safe).
 */
export function renderMathSafeText(text) {
  const frag = document.createDocumentFragment();
  const str = String(text ?? '');
  const tokenRe = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let lastIdx = 0;

  for (const match of str.matchAll(tokenRe)) {
    const start = match.index ?? 0;
    if (start > lastIdx) {
      frag.appendChild(document.createTextNode(str.slice(lastIdx, start)));
    }
    const rawMath = match[0];
    const displayMode = rawMath.startsWith('$$');
    const expr = displayMode ? rawMath.slice(2, -2) : rawMath.slice(1, -1);
    const span = document.createElement('span');
    try {
      katex.render(expr, span, { displayMode, throwOnError: false, strict: false, trust: false });
    } catch {
      span.textContent = rawMath;
    }
    frag.appendChild(span);
    lastIdx = start + rawMath.length;
  }

  if (lastIdx < str.length) {
    frag.appendChild(document.createTextNode(str.slice(lastIdx)));
  }
  return frag;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatShortDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h}h`;
}

export function formatDateTime(isoOrMs, lang = 'en') {
  if (!isoOrMs) return '—';
  try {
    return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoOrMs));
  } catch {
    return String(isoOrMs);
  }
}
