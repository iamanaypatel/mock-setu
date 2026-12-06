/**
 * Hash-based Deep-Link SPA Router with browser Back/Forward history preservation.
 */

export function parseRoute(hashStr = typeof window !== 'undefined' ? window.location.hash : '#/home') {
  const cleaned = String(hashStr || '#/home').replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const query = new URLSearchParams(queryPart || '');

  if (segments.length === 0) {
    return { name: 'home', params: {}, query };
  }

  const head = segments[0].toLowerCase();
  if (head === 'test' && segments[1]) {
    return { name: 'test', params: { slug: decodeURIComponent(segments[1]) }, query };
  }
  if (head === 'exam' && segments[1]) {
    return { name: 'exam', params: { examId: decodeURIComponent(segments[1]) }, query };
  }
  if (head === 'result' && segments[1]) {
    return { name: 'result', params: { attemptId: decodeURIComponent(segments[1]) }, query };
  }

  const known = new Set([
    'home',
    'exams',
    'mocks',
    'select',
    'daily',
    'pyq',
    'material',
    'dashboard',
    'about',
    'contact',
    'privacy',
    'terms',
    'admin',
    'cbt',
    'result'
  ]);

  if (known.has(head)) {
    return { name: head, params: {}, query };
  }

  return { name: 'home', params: {}, query };
}

export function buildRouteHash(name, param = null) {
  if (param) return `#/${name}/${encodeURIComponent(param)}`;
  return `#/${name}`;
}

export function navigateTo(name, param = null) {
  const target = buildRouteHash(name, param);
  if (typeof window !== 'undefined') {
    if (window.location.hash === target) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      window.location.hash = target;
    }
  }
}
