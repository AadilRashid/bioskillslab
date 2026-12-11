// BioSkills Lab smoke test.
// Run from the website folder:  node tools/smoke.mjs [--base http://localhost:8097]
// Without --base it starts `python -m http.server` on a free port. It loads every route by hash,
// then checks deep links, refresh, Back/Forward, the retry card, search, the course selector,
// the quiz and the mobile drawer. One line per check, 15 s limit per check, exit code 1 on failure.
//
// Why the first version looked hung: it printed nothing per route and opened a new page per route,
// so a slow machine showed only "Loading every route..." for minutes. This one prints each route as it
// finishes, reuses one page for the in-app route pass, and cannot wait longer than LIMIT on any step.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PW_FALLBACK = 'C:\\Users\\user\\AppData\\Local\\Temp\\kiro_pw\\node_modules\\playwright-core';
const LIMIT = 15000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
const failures = [];
function withTimeout(p, ms, label) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timed out after ${ms} ms (${label})`)), ms); });
  return Promise.race([p, timeout]).finally(() => clearTimeout(t));
}
function report(ok, name, detail, ms) {
  if (ok) passed++; else { failed++; failures.push(`${name}: ${detail}`); }
  console.log(`${ok ? 'PASS' : 'FAIL'} ${String(name).padEnd(26)} ${String(ms).padStart(5)} ms  ${detail || ''}`);
}
async function check(name, fn, errs) {
  const t0 = Date.now();
  const e0 = errs ? errs.length : 0;
  try {
    const detail = await withTimeout(fn(), LIMIT, name);
    if (errs) { await sleep(120); const fresh = errs.slice(e0); if (fresh.length) throw new Error(fresh.join(' | ').slice(0, 300)); }
    report(true, name, detail || '', Date.now() - t0);
  } catch (e) {
    report(false, name, String(e.message || e).split('\n')[0], Date.now() - t0);
  }
}

async function loadChromium() {
  try {
    const mod = await import('playwright-core');
    const c = mod.chromium || (mod.default && mod.default.chromium);
    if (c) return c;
  } catch (_) { /* fall through */ }
  return createRequire(import.meta.url)(PW_FALLBACK).chromium;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

async function startServer() {
  const port = await freePort();
  for (const exe of ['python', 'py', 'python3']) {
    const child = spawn(exe, ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: siteRoot, stdio: 'ignore', windowsHide: true });
    let spawnError = false;
    child.once('error', () => { spawnError = true; });
    for (let i = 0; i < 40 && !spawnError; i++) {
      await sleep(250);
      try { const r = await fetch(`http://127.0.0.1:${port}/index.html`); if (r.ok) return { child, base: `http://127.0.0.1:${port}` }; } catch (_) { /* not up yet */ }
    }
    try { child.kill(); } catch (_) { /* ignore */ }
  }
  throw new Error('could not start python -m http.server');
}

function readRouteIds() {
  const html = fs.readFileSync(path.join(siteRoot, 'index.html'), 'utf8');
  const ids = [];
  for (const m of html.matchAll(/data-page="([^"]+)"/g)) if (!ids.includes(m[1])) ids.push(m[1]);
  for (const extra of ['cert-ABCD1234', 'no-such-page']) if (!ids.includes(extra)) ids.push(extra);
  return ids;
}
const hashFor = (id) => (id === 'home' ? '#/' : /^course-/.test(id) ? '#/course/' + id.slice(7) : '#/' + id);

