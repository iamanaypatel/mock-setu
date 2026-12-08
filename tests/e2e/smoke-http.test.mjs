/**
 * Smoke HTTP test against production dist/ served by Vite preview.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('Vite production dist/ serves SPA routes and static assets cleanly', async () => {
  const proc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  // Wait for preview server readiness
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite preview timeout')), 10000);
    proc.stdout.on('data', (d) => {
      if (d.toString().includes('127.0.0.1:4179')) {
        clearTimeout(timer);
        setTimeout(resolve, 150);
      }
    });
    proc.stderr.on('data', (d) => {
      const s = d.toString();
      if (s.includes('EADDRINUSE')) {
        clearTimeout(timer);
        reject(new Error(s));
      }
    });
  });

  try {
    for (const route of ['/', '/exams', '/exams/ssc-cgl', '/test/ssc-style-practice-01', '/study', '/pyqs', '/current-affairs', '/admin']) {
      const res = await fetch(`http://127.0.0.1:4179${route}`);
      assert.equal(res.status, 200, `${route} must return 200`);
      const html = await res.text();
      assert.ok(html.includes('<div id="app"'), `${route} must serve SPA shell`);
      assert.ok(html.includes('property="og:title"'), `${route} must serve Open Graph tags`);
    }
    const logo = await fetch('http://127.0.0.1:4179/assets/logo.webp');
    assert.equal(logo.status, 200);
    const logoMark = await fetch('http://127.0.0.1:4179/assets/logo-mark.webp');
    assert.equal(logoMark.status, 200);
    const favicon = await fetch('http://127.0.0.1:4179/assets/favicon.png');
    assert.equal(favicon.status, 200);
    const icon192 = await fetch('http://127.0.0.1:4179/assets/icon-192.png');
    assert.equal(icon192.status, 200);
    const icon512 = await fetch('http://127.0.0.1:4179/assets/icon-512.png');
    assert.equal(icon512.status, 200);
    const manifestRes = await fetch('http://127.0.0.1:4179/manifest.webmanifest');
    assert.equal(manifestRes.status, 200);
    const manifestJson = await manifestRes.json();
    assert.equal(manifestJson.short_name, 'Mock Setu');
    const swRes = await fetch('http://127.0.0.1:4179/sw.js');
    assert.equal(swRes.status, 200);
    const swBody = await swRes.text();
    assert.ok(
      swBody.includes('/rest/') && swBody.includes('/auth/') && swBody.includes('admin') && swBody.includes('dashboard') && swBody.includes('attempt'),
      'Service worker must explicitly bypass private/API routes'
    );
    const robots = await fetch('http://127.0.0.1:4179/robots.txt');
    assert.equal(robots.status, 200);
  } finally {
    proc.kill('SIGTERM');
  }
});
