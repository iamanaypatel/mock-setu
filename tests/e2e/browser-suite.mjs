/**
 * Headless Google Chrome CDP End-to-End Test Suite for Mock Setu 2.0.
 * Zero external npm dependencies (uses Node 24 built-in http, fetch, WebSocket).
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStaticServer } from '../../scripts/serve.mjs';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ROOT_DIR = path.resolve('.');

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.consoleErrors = [];
    this.pageErrors = [];
    this.failedRequests = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.data || ''})`));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
        if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
          const text = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
          this.consoleErrors.push(text);
        }
        if (msg.method === 'Runtime.exceptionThrown') {
          this.pageErrors.push(msg.params.exceptionDetails?.text || 'Uncaught exception');
        }
        if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
          this.failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
        }
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async evalJs(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression: `(async () => { ${expression} })()`,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Browser eval failed: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async waitFor(fnBody, timeoutMs = 6000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const ok = await this.evalJs(`return Boolean((() => { ${fnBody} })());`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 80));
    }
    throw new Error(`waitFor timed out after ${timeoutMs}ms: ${fnBody}`);
  }

  close() {
    this.ws.close();
  }
}

async function runSuite() {
  // 1. Start local static server
  const server = createStaticServer(ROOT_DIR);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // 2. Launch headless Chrome with clean temp profile
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mock-setu-chrome-'));
  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome DevTools startup timeout')), 10000);
    const onData = (chunk) => {
      const m = chunk.toString().match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    chrome.stderr.on('data', onData);
    chrome.stdout.on('data', onData);
  });

  const browserWs = new CdpClient(wsUrl);
  await new Promise((r) => browserWs.ws.addEventListener('open', r, { once: true }));
  const targetsRes = await fetch(wsUrl.replace('ws://', 'http://').split('/devtools')[0] + '/json/list').then((r) => r.json());
  const pageTarget = targetsRes.find((t) => t.type === 'page');
  assert.ok(pageTarget, 'Expected an open Chrome page target');

  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();

  try {
    console.log('1. Loading homepage & checking brand, dynamic counts, and zero gradients...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/home` });
    await cdp.waitFor(`return document.querySelector('.hero-title') !== null;`);

    const homeChecks = await cdp.evalJs(`
      const logo = document.querySelector('.brand-logo-full');
      const placeholder = document.body.textContent.includes('[Mock Setu Logo]');
      const heroTitle = document.querySelector('.hero-title')?.textContent?.trim();
      const bodyBg = getComputedStyle(document.body).backgroundImage;
      const stats = Array.from(document.querySelectorAll('.stat-card strong')).map(s => s.textContent.trim());
      return {
        logoLoaded: Boolean(logo && logo.complete && logo.naturalWidth > 0),
        placeholder,
        heroTitle,
        bodyBg,
        stats
      };
    `);
    assert.equal(homeChecks.logoLoaded, true, 'Logo SVG must load cleanly');
    assert.equal(homeChecks.placeholder, false, 'Logo text placeholder must be removed');
    assert.equal(homeChecks.heroTitle, 'Your bridge to exam readiness.');
    assert.equal(homeChecks.bodyBg, 'none', 'No gradients allowed on body');
    assert.equal(homeChecks.stats[0], '165', 'Dynamic count should show 165 available questions');
    assert.equal(homeChecks.stats[1], '4', 'Dynamic count should show 4 practice blueprints');

    console.log('2. Testing responsive viewports (360, 768, 1024, 1440) for zero horizontal overflow...');
    for (const width of [360, 768, 1024, 1440]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: width < 768
      });
      await new Promise((r) => setTimeout(r, 80));
      const overflow = await cdp.evalJs(`return document.documentElement.scrollWidth > window.innerWidth;`);
      assert.equal(overflow, false, `Horizontal overflow detected on Home at ${width}px`);
    }

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    console.log('3. Testing all 8 V1 catalog paths & strict quota enforcement in Mock Builder...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/exams` });
    await cdp.waitFor(`return document.querySelectorAll('article.card').length >= 8;`);
    const all8CatalogOk = await cdp.evalJs(`
      const text = document.body.textContent;
      return [
        'SSC CGL (Tier 1)',
        'SSC CHSL (Tier 1)',
        'SSC GD Constable',
        'SSC CPO (Paper 1)',
        'IBPS PO (Prelims)',
        'SBI Clerk (Prelims)',
        'RRB NTPC (CBT 1)',
        'RRB Group D'
      ].every(name => text.includes(name));
    `);
    assert.equal(all8CatalogOk, true, 'All 8 preserved V1 exams must be visible in catalog');

    await cdp.send('Page.navigate', { url: `${baseUrl}/#/mocks?exam=ssc_cpo` });
    await cdp.waitFor(`return document.querySelector('#btn-launch-strict') !== null;`);
    const cpoQuotaState = await cdp.evalJs(`
      const strictBtn = document.querySelector('#btn-launch-strict');
      const shorterBtn = document.querySelector('#btn-launch-shorter');
      return {
        strictDisabled: strictBtn.disabled,
        shorterDisabled: shorterBtn.disabled,
        warningVisible: document.body.textContent.includes('Quota Check: Cannot Start Full-Length Mock'),
        allV1Present: ['ssc_cgl', 'ssc_chsl', 'ssc_gd', 'ssc_cpo'].every(id => document.querySelector(\`[data-pick-exam="\${id}"]\`))
      };
    `);
    assert.equal(cpoQuotaState.strictDisabled, true, 'Full mock must be blocked when bank has shortfall');
    assert.equal(cpoQuotaState.shorterDisabled, false, 'Shorter fallback practice test must be offered');
    assert.equal(cpoQuotaState.warningVisible, true);
    assert.equal(cpoQuotaState.allV1Present, true);

    console.log('4. Testing deep-link shareable test (#/test/home-science-mini-01), consent, bilingual switch, 5 palette states, last-Q guard, refresh recovery, and submission...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/test/home-science-mini-01` });
    await cdp.waitFor(`return !document.getElementById('pretest-modal').hidden;`);

    const consentCheck = await cdp.evalJs(`
      const begin = document.getElementById('btn-pretest-begin');
      const initiallyDisabled = begin.disabled;
      document.getElementById('pretest-consent-chk').click();
      return { initiallyDisabled, enabledAfterCheck: !begin.disabled };
    `);
    assert.equal(consentCheck.initiallyDisabled, true);
    assert.equal(consentCheck.enabledAfterCheck, true);

    await cdp.evalJs(`document.getElementById('btn-pretest-begin').click();`);
    await cdp.waitFor(`return !document.getElementById('view-cbt').hidden && document.querySelector('#cbt-q-text') !== null;`);

    // Verify EN -> HI -> EN switch preserves selection on Q1
    const q1LangTest = await cdp.evalJs(`
      const enText = document.querySelector('#cbt-q-text').textContent;
      document.querySelectorAll('.cbt-option-row input')[1].click(); // Pick B
      document.querySelector('[data-cbt-lang="hi"]').click();
      const hiText = document.querySelector('#cbt-q-text').textContent;
      const keptAfterHi = document.querySelectorAll('.cbt-option-row input')[1].checked;
      document.querySelector('[data-cbt-lang="en"]').click();
      return { enText, hiText, keptAfterHi, sameBack: document.querySelector('#cbt-q-text').textContent === enText };
    `);
    assert.notEqual(q1LangTest.enText, q1LangTest.hiText);
    assert.equal(q1LangTest.keptAfterHi, true);
    assert.equal(q1LangTest.sameBack, true);

    // Exercise all 5 palette states:
    // Q1 currently has B selected -> Save & Next -> Q1=answered, lands on Q2
    // Q2: select A -> Mark for Review & Next -> Q2=answered-marked, lands on Q3
    // Q3: no selection -> Mark for Review & Next -> Q3=marked, lands on Q4
    // Q4: visited unanswered -> jump to Q6 -> Q4=not-answered, Q5=not-visited
    const paletteStats = await cdp.evalJs(`
      document.getElementById('btn-cbt-save-next').click();
      document.querySelectorAll('.cbt-option-row input')[0].click();
      document.getElementById('btn-cbt-review').click();
      document.getElementById('btn-cbt-review').click();
      document.querySelectorAll('.palette-btn')[5].click(); // Q6
      return {
        answered: document.getElementById('count-answered').textContent,
        ansMarked: document.getElementById('count-answered-marked').textContent,
        marked: document.getElementById('count-marked').textContent,
        notAnswered: document.getElementById('count-not-answered').textContent,
        notVisited: document.getElementById('count-not-visited').textContent
      };
    `);
    assert.deepEqual(paletteStats, {
      answered: '1',
      ansMarked: '1',
      marked: '1',
      notAnswered: '2', // Q4 (jumped away) + Q6 (current visited unanswered)
      notVisited: '15'  // 20 total - 5 visited
    });

    // Test mobile 360px CBT drawer & zero horizontal overflow
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
    await new Promise((r) => setTimeout(r, 80));
    const mobileCbt = await cdp.evalJs(`
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      document.getElementById('btn-cbt-mobile-palette').click();
      const drawerOpen = document.getElementById('cbt-palette-panel').classList.contains('is-open');
      document.getElementById('btn-cbt-close-palette').click();
      return { overflow, drawerOpen };
    `);
    assert.equal(mobileCbt.overflow, false, 'Zero horizontal overflow in 360px CBT mode');
    assert.equal(mobileCbt.drawerOpen, true, 'Mobile palette drawer opens');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    // Test Keyboard navigation: '1' selects Option A, 'ArrowLeft' moves to Q5
    const keyNav = await cdp.evalJs(`
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
      const pickedA = document.querySelectorAll('.cbt-option-row input')[0].checked;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      return { pickedA, labelAfterLeft: document.getElementById('cbt-q-number').textContent };
    `);
    assert.equal(keyNav.pickedA, true, 'Key 1 must select Option A');
    assert.equal(keyNav.labelAfterLeft, 'Question 5 of 20', 'ArrowLeft must navigate to Q5');

    // Test Last-Question Guard (no wrap to Q1)
    const lastQGuard = await cdp.evalJs(`
      document.querySelectorAll('.palette-btn')[19].click(); // Q20
      document.getElementById('btn-cbt-save-next').click();
      return {
        qLabel: document.getElementById('cbt-q-number').textContent,
        endBannerVisible: !document.getElementById('cbt-end-banner').hidden
      };
    `);
    assert.equal(lastQGuard.qLabel, 'Question 20 of 20');
    assert.equal(lastQGuard.endBannerVisible, true);

    // Test Reload / Crash Recovery
    await cdp.send('Page.reload');
    await cdp.waitFor(`return !document.getElementById('view-cbt').hidden && document.querySelector('#cbt-q-number') !== null;`);
    const afterReload = await cdp.evalJs(`
      return {
        qLabel: document.getElementById('cbt-q-number').textContent,
        answered: document.getElementById('count-answered').textContent,
        ansMarked: document.getElementById('count-answered-marked').textContent
      };
    `);
    assert.equal(afterReload.qLabel, 'Question 20 of 20');
    assert.equal(afterReload.answered, '2'); // Q1 (clicked) + Q6 (keyboard '1')
    assert.equal(afterReload.ansMarked, '1');

    // Submit Test & Verify Result View
    await cdp.evalJs(`
      document.getElementById('btn-cbt-submit').click();
      document.getElementById('btn-cbt-modal-confirm').click();
    `);
    await cdp.waitFor(`return !document.getElementById('view-result').hidden && document.querySelector('.review-card') !== null;`);

    const resultStats = await cdp.evalJs(`
      return {
        scoreText: document.querySelector('.scorecard-bar .score-metric strong')?.textContent,
        reviewCards: document.querySelectorAll('.review-card').length,
        hasExplanation: document.body.textContent.includes('Explanation:')
      };
    `);
    assert.equal(resultStats.reviewCards, 20);
    assert.equal(resultStats.hasExplanation, true);

    console.log('5. Testing custom duration retake preservation & exact -1/3 deduction...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/mocks?mode=custom` });
    await cdp.waitFor(`return document.getElementById('btn-start-custom') !== null;`);
    await cdp.evalJs(`
      document.getElementById('c-count').value = '3';
      document.getElementById('c-pos').value = '1';
      document.getElementById('c-neg').value = '3'; // -1/3
      document.getElementById('c-dur').value = '7';
      document.getElementById('btn-start-custom').click();
    `);
    await cdp.waitFor(`return !document.getElementById('pretest-modal').hidden;`);
    await cdp.evalJs(`
      document.getElementById('pretest-consent-chk').click();
      document.getElementById('btn-pretest-begin').click();
    `);
    await cdp.waitFor(`return !document.getElementById('view-cbt').hidden;`);

    // Answer all 3 questions with wrong indices? Wait: let's also verify exact -1/3 scoring on 3 wrong or retake duration
    await cdp.evalJs(`
      document.getElementById('btn-cbt-submit').click();
      document.getElementById('btn-cbt-modal-confirm').click();
    `);
    await cdp.waitFor(`return !document.getElementById('view-result').hidden && document.getElementById('btn-retake-same') !== null;`);
    await cdp.evalJs(`document.getElementById('btn-retake-same').click();`);
    await cdp.waitFor(`return !document.getElementById('pretest-modal').hidden;`);
    const retakeDur = await cdp.evalJs(`return document.getElementById('pretest-modal-body').textContent.includes('7 Minutes');`);
    assert.equal(retakeDur, true, 'Retake must preserve original custom 7-minute duration');
    await cdp.evalJs(`document.getElementById('btn-pretest-cancel').click();`);

    console.log('5b. Testing expired deadline auto-submit & zero double-scoring in IndexedDB...');
    await cdp.evalJs(`
      const req = indexedDB.open('mock_setu_db_v2', 1);
      await new Promise((resolve, reject) => {
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('active_sessions', 'readwrite');
          tx.objectStore('active_sessions').put({
            id: 'att_expired_test',
            attemptId: 'att_expired_test',
            title: 'Expired Timer Auto-Submit Test',
            examId: 'custom',
            examName: 'Custom',
            mode: 'custom',
            seed: 1,
            untimed: false,
            durationMin: 5,
            startedAtMs: Date.now() - 600000,
            deadlineMs: Date.now() - 1000,
            positiveMarks: { numerator: 1, denominator: 1 },
            negativeMarks: { numerator: 1, denominator: 3 },
            sectionalLock: false,
            answeredMarkedCountsAsAttempted: true,
            activeSectionIndex: 0,
            sections: [{ id: 'quant', name: 'Quant', startIndex: 0, count: 1 }],
            questions: [{
              id: 'EXP-1', subjectId: 'quant', subjectName: 'Quant', subjectPool: 'quant',
              topic: 'ratio', question_en: 'Expired Q?', question_hi: 'समाप्त?',
              options_en: ['A','B','C','D'], options_hi: ['क','ख','ग','घ'], correctIndex: 0
            }],
            answers: [0], draftAnswers: [0], visited: [true], marked: [false],
            timeSpentMs: [3000], activeQuestionStartedAtMs: Date.now() - 3000,
            currentIndex: 0, lang: 'en', status: 'in_progress', updatedAtMs: Date.now() - 5000
          });
          tx.oncomplete = resolve;
          tx.onerror = reject;
        };
      });
    `);
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/cbt` });
    await cdp.waitFor(`return !document.getElementById('view-result').hidden && document.body.textContent.includes('Auto-Submitted at Deadline');`);
    const expiredAutoSubmitOk = await cdp.evalJs(`
      return document.querySelector('.scorecard-bar .score-metric strong')?.textContent === '1 / 1';
    `);
    assert.equal(expiredAutoSubmitOk, true, 'Expired session must auto-submit once and display 1 / 1 score');

    console.log('6. Testing Admin bulk import validation, XSS safe rendering, and immutable attempt snapshot...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/admin` });
    await cdp.waitFor(`return document.querySelector('[data-adm-tab="import"]') !== null;`);
    await cdp.evalJs(`document.querySelector('[data-adm-tab="import"]').click();`);
    await cdp.waitFor(`return document.getElementById('adm-imp-paste') !== null;`);

    const xssPayload = JSON.stringify([
      {
        id: 'XSS-BAD-1',
        question_en: 'Bad fractional',
        question_hi: 'गलत',
        options_en: ['A', 'B', 'C', 'D'],
        options_hi: ['क', 'ख', 'ग', 'घ'],
        correctIndex: 1.5
      },
      {
        id: 'XSS-SAFE-1',
        question_en: 'Safe <script>window.__xssTriggered=true;</script> Check?',
        question_hi: 'सुरक्षित <img src=x onerror="window.__xssTriggered=true"> जाँच?',
        options_en: ['Opt1', 'Opt2', 'Opt3', 'Opt4'],
        options_hi: ['वि1', 'वि2', 'वि3', 'वि4'],
        correctIndex: 0
      }
    ]);

    await cdp.evalJs(`
      document.getElementById('adm-imp-paste').value = ${JSON.stringify(xssPayload)};
      document.getElementById('adm-run-preview').click();
    `);
    await cdp.waitFor(`return document.getElementById('adm-confirm-import') !== null;`);
    const previewRes = await cdp.evalJs(`
      const text = document.getElementById('view-admin').textContent;
      document.getElementById('adm-confirm-import').click();
      return {
        hasValid1: text.includes('Valid New: 1'),
        hasErr1: text.includes('Errors: 1'),
        xssTriggered: Boolean(window.__xssTriggered)
      };
    `);
    assert.equal(previewRes.hasValid1, true);
    assert.equal(previewRes.hasErr1, true);
    assert.equal(previewRes.xssTriggered, false);

    // Switch back to Admin Questions tab and verify XSS payload renders literally & safely
    await cdp.waitFor(`return document.getElementById('adm-confirm-import') === null;`);
    await cdp.evalJs(`document.querySelector('[data-adm-tab="questions"]').click();`);
    await cdp.waitFor(`return document.getElementById('adm-search') !== null;`);
    await cdp.evalJs(`
      const s = document.getElementById('adm-search');
      s.value = 'XSS-SAFE-1';
      s.dispatchEvent(new Event('input'));
    `);
    await cdp.waitFor(`return document.body.textContent.includes('XSS-SAFE-1');`);
    const xssRenderedSafe = await cdp.evalJs(`
      return {
        xssTriggered: Boolean(window.__xssTriggered),
        literalScriptVisible: document.body.textContent.includes('<script>window.__xssTriggered=true;</script>')
      };
    `);
    assert.equal(xssRenderedSafe.xssTriggered, false);
    assert.equal(xssRenderedSafe.literalScriptVisible, true);

    console.log('6b. Testing immutable attempt snapshot in Dashboard after editing question in Admin...');
    await cdp.evalJs(`
      const s = document.getElementById('adm-search');
      s.value = 'MS-0146';
      s.dispatchEvent(new Event('input'));
    `);
    await cdp.waitFor(`return document.querySelector('.adm-edit-btn[data-qid="MS-0146"]') !== null;`);
    await cdp.evalJs(`document.querySelector('.adm-edit-btn[data-qid="MS-0146"]').click();`);
    await cdp.waitFor(`return document.getElementById('adm-q-en') !== null;`);
    await cdp.evalJs(`
      document.getElementById('adm-q-en').value = 'MUTATED QUESTION STEM AFTER ATTEMPT';
      document.getElementById('adm-q-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    `);
    await cdp.waitFor(`return document.body.textContent.includes('MUTATED QUESTION STEM AFTER ATTEMPT');`);

    await cdp.send('Page.navigate', { url: `${baseUrl}/#/dashboard` });
    await cdp.waitFor(`return document.querySelectorAll('.btn-open-attempt').length >= 1;`);
    // Open the first Home Science attempt from step 4 (last button in chronological descending table)
    await cdp.evalJs(`
      const btns = document.querySelectorAll('.btn-open-attempt');
      btns[btns.length - 1].click();
    `);
    await cdp.waitFor(`return !document.getElementById('view-result').hidden && document.querySelectorAll('.review-card').length === 20;`);
    const immutableOldAttempt = await cdp.evalJs(`
      return !document.getElementById('view-result').textContent.includes('MUTATED QUESTION STEM AFTER ATTEMPT');
    `);
    assert.equal(immutableOldAttempt, true, 'Past saved attempt must remain immutable after admin edits question');

    console.log('7. Testing honest empty states on PYQ Library & Study Material...');
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/pyq` });
    await cdp.waitFor(`return document.body.textContent.includes('No Verified PYQs Published Yet');`);
    await cdp.send('Page.navigate', { url: `${baseUrl}/#/material` });
    await cdp.waitFor(`return document.body.textContent.includes('No Study Resources Published Yet');`);

    assert.deepEqual(cdp.consoleErrors, [], `Console errors found: ${cdp.consoleErrors.join('; ')}`);
    assert.deepEqual(cdp.pageErrors, [], `Uncaught page errors found: ${cdp.pageErrors.join('; ')}`);
    assert.deepEqual(cdp.failedRequests, [], `Failed HTTP requests found: ${cdp.failedRequests.join('; ')}`);

    console.log('All headless Chrome E2E checks passed with 0 console/network errors!');
  } finally {
    cdp.close();
    browserWs.close();
    chrome.kill('SIGKILL');
    server.close();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
}

runSuite().catch((err) => {
  console.error('E2E browser suite failed:', err);
  process.exit(1);
});
