#!/usr/bin/env node
/**
 * Generates public/sitemap.xml from published Supabase exams & tests when configured.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public/sitemap.xml');

const url = process.env.VITE_SUPABASE_URL || '';
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const site = (process.env.VITE_SITE_URL || '').replace(/\/+$/, '');

const basePaths = ['/', '/exams', '/test-series', '/daily', '/pyqs', '/study', '/current-affairs', '/about', '/contact', '/privacy', '/terms'];
let dynamicPaths = [];

if (url && key) {
  const client = createClient(url, key);
  const [{ data: exams }, { data: tests }] = await Promise.all([
    client.from('exams').select('slug').eq('is_public', true),
    client.from('tests').select('slug').eq('status', 'published').eq('is_public', true),
  ]);
  dynamicPaths = [
    ...(exams || []).map((e) => `/exams/${e.slug}`),
    ...(tests || []).map((t) => `/test/${t.slug}`),
  ];
}

const all = [...basePaths, ...dynamicPaths];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all
  .map((p) => `  <url><loc>${site}${p}</loc></url>`)
  .join('\n')}\n</urlset>\n`;

fs.writeFileSync(OUT, xml, 'utf8');
console.log(`Wrote ${all.length} URLs to public/sitemap.xml.`);
