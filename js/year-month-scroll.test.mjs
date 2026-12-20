import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'google-chrome',
  'google-chrome-stable',
  'chromium',
  'chromium-browser',
].filter(Boolean);

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
    server.on('error', reject);
  });
}

async function waitForHttp(url, attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('server did not start: ' + url);
}

async function waitForChrome(port, attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      const json = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl;
    } catch {}
    await sleep(100);
  }
  throw new Error('Chrome DevTools did not start');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const pending = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) pending.reject(new Error(JSON.stringify(msg.error)));
        else pending.resolve(msg.result);
      }
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  return new CDP(ws);
}

async function evaluate(cdp, sessionId, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId);
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'evaluate failed');
  }
  return result.result.value;
}

function chromeBinary() {
  for (const candidate of CHROME_CANDIDATES) {
    if (candidate.includes('/') || candidate.includes('\\')) return candidate;
    const found = spawnSync('which', [candidate], { encoding: 'utf8' });
    if (found.status === 0 && found.stdout.trim()) return found.stdout.trim();
  }
  throw new Error('Chrome is required for the Year Journal month scroll test');
}

async function withYearPage(viewport, run) {
  const httpPort = await freePort();
  const debugPort = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(httpPort), '--bind', '127.0.0.1'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const chrome = spawn(chromeBinary(), [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=/tmp/year-month-scroll-${debugPort}`,
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    await waitForHttp(`http://127.0.0.1:${httpPort}/year.html?preview=1`);
    const browser = await connect(await waitForChrome(debugPort));
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
    await browser.send('Page.enable', {}, sessionId);
    await browser.send('Runtime.enable', {}, sessionId);
    await browser.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 1,
      mobile: viewport.mobile,
    }, sessionId);
    await browser.send('Page.navigate', {
      url: `http://127.0.0.1:${httpPort}/year.html?preview=1`,
    }, sessionId);
    await sleep(1200);
    await run({ browser, sessionId });
    await browser.send('Target.closeTarget', { targetId });
  } finally {
    chrome.kill('SIGTERM');
    server.kill('SIGTERM');
  }
}

async function clickDecemberAfterScroll(viewport) {
  let snapshot;
  await withYearPage(viewport, async ({ browser, sessionId }) => {
    snapshot = await evaluate(browser, sessionId, `(() => {
      const scroller = document.getElementById('yearScroll');
      const december = document.querySelector('[data-toggle-month="12"]');
      if (!scroller || !december) {
        return { error: 'Step 1 events calendar is missing', text: document.body.innerText.slice(0, 240) };
      }
      scroller.scrollTop = scroller.scrollHeight;
      if (document.documentElement.scrollHeight > window.innerHeight + 1) window.scrollTo(0, 240);
      const before = {
        windowY: window.scrollY,
        scrollerTop: scroller.scrollTop,
        decemberTop: Math.round(december.getBoundingClientRect().top),
      };
      december.click();
      const afterScroller = document.getElementById('yearScroll');
      const row = document.querySelector('.month-row[data-month="12"]');
      return {
        before,
        after: {
          windowY: window.scrollY,
          scrollerTop: afterScroller ? afterScroller.scrollTop : null,
          decemberOpen: !!(row && row.classList.contains('open')),
        },
      };
    })()`);
    await sleep(250);
    const settled = await evaluate(browser, sessionId, `(() => {
      const scroller = document.getElementById('yearScroll');
      return {
        windowY: window.scrollY,
        scrollerTop: scroller ? scroller.scrollTop : null,
      };
    })()`);
    snapshot.settled = settled;
  });
  return snapshot;
}

for (const viewport of [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'mobile', width: 375, height: 812, mobile: true },
]) {
  test(`clicking December on Step 1 keeps scroll position on ${viewport.name}`, async () => {
    const result = await clickDecemberAfterScroll(viewport);
    assert.equal(result.error, undefined, result.error + ': ' + (result.text || ''));
    assert.equal(result.after.decemberOpen, true);
    assert.ok(result.before.scrollerTop > 0, 'expected Step 1 to scroll down before clicking December');
    assert.equal(result.after.windowY, result.before.windowY);
    assert.equal(result.settled.windowY, result.before.windowY);
    if (result.before.windowY > 0) {
      assert.notEqual(result.after.windowY, 0);
      assert.notEqual(result.settled.windowY, 0);
    }
    assert.equal(result.after.scrollerTop, result.before.scrollerTop);
    assert.equal(result.settled.scrollerTop, result.before.scrollerTop);
    assert.notEqual(result.after.scrollerTop, 0);
    assert.notEqual(result.settled.scrollerTop, 0);
  });
}
