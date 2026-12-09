/**
 * Real Headless Chromium (CDP) End-to-End Browser Test Suite for Mock Setu 3.0.
 * Verifies real DOM rendering, branding assets, mobile/desktop responsive overflow,
 * interactive navigation & mobile drawer toggle, /login, /contact, /admin auth gate,
 * and distinct Supabase diagnostic rendering against the compiled dist/ bundle.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 4189;
const CDP_PORT = 9333;

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.seq = 1;
    this.pending = new Map();
    this.exceptions = [];
    this.consoleErrors = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const ex = msg.params?.exceptionDetails;
        this.exceptions.push(ex?.exception?.description || ex?.text || 'Uncaught exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(text);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout waiting for ${method}`));
      }, 15000);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

async function waitForHttpReady(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // Wait for server/browser bind
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function waitUntil(cdp, predicateExpr, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await cdp.evaluate(predicateExpr).catch(() => false);
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  const snap = await cdp.evaluate(`({ href: location.href, h1: document.querySelector('main h1')?.textContent, text: document.querySelector('#app')?.innerText?.slice(0, 240) })`).catch(() => ({}));
  throw new Error(`Timed out waiting for predicate: ${predicateExpr} | snap=${JSON.stringify(snap)}`);
}

test('Real Headless Chrome E2E: rendering, diagnostics, responsive layout, routes, and interactive UI', async (t) => {
  const chromeBin = findChromeBinary();
  assert.ok(chromeBin, 'Chrome binary required for browser E2E verification');

  const previewProc = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mock_setu_chrome_'));
  let chromeProc = null;
  let cdp = null;

  try {
    await waitForHttpReady(`http://127.0.0.1:${PORT}/`);

    chromeProc = spawn(
      chromeBin,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${profileDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const targetsRes = await waitForHttpReady(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((x) => x.type === 'page') || targets[0];
    assert.ok(pageTarget?.webSocketDebuggerUrl, 'No Chrome page target opened');

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');

    await t.test('Desktop (1440x900): brand assets, CSS theme, diagnostics or catalog, and zero uncaught JS errors', async () => {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1440,
        height: 900,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1')) && Boolean(document.querySelector('header img[src*="logo.webp"]')?.complete) && Boolean(document.querySelector('footer img[src*="logo.webp"]')?.complete) && Boolean(document.querySelector('#window-transition-badge img[src*="logo-mark.webp"]')?.complete)`);

      const snap = await cdp.evaluate(`(() => {
        const logo = document.querySelector('header img[src*="logo.webp"]');
        const footerLogo = document.querySelector('footer img[src*="logo.webp"]');
        const badgeMark = document.querySelector('#window-transition-badge img[src*="logo-mark.webp"]');
        const faviconHref = document.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
        const mainText = document.querySelector('main')?.innerText || '';
        const footerText = document.querySelector('footer')?.innerText || '';
        const hScroll = document.documentElement.scrollWidth - window.innerWidth;
        const bg = getComputedStyle(document.body).backgroundColor;
        const bgImg = getComputedStyle(document.body).backgroundImage || '';
        return {
          title: document.title,
          h1: document.querySelector('main h1')?.textContent || '',
          logoLoaded: Boolean(logo && logo.complete && logo.naturalWidth > 0),
          footerLogoLoaded: Boolean(footerLogo && footerLogo.complete && footerLogo.naturalWidth > 0),
          hasTransitionEmblem: Boolean(badgeMark && badgeMark.complete && badgeMark.naturalWidth > 0),
          faviconHref,
          hasPlaceholderSupport: footerText.includes('configure VITE_SUPPORT_CONTACT'),
          mainText,
          hScroll,
          bg,
          bgImg,
        };
      })()`);

      assert.ok(snap.logoLoaded, 'Header logo must load cleanly in Chromium');
      assert.ok(snap.footerLogoLoaded, 'Footer logo must load cleanly in Chromium');
      assert.ok(snap.hasTransitionEmblem, 'Route/window transition loader emblem must render logo-mark.webp');
      assert.ok(snap.bgImg.includes('site-bg.webp'), 'Body background must apply site-bg.webp');
      assert.ok(snap.faviconHref.startsWith('/assets/favicon.png'));
      assert.equal(snap.hasPlaceholderSupport, false, 'Footer must not display unfinished placeholder warning');
      assert.ok(snap.hScroll <= 1, `Desktop horizontal overflow detected: ${snap.hScroll}px`);
      assert.equal(cdp.exceptions.length, 0, `Uncaught JS exceptions: ${cdp.exceptions.join('; ')}`);

      // If remote Supabase has not had migrations applied yet, ensure specific Missing Migration diagnostic shows instead of generic config error
      if (snap.h1.includes('Database Schema Not Initialized') || snap.h1.includes('Permission')) {
        assert.ok(snap.mainText.includes('PRODUCTION_FIX.sql'), 'Diagnostic view must guide operator to PRODUCTION_FIX.sql');
        assert.equal(snap.h1.includes('Configuration Missing'), false, 'Configured keys must not misreport missing config');
      }
    });

    await t.test('Interactive navigation: /about, /contact, /custom-test (shareable query), /login?recovery=1, and /admin auth gate', async () => {
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/contact` });
      await waitUntil(cdp, `document.querySelector('main h1')?.textContent?.includes('Contact')`);
      const contactInfo = await cdp.evaluate(`({
        h1: document.querySelector('main h1')?.textContent,
        text: document.querySelector('main')?.innerText || '',
      })`);
      assert.ok(contactInfo.text.includes('Primary Support Channel'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/custom-test?pools=quant,reasoning&count=20&dur=20&diff=medium&neg=1/4&topic=percentage` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const customText = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(customText.includes('Custom') || customText.includes('Database Schema Not Initialized') || customText.includes('Copy Shareable'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/study` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const studyMeta = await cdp.evaluate(`({
        mainText: document.querySelector('main')?.innerText || '',
        hasManifest: Boolean(document.querySelector('link[rel="manifest"]')),
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
      })`);
      assert.equal(studyMeta.hasManifest, true);
      assert.ok(studyMeta.ogTitle.includes('Mock Setu'));
      assert.ok(studyMeta.mainText.includes('Formula Sheets') && studyMeta.mainText.includes('Exam Syllabus'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/test-series` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const seriesText = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(seriesText.includes('Full-Length Mocks') && seriesText.includes('Sectional'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/login?recovery=1` });
      await waitUntil(cdp, `Boolean(document.querySelector('#auth-pass')) && Boolean(document.querySelector('#toggle-auth-pass'))`);
      const recCheck = await cdp.evaluate(`(() => {
        const h1 = document.querySelector('main h1')?.textContent || '';
        const toggle = document.querySelector('#toggle-auth-pass');
        const passInput = document.querySelector('#auth-pass');
        const beforeType = passInput.type;
        toggle.click();
        const afterType = passInput.type;
        toggle.click();
        passInput.value = 'StrongPass!99';
        passInput.dispatchEvent(new Event('input', { bubbles: true }));
        const confirmInput = document.querySelector('#auth-pass-confirm');
        confirmInput.value = 'Different1';
        confirmInput.dispatchEvent(new Event('input', { bubbles: true }));
        const mismatchText = document.querySelector('#auth-pass-match')?.textContent || '';
        confirmInput.value = 'StrongPass!99';
        confirmInput.dispatchEvent(new Event('input', { bubbles: true }));
        const matchText = document.querySelector('#auth-pass-match')?.textContent || '';
        const strengthText = document.querySelector('#auth-strength-label')?.textContent || '';
        return { h1, beforeType, afterType, mismatchText, matchText, strengthText };
      })()`);
      assert.equal(recCheck.h1, 'Set New Password');
      assert.equal(recCheck.beforeType, 'password');
      assert.equal(recCheck.afterType, 'text');
      assert.ok(recCheck.mismatchText.includes('do not match'));
      assert.ok(recCheck.matchText.includes('match'));
      assert.ok(recCheck.strengthText.length > 0);

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/login` });
      await waitUntil(cdp, `Boolean(document.querySelector('#auth-google-btn')) && Boolean(document.querySelector('input[type="email"]'))`);
      const loginInfo = await cdp.evaluate(`(() => {
        const text = document.querySelector('main')?.innerText || '';
        const hasGoogle = Boolean(document.querySelector('#auth-google-btn'));
        const hasSignupTab = Boolean(document.querySelector('#tab-signup'));
        const hasResetTab = Boolean(document.querySelector('#tab-reset'));
        const hasGuestBtn = text.includes('Guest Practice');
        document.querySelector('#tab-signup')?.click();
        return { text, hasGoogle, hasSignupTab, hasResetTab, hasGuestBtn };
      })()`);
      assert.ok(loginInfo.text.includes('Sign In'));
      assert.equal(loginInfo.hasGoogle, true);
      assert.equal(loginInfo.hasSignupTab, true);
      assert.equal(loginInfo.hasResetTab, true);
      assert.equal(loginInfo.hasGuestBtn, true);
      await waitUntil(cdp, `Boolean(document.querySelector('#auth-pass-confirm'))`);
      const signupText = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(signupText.includes('Create Student Account'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/auth/callback?error_description=Access%20denied` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const cbInfo = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(cbInfo.includes('Access denied') && cbInfo.includes('Sign In'));

      // Missing PKCE verifier / spent callback URL cleans code param cleanly & renders Google retry recovery
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/auth/callback?code=missing_verifier_test&sb_flow_id=12345678` });
      await waitUntil(cdp, `document.querySelector('main h1')?.textContent?.includes('Authentication Callback Failed')`);
      const pkceMissing = await cdp.evaluate(`({
        text: document.querySelector('main')?.innerText || '',
        search: window.location.search,
      })`);
      assert.ok(pkceMissing.text.includes('PKCE security verifier was not found in browser storage'));
      assert.ok(pkceMissing.text.includes('Continue with Google Again'));
      assert.equal(pkceMissing.search.includes('code='), false, 'Spent ?code= parameter must be cleaned from URL');

      // Recovery link missing verifier guides user cleanly to OTP password reset screen
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/auth/callback?flow=recovery&code=expired_rec_test` });
      await waitUntil(cdp, `document.querySelector('main')?.innerText?.includes('Reset with Email OTP')`);
      const recMissing = await cdp.evaluate(`({
        text: document.querySelector('main')?.innerText || '',
        search: window.location.search,
      })`);
      assert.ok(recMissing.text.includes('Reset with Email OTP'));
      assert.equal(recMissing.search.includes('code='), false);

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/login?reset=success` });
      await waitUntil(cdp, `document.querySelector('main')?.innerText?.includes('Password updated successfully')`);
      const resetOkBanner = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(resetOkBanner.includes('Password updated successfully'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/login?mode=reset` });
      await waitUntil(cdp, `Boolean(document.querySelector('#auth-send-otp-btn'))`);
      const resetReqText = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(resetReqText.includes('Reset Password via Email OTP'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/admin` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const adminH1 = await cdp.evaluate(`document.querySelector('main h1')?.textContent || ''`);
      assert.equal(adminH1, 'Authentication Required');

      // Downloadable templates must serve HTTP 200 without HTML SPA fallback
      const tplJsonRes = await fetch(`http://127.0.0.1:${PORT}/content/templates/question_import_template.json`);
      assert.equal(tplJsonRes.status, 200);
      const tplJsonData = await tplJsonRes.json();
      assert.equal(tplJsonData.questions.length, 2);

      const tplCsvRes = await fetch(`http://127.0.0.1:${PORT}/content/templates/question_import_template.csv`);
      assert.equal(tplCsvRes.status, 200);
      const tplCsvText = await tplCsvRes.text();
      assert.ok(tplCsvText.includes('SAMPLE-TPL-0001'));

      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/exams/ssc-cgl` });
      await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
      const examText = await cdp.evaluate(`document.querySelector('main')?.innerText || ''`);
      assert.ok(examText.includes('SSC CGL') || examText.includes('Mock Setu'));
    });

    await t.test('Responsive matrix (360, 390, 768, 1024, 1440, 1920): zero overflow & interactive mobile drawer + lang switcher', async () => {
      for (const width of [360, 390, 768, 1024, 1440, 1920]) {
        const mobile = width < 768;
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width,
          height: 844,
          deviceScaleFactor: mobile ? 2 : 1,
          mobile,
        });
        await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/about` });
        await waitUntil(cdp, `Boolean(document.querySelector('main h1'))`);
        const overflow = await cdp.evaluate(`document.documentElement.scrollWidth - window.innerWidth`);
        assert.ok(overflow <= 1, `Horizontal overflow at ${width}px: ${overflow}px`);
      }

      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 360,
        height: 780,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/about` });
      await waitUntil(cdp, `Boolean(document.querySelector('.menu-toggle'))`);

      const mobileCheck = await cdp.evaluate(`(() => {
        const toggle = document.querySelector('.menu-toggle');
        const drawer = document.querySelector('.mobile-drawer-nav');
        const before = drawer.classList.contains('open');
        toggle.click();
        const after = drawer.classList.contains('open');
        const expanded = toggle.getAttribute('aria-expanded');
        const hScroll = document.documentElement.scrollWidth - window.innerWidth;
        return { before, after, expanded, hScroll };
      })()`);

      assert.equal(mobileCheck.before, false);
      assert.equal(mobileCheck.after, true);
      assert.equal(mobileCheck.expanded, 'true');
      assert.ok(mobileCheck.hScroll <= 1, `Mobile horizontal overflow detected: ${mobileCheck.hScroll}px`);

      // Test interactive header language switcher (EN -> HI -> EN) in real Chromium
      const switched = await cdp.evaluate(`(() => {
        const langBtn = document.querySelector('#global-lang-toggle');
        if (!langBtn) return null;
        const beforeText = langBtn.textContent;
        langBtn.click();
        return { beforeText };
      })()`);
      assert.ok(switched, 'Language toggle button #global-lang-toggle must render in header');
      await waitUntil(cdp, `document.querySelector('#global-lang-toggle')?.textContent?.includes('हिं / EN')`);
      const hiText = await cdp.evaluate(`document.querySelector('#global-lang-toggle')?.textContent`);
      assert.equal(hiText, 'हिं / EN');

      // Check Hindi OTP password reset view at 360px mobile width has zero horizontal overflow
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/login?mode=reset` });
      await waitUntil(cdp, `Boolean(document.querySelector('#auth-send-otp-btn'))`);
      const hiReset = await cdp.evaluate(`({
        text: document.querySelector('main')?.innerText || '',
        hScroll: document.documentElement.scrollWidth - window.innerWidth,
      })`);
      assert.ok(hiReset.text.includes('रिकवरी कोड भेजें'));
      assert.ok(hiReset.hScroll <= 1, `Hindi mobile auth overflow detected: ${hiReset.hScroll}px`);

      assert.equal(cdp.exceptions.length, 0, `Uncaught JS exceptions during test run: ${cdp.exceptions.join('; ')}`);
    });
  } finally {
    cdp?.close();
    const waitExit = (proc) =>
      new Promise((resolve) => {
        if (!proc || proc.exitCode !== null) return resolve();
        const timer = setTimeout(() => {
          try { proc.kill('SIGKILL'); } catch {}
          resolve();
        }, 1500);
        proc.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
        try { proc.kill('SIGTERM'); } catch { resolve(); }
      });
    await Promise.all([waitExit(chromeProc), waitExit(previewProc)]);
    fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
  }
});
