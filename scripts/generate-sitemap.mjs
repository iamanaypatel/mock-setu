#!/usr/bin/env node
/**
 * Generates public/sitemap.xml (with guaranteed absolute https:// URLs) and
 * ensures public/robots.txt advertises the canonical Sitemap URL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/sitemap.xml');
const ROBOTS_PATH = path.join(ROOT, 'public/robots.txt');
const DEFAULT_SITE_URL = 'https://mock-setu-jet.vercel.app';

function loadLocalEnvFallback() {
  const envPath = path.join(ROOT, '.env.local');
  const map = {};
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return map;
}

export function resolveCanonicalSiteUrl(env = process.env) {
  const raw =
    env.VITE_SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : '') ||
    DEFAULT_SITE_URL;
  const normalized = String(raw).trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+/i.test(normalized)) {
    throw new Error(`Invalid canonical site URL for sitemap generation: "${normalized}". Must start with https:// or http://.`);
  }
  return normalized;
}

export function buildSitemapXml(siteUrl, paths = []) {
  const origin = siteUrl.replace(/\/+$/, '');
  const uniquePaths = [...new Set(paths.map((p) => (p.startsWith('/') ? p : `/${p}`)))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${uniquePaths
    .map((p) => `  <url><loc>${origin}${p}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
}

async function main() {
  const localEnv = loadLocalEnvFallback();
  const env = { ...localEnv, ...process.env };
  const site = resolveCanonicalSiteUrl(env);
  const url = env.VITE_SUPABASE_URL || '';
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

  const basePaths = ['/', '/exams', '/test-series', '/daily', '/pyqs', '/study', '/current-affairs', '/about', '/contact', '/privacy', '/terms', '/disclaimer'];
  let dynamicPaths = [];

  if (url && key) {
    try {
      const client = createClient(url, key, {
        global: {
          fetch: (input, init = {}) =>
            fetch(input, { ...init, signal: init.signal || AbortSignal.timeout(4000) }),
        },
      });
      const [{ data: exams }, { data: tests }] = await Promise.all([
        client.from('exams').select('slug').eq('is_public', true),
        client.from('tests').select('slug').eq('status', 'published').eq('is_public', true),
      ]);
      dynamicPaths = [
        ...(exams || []).map((e) => `/exams/${e.slug}`),
        ...(tests || []).map((t) => `/test/${t.slug}`),
      ];
    } catch (err) {
      console.warn(`Warning: skipped dynamic sitemap fetch (${err?.message || err}); using static routes with ${site}.`);
    }
  }

  const all = [...basePaths, ...dynamicPaths];
  const xml = buildSitemapXml(site, all);
  fs.writeFileSync(OUT, xml, 'utf8');

  if (fs.existsSync(ROBOTS_PATH)) {
    const existing = fs.readFileSync(ROBOTS_PATH, 'utf8').trimEnd();
    const lines = existing.split(/\r?\n/).filter((l) => !/^Sitemap:/i.test(l.trim()));
    lines.push(`Sitemap: ${site}/sitemap.xml`);
    fs.writeFileSync(ROBOTS_PATH, `${lines.join('\n')}\n`, 'utf8');
  }

  console.log(`Wrote ${new Set(all).size} absolute URLs to public/sitemap.xml (${site}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
