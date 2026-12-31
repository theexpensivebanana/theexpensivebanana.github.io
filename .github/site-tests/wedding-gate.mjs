#!/usr/bin/env node
/**
 * Deploy gate for Wedding vs. Your Future (/money-together/wedding/). It promises to save and send nothing, so the gate uses it end to end in a browser
 * with a saved Blueprint plan on the device. Any storage, request, address change or change to that plan blocks the deploy.
 * Usage: node wedding-gate.mjs --root <site> --fixtures <dir>. A build without the page passes only if nothing links to it.
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
import {spy} from './spy.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fx = arg('fixtures'), PAGE = 'money-together/wedding/', results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} wedding gate checks passed`); process.exit(bad ? 1 : 0); };
const hubFile = join(root, 'money-together/index.html'), hub = existsSync(hubFile) ? readFileSync(hubFile, 'utf8') : '';
if (!existsSync(join(root, PAGE, 'index.html'))) { check('the wedding calculator is not in this build, and nothing links to it', !existsSync(join(root, PAGE)) && !hub.includes('href="wedding/"')); done(); }
const html = readFileSync(join(root, PAGE, 'index.html'), 'utf8'), js = readFileSync(join(root, PAGE, 'app.js'), 'utf8');
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
check('keeps the site\'s content security policy', html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
check('no inline script or style', !/<script(?![^>]*\bsrc=)[^>]*>/.test(html) && !/\sstyle="/.test(html) && !/<style/.test(html));
check('the hub lists it once, and it links back to the hub', hub.split('href="wedding/"').length === 2 && html.includes('class="back" href="../"'));
const named = js.match(/localStorage|sessionStorage|indexedDB|\.cookie\b|cookieStore|serviceWorker|\bcaches\b|sendBeacon|XMLHttpRequest|\bfetch\(|teb-|location\.(href|hash|search|assign|replace)|pushState|replaceState|analytics\./g);
check('code names no storage, request or address API', !named, [...new Set(named ?? [])].join(', '));
const saved = fx ? JSON.parse(readFileSync(join(fx, readdirSync(fx).filter((f) => f.endsWith('.json')).sort().at(-1)), 'utf8')).storage : {'teb-blueprint-v2': '{"someone":"plan"}'};
const srv = await serve(root), browser = await chromium.launch(), at = srv.origin + PAGE;
const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'}), p = await ctx.newPage(), snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
try {
  p.setDefaultTimeout(10_000);
  await p.goto(`${srv.origin}privacy/`); await p.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved);
  const before = await snap(), requests = [], errors = [];
  p.on('request', (r) => requests.push([r.method(), r.url()])); p.on('pageerror', (e) => errors.push(String(e)));
  await p.addInitScript(spy); await p.goto(at); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(50);
  const loaded = requests.length;
  await p.click('#example');
  check('the example compares two budgets', /\$35,000/.test(await p.locator('main').innerText()) && /\$15,000/.test(await p.locator('main').innerText()));
  await p.locator('main details').evaluateAll((all) => all.forEach((d) => { d.open = true; }));
  for (const el of await p.locator('main input:visible').all()) { const t = await el.getAttribute('type'); if (t === 'radio' || t === 'checkbox') await el.check({force: true}); else if (await el.isEditable()) { await el.fill('4321'); await el.blur(); } }
  for (const el of await p.locator('main select:visible').all()) await el.selectOption({index: 1});
  await p.locator('main button').filter({hasText: /^Copy/}).first().click({force: true});
  await p.waitForTimeout(100);
  const log = [...new Set(await p.evaluate(() => window.__log))], url = p.url(), sent = requests.slice(loaded);
  check('uses no storage and no way to send, start to finish (observed)', log.length === 0, log.join(', '));
  check('requests nothing after it has loaded, and only this site\'s files before (observed)', !sent.length && requests.every(([m, u]) => m === 'GET' && u.startsWith(srv.origin) && !u.includes('?')), JSON.stringify(sent));
  check('page address never changes, no cookies, no errors', url === at && !(await ctx.cookies()).length && !errors.length, `${url} ${errors.join(' | ')}`);
  await p.goto(`${srv.origin}privacy/`); check('saved Blueprint data is byte-identical', before === await snap());
} catch (e) { check('completes', false, String(e).split('\n')[0]); }
await browser.close(); srv.close(); done();
