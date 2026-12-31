#!/usr/bin/env node
/**
 * Deploy gate for the everyday tools: Unclaimed Money Checklist (/unclaimed-money/) and Subscription Check (/subscriptions/). They promise to save and send
 * nothing, so both are used in a browser with a saved Blueprint plan on the device. Any storage, request, address change or change to that plan blocks the deploy.
 * Usage: node everyday-gate.mjs --root <site> --fixtures <dir>. A build without the pages passes only if the homepage links to neither.
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
import {spy} from './spy.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fx = arg('fixtures'), PAGES = ['unclaimed-money/', 'subscriptions/'], results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} everyday gate checks passed`); process.exit(bad ? 1 : 0); };
const home = readFileSync(join(root, 'index.html'), 'utf8'), have = PAGES.filter((p) => existsSync(join(root, p, 'index.html')));
if (!have.length) { check('the everyday tools are not in this build, and nothing links to them', PAGES.every((p) => !home.includes(`href="${p}"`))); done(); }
check('both pages are in the build, each listed once on the homepage', have.length === 2 && PAGES.every((p) => home.split(`href="${p}"`).length === 2));
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
for (const p of have) { const h = readFileSync(join(root, p, 'index.html'), 'utf8'); check(`${p} keeps the content security policy, no inline script or style`, h.includes(`content="${CSP}"`) && !/<script(?![^>]*\bsrc=)[^>]*>/.test(h) && !/\sstyle="|<style/.test(h)); }
check('the checklist runs no script at all', !readFileSync(join(root, PAGES[0], 'index.html'), 'utf8').includes('<script'));
const named = readFileSync(join(root, 'subscriptions/app.js'), 'utf8').match(/localStorage|sessionStorage|indexedDB|\.cookie\b|cookieStore|serviceWorker|\bcaches\b|sendBeacon|XMLHttpRequest|\bfetch\(|teb-|location\.(href|hash|search|assign|replace)|pushState|replaceState|analytics\./g);
check('code names no storage, request or address API', !named, [...new Set(named ?? [])].join(', '));
const saved = fx ? JSON.parse(readFileSync(join(fx, readdirSync(fx).filter((f) => f.endsWith('.json')).sort().at(-1)), 'utf8')).storage : {'teb-blueprint-v2': '{"someone":"plan"}'};
const srv = await serve(root), browser = await chromium.launch();
const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'}), p = await ctx.newPage(), snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
try {
  p.setDefaultTimeout(10_000);
  await p.goto(`${srv.origin}privacy/`); await p.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved);
  const before = await snap(), requests = [], errors = [];
  p.on('request', (r) => requests.push([r.method(), r.url()])); p.on('pageerror', (e) => errors.push(String(e))); await p.addInitScript(spy);
  for (const page of PAGES) {
    const at = srv.origin + page; await p.goto(at); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(50); const loaded = requests.length;
    if (page === PAGES[0]) for (const el of await p.locator('.ticks input').all()) await el.check();
    else {
      await p.click('#example'); check('the example adds up', (await p.textContent('#year')) === '$995.00' && (await p.textContent('#free-year')) === '$260.00');
      await p.click('[data-add="Gym"]'); await p.keyboard.type('20'); for (const el of await p.locator('#rows select').all()) await el.selectOption({index: 1});
      for (const el of await p.locator('#rows input[value=cancel]').all()) await el.check({force: true}); await p.click('#add'); await p.click('#clear');
    }
    await p.waitForTimeout(100); const log = [...new Set(await p.evaluate(() => window.__log))];
    check(`${page} uses no storage and no way to send (observed)`, !log.length, log.join(', '));
    check(`${page} requests nothing after it has loaded; address never changes`, requests.length === loaded && p.url() === at, JSON.stringify(requests.slice(loaded)));
  }
  check('only this site\'s files were requested, no cookies, no errors', requests.every(([m, u]) => m === 'GET' && u.startsWith(srv.origin) && !u.includes('?')) && !(await ctx.cookies()).length && !errors.length, errors.join(' | '));
  await p.goto(`${srv.origin}privacy/`); check('saved Blueprint data is byte-identical', before === await snap());
} catch (e) { check('completes', false, String(e).split('\n')[0]); }
await browser.close(); srv.close(); done();
