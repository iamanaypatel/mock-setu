/**
 * Hash-based router preserving deep links and browser back/forward navigation.
 * Uses #/path?query format so static hosting (Vercel Hobby / python http.server) never 404s on refresh.
 */

export function parseHash(hashStr = globalThis.location?.hash || '#/') {
  let raw = String(hashStr || '#/');
  if (raw.startsWith('#')) raw = raw.slice(1);
  if (!raw.startsWith('/')) raw = '/' + raw;

  const qIdx = raw.indexOf('?');
  const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
  const segments = pathPart.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  const query = Object.fromEntries(new URLSearchParams(queryPart).entries());

  const route = segments[0] || 'home';
  return {
    raw: '#' + raw,
    path: pathPart || '/',
    route,
    param: segments[1] || null,
    subparam: segments[2] || null,
    segments,
    query,
  };
}

export function buildHash(path, query = {}) {
  const cleanPath = path.startsWith('/') ? path : '/' + path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return `#${cleanPath}${qs ? `?${qs}` : ''}`;
}

export function navigate(path, query = {}, options = {}) {
  const target = buildHash(path, query);
  if (options.replace && globalThis.location && globalThis.history?.replaceState) {
    globalThis.history.replaceState(null, '', target);
    globalThis.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  if (globalThis.location) {
    if (globalThis.location.hash === target) {
      globalThis.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      globalThis.location.hash = target;
    }
  }
}
