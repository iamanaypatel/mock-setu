/**
 * History API SPA router with SEO metadata & robots management.
 */
import { getPublicConfig } from './config.js';

const PRIVATE_ROUTE_PREFIXES = new Set(['admin', 'attempt', 'auth', 'results', 'dashboard', 'my-tests', 'bookmarks', 'mistakes', 'profile']);

export function parseLocation(loc = globalThis.location) {
  const pathname = String(loc?.pathname || '/').replace(/\/+$/, '') || '/';
  const search = String(loc?.search || '');
  const segments = pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  const query = Object.fromEntries(new URLSearchParams(search).entries());
  const route = segments[0] || 'home';
  return {
    pathname,
    route,
    param: segments[1] || null,
    subparam: segments[2] || null,
    segments,
    query,
  };
}

export function navigate(path, query = {}, { replace = false } = {}) {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  const target = `${clean}${qs ? `?${qs}` : ''}`;

  if (globalThis.history) {
    if (replace) globalThis.history.replaceState(null, '', target);
    else globalThis.history.pushState(null, '', target);
    globalThis.dispatchEvent(new PopStateEvent('popstate'));
  }
}

export function updateRouteSeo({ title, description, pathname = '/' }) {
  if (typeof document === 'undefined') return;
  const cfg = getPublicConfig();
  document.title = title || 'Mock Setu | Practice Smarter. Prepare With Confidence.';

  let descMeta = document.querySelector('meta[name="description"]');
  if (!descMeta) {
    descMeta = document.createElement('meta');
    descMeta.name = 'description';
    document.head.appendChild(descMeta);
  }
  descMeta.content = description || 'Mock Setu — Independent bilingual (English & Hindi) Indian competitive-exam CBT practice platform.';

  let canon = document.querySelector('link[rel="canonical"]');
  if (!canon) {
    canon = document.createElement('link');
    canon.rel = 'canonical';
    document.head.appendChild(canon);
  }
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const canonicalUrl = `${cfg.siteUrl || globalThis.location?.origin || ''}${cleanPath}`;
  canon.href = canonicalUrl;

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', document.title);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', descMeta.content);
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);

  const firstSeg = cleanPath.split('/').filter(Boolean)[0] || '';
  let robotsMeta = document.querySelector('meta[name="robots"]');
  if (!robotsMeta) {
    robotsMeta = document.createElement('meta');
    robotsMeta.name = 'robots';
    document.head.appendChild(robotsMeta);
  }
  robotsMeta.content = PRIVATE_ROUTE_PREFIXES.has(firstSeg) ? 'noindex, nofollow' : 'index, follow';
}