// Errors that do not come from our code: fonts, CDNs and the PHP backend (mocked as 503) on a static server.
function watch(page, base, bucket) {
  page.on('pageerror', (e) => bucket.push(`pageerror: ${(e && e.message) || e}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const url = (msg.location() && msg.location().url) || '';
    const text = msg.text();
    if (/\/api\//.test(url) || /^Failed to load resource/.test(text)) return;
    bucket.push(`console.error: ${text.slice(0, 200)}`);
  });
  page.on('response', (r) => {
    const u = r.url();
    if (u.startsWith(base) && r.status() >= 400 && !/\/api\/|favicon/.test(u)) bucket.push(`HTTP ${r.status()} ${u.slice(base.length)}`);
  });
}

async function newContext(browser, base, viewport) {
  const ctx = await browser.newContext({ viewport });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (!/^https?:/.test(u)) return route.continue();
    const url = new URL(u);
    if (url.origin === base && url.pathname.startsWith('/api/')) {
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"backend not running in smoke test"}' });
    }
    if (url.origin !== base) return route.abort(); // fonts and CDNs: fail fast
    return route.continue();
  });
  return ctx;
}

const waitRoute = (page, id, want = 'ready') => page.waitForFunction(([rid, st]) => {
  const c = document.getElementById('content');
  return !!c && c.getAttribute('data-route') === rid && c.getAttribute('data-status') === st;
}, [id, want], { timeout: LIMIT - 1500, polling: 100 });

async function routeInfo(page) {
  return page.evaluate(() => {
    const c = document.getElementById('content');
    const h = c.querySelector('h1, h2');
    return {
      len: c.innerText.trim().length,
      heading: h ? h.textContent.replace(/\s+/g, ' ').trim() : '',
      title: document.title,
      announced: ((document.getElementById('routeAnnouncer') || {}).textContent || '').trim(),
    };
  });
}

async function main() {
  const chromium = await loadChromium();
  const baseArg = process.argv.indexOf('--base') > -1 ? process.argv[process.argv.indexOf('--base') + 1] : process.env.SMOKE_BASE;
  let server = null;
  let base;
  if (baseArg) base = baseArg.replace(/\/+$/, '');
  else { server = await startServer(); base = server.base; }
  const ids = readRouteIds();
  console.log(`Server: ${base}  Routes: ${ids.length}`);
  const launch = { headless: true };
  if (fs.existsSync(EDGE)) launch.executablePath = EDGE;
  const browser = await chromium.launch(launch);
  let routePass = 0;
  let routeFail = 0;
  try {
    const ctx = await newContext(browser, base, { width: 1280, height: 900 });
    const errs = [];
    const page = await ctx.newPage();
    watch(page, base, errs);

    console.log('--- every route, by hash ---');
    await check('boot (home)', async () => {
      await page.goto(`${base}/index.html#/`, { waitUntil: 'domcontentloaded', timeout: LIMIT - 1500 });
      await waitRoute(page, 'home');
      const i = await routeInfo(page);
      if (i.len < 100) throw new Error('home is almost empty');
      return i.heading;
    }, errs);
    for (const id of ids) {
      const want = id === 'no-such-page' ? 'notfound' : 'ready';
      const before = failed;
      await check(`route ${id}`, async () => {
        await page.evaluate((h) => { location.hash = h; }, hashFor(id));
        await waitRoute(page, id, want);
        const i = await routeInfo(page);
        if (i.len < 15) throw new Error('empty #content');
        if (!i.title) throw new Error('empty document.title');
        if (!i.announced) throw new Error('route announcer is empty');
        if (!i.heading && !/^cert-/.test(id)) throw new Error('no h1/h2');
        if (want === 'notfound' && !/not found/i.test(i.heading)) throw new Error(`unknown id did not show a friendly card (heading "${i.heading}")`);
        return i.heading.slice(0, 60);
      }, errs);
      if (failed > before) routeFail++; else routePass++;
    }

    console.log('--- navigation ---');
    await check('back/forward', async () => {
      await page.evaluate(() => { location.hash = '#/ch1'; }); await waitRoute(page, 'ch1');
      await page.evaluate(() => { location.hash = '#/ch2'; }); await waitRoute(page, 'ch2');
      await page.goBack(); await waitRoute(page, 'ch1');
      await page.goForward(); await waitRoute(page, 'ch2');
    }, errs);
    await check('refresh on a deep link', async () => {
      await page.evaluate(() => { location.hash = '#/stat3'; }); await waitRoute(page, 'stat3');
      await page.reload({ waitUntil: 'domcontentloaded' }); await waitRoute(page, 'stat3');
    }, errs);
    for (const [name, hash, id] of [['deep link course/aiml', '#/course/aiml', 'course-aiml'], ['deep link verify/CODE', '#/verify/ABCDEF12', 'verify'], ['legacy #verify/CODE', '#verify/ABCDEF12', 'verify'], ['deep link cert', '#/cert-ABCD1234', 'cert-ABCD1234'], ['deep link aiml3', '#/aiml3', 'aiml3']]) {
      const p = await ctx.newPage();
      const e = [];
      watch(p, base, e);
      await check(name, async () => {
        await p.goto(`${base}/index.html${hash}`, { waitUntil: 'domcontentloaded', timeout: LIMIT - 1500 });
        await waitRoute(p, id);
        const v = await p.evaluate(() => (document.getElementById('verifyInput') || {}).value || '');
        if (id === 'verify' && v !== 'ABCDEF12') throw new Error(`verify input holds "${v}"`);
      }, e);
      await p.close();
    }
    await check('network failure shows retry', async () => {
      const p = await ctx.newPage();
      try {
        await p.route('**/chapters/ch3.html', (r) => r.abort());
        await p.goto(`${base}/index.html#/ch3`, { waitUntil: 'domcontentloaded', timeout: LIMIT - 1500 });
        await waitRoute(p, 'ch3', 'error');
        if (!(await p.locator('#content button', { hasText: 'Try again' }).count())) throw new Error('no Try again button');
        await p.unroute('**/chapters/ch3.html');
        await p.click('#content button:has-text("Try again")');
        await waitRoute(p, 'ch3');
      } finally { await p.close(); }
    });

    console.log('--- interaction ---');
    await check('tabs and quiz feedback', async () => {
      await page.evaluate(() => { location.hash = '#/ch1'; }); await waitRoute(page, 'ch1');
      await page.click('.tab-btn[data-tab="quiz"]');
      const opt = page.locator('#content .quiz-question .quiz-option').first();
      await opt.waitFor({ state: 'visible', timeout: 6000 });
      await opt.click();
      await page.waitForFunction(() => { const q = document.querySelector('#content .quiz-question'); return q && q.querySelectorAll('.quiz-option.correct, .quiz-option.wrong, .quiz-option.disabled, .quiz-explanation.show').length > 0; }, null, { timeout: 4000 });
    }, errs);
    await check('book card on a lesson', async () => {
      const n = await page.evaluate(() => document.querySelectorAll('#content .book-card').length);
      if (n !== 1) throw new Error(`expected exactly 1 book card, found ${n}`);
      const href = await page.getAttribute('#content .book-card a', 'href');
      if (!/B0HC7P65QM/.test(href)) throw new Error('wrong book link');
    }, errs);
    await check('search: Ctrl+K, filter, Enter', async () => {
      await page.keyboard.press('Control+k');
      await page.waitForSelector('#searchModal:not([hidden]) #searchInput', { timeout: 4000 });
      await page.keyboard.type('stat5');
      await page.keyboard.press('Enter');
      await waitRoute(page, 'stat5');
    }, errs);
    await check('search: Esc closes', async () => {
      await page.keyboard.press('Control+k');
      await page.waitForSelector('#searchModal:not([hidden])', { timeout: 4000 });
      await page.keyboard.press('Escape');
      await page.waitForSelector('#searchModal[hidden]', { state: 'attached', timeout: 4000 });
    }, errs);
    await check('course selector', async () => {
      await page.selectOption('#courseSelector', 'aiml');
      await waitRoute(page, 'course-aiml');
      if (!(await page.isVisible('#nav-aiml'))) throw new Error('#nav-aiml is hidden');
      if (await page.isVisible('#nav-bioinfo')) throw new Error('#nav-bioinfo is still visible');
    }, errs);
    await check('certificate recovery by ID', async () => {
      const p = await ctx.newPage();
      try {
        await p.route('**/api/verify_cert.php*', (route) => route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ valid: true, display_name: 'Test Learner', course: 'bioinfo', score: 90, issued_at: '2026-12-01 00:00:00' }),
        }));
        await p.goto(`${base}/index.html#/verify/ABCDEF12`, { waitUntil: 'domcontentloaded' });
        await waitRoute(p, 'verify');
        await p.waitForSelector('#verifyResult a[href="#/cert-ABCDEF12"]', { state: 'visible', timeout: LIMIT - 1500 });
        await p.click('#verifyResult a[href="#/cert-ABCDEF12"]');
        await waitRoute(p, 'cert-ABCDEF12');
        await p.waitForFunction(() => {
          const content = document.getElementById('certContent');
          return content && content.style.display === 'block' && document.getElementById('certName').textContent === 'Test Learner';
        }, null, { timeout: LIMIT - 1500 });
        if (!(await p.locator('#certPDF').isVisible())) throw new Error('certificate is not available to print');
      } finally { await p.close(); }
    }, errs);
    await check('theme toggle', async () => {
      const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await page.click('#themeToggle');
      const after = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      if (before === after) throw new Error('data-theme did not change');
      await page.click('#themeToggle');
    }, errs);
    await check('auth modal: open, focus, Esc', async () => {
      await page.evaluate(() => { location.hash = '#/exam'; }); await waitRoute(page, 'exam');
      await page.click('#content button:has-text("Login")');
      await page.waitForSelector('#auth-user', { state: 'visible', timeout: 4000 });
      const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
      if (focused !== 'auth-user') throw new Error(`focus is on "${focused}", not the username field`);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('authModal').style.display === 'none', null, { timeout: 3000 });
    }, errs);
    await ctx.close();

    console.log('--- mobile 390x844 ---');
    const mctx = await newContext(browser, base, { width: 390, height: 844 });
    const mpage = await mctx.newPage();
    const merrs = [];
    watch(mpage, base, merrs);
    await mpage.goto(`${base}/index.html#/`, { waitUntil: 'domcontentloaded' });
    await waitRoute(mpage, 'home');
    const isOpen = () => mpage.evaluate(() => document.getElementById('sidebar').classList.contains('open'));
    await check('menu opens (class + aria-expanded)', async () => {
      await mpage.click('#menuBtn');
      await mpage.waitForFunction(() => document.getElementById('sidebar').classList.contains('open'), null, { timeout: 3000 });
      const ex = await mpage.getAttribute('#menuBtn', 'aria-expanded');
      if (ex !== 'true') throw new Error(`aria-expanded is ${ex}`);
    }, merrs);
    await check('menu closes on route change', async () => {
      await mpage.click('#sidebarNav a[data-page="ch1"]');
      await waitRoute(mpage, 'ch1');
      if (await isOpen()) throw new Error('drawer still open');
    }, merrs);
    await check('menu closes on Esc', async () => {
      await mpage.click('#menuBtn');
      await mpage.waitForFunction(() => document.getElementById('sidebar').classList.contains('open'), null, { timeout: 3000 });
      await mpage.keyboard.press('Escape');
      await sleep(300);
      if (await isOpen()) throw new Error('drawer still open after Esc');
    }, merrs);
    await check('menu closes on backdrop click', async () => {
      await mpage.click('#menuBtn');
      await mpage.waitForFunction(() => document.getElementById('sidebar').classList.contains('open'), null, { timeout: 3000 });
      await sleep(400);
      await mpage.mouse.click(386, 500);
      await sleep(300);
      if (await isOpen()) throw new Error('drawer still open after backdrop click');
    }, merrs);
    await mctx.close();
    console.log(`\nRoutes passed: ${routePass}, failed: ${routeFail} (of ${ids.length})`);
  } finally {
    await Promise.race([browser.close().catch(() => {}), sleep(4000)]); // Edge can take 15 s+ to exit
    if (server) { try { server.child.kill(); } catch (_) { /* ignore */ } }
  }
  console.log('\n==== SMOKE RESULT ====');
  console.log(`checks passed: ${passed}, failed: ${failed}`);
  failures.forEach((f) => console.log(`FAIL ${f}`));
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('smoke test crashed:', e); process.exit(2); });
