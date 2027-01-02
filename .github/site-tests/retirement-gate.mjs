#!/usr/bin/env node
/**
 * Deploy gate for Life After Work (/retirement/): the hub, two guides and, if present, the monthly tool. They promise to save and send nothing, so each is used
 * in a browser with a saved Blueprint plan on the device. Any storage, request or change to that plan blocks the deploy; so does an address holding anything but a step number.
 * Usage: node retirement-gate.mjs --root <site> --fixtures <dir>. A build without the section passes only if nothing links to it.
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
import {spy} from './spy.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fx = arg('fixtures'), results = [];
const HUB = 'retirement/', LITTLE = `${HUB}little-or-nothing-saved/`, PARENT = `${HUB}helping-a-parent/`, MONTH = `${HUB}monthly-gap/`;
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} retirement gate checks passed`); process.exit(bad ? 1 : 0); };
const rd = (f) => readFileSync(join(root, f), 'utf8'), has = (p) => existsSync(join(root, p, 'index.html')), home = rd('index.html'), map = rd('sitemap.xml');
if (!has(HUB)) { check('Life After Work is not in this build, and nothing links to it', !existsSync(join(root, HUB)) && !home.includes('href="retirement/') && !map.includes('/retirement/')); done(); }
const month = has(MONTH), PAGES = [HUB, LITTLE, PARENT, ...(month ? [MONTH] : [])], hub = rd(`${HUB}index.html`);
check('the hub and both guides are in the build', has(LITTLE) && has(PARENT));
check('the homepage links each page once, and the sitemap lists them', PAGES.every((p) => home.split(`href="${p}"`).length === 2 && map.includes(`/${p}</loc>`)));
check('the monthly tool is linked only if it is in the build', hub.includes('href="monthly-gap/"') === month && home.includes(`href="${MONTH}"`) === month);
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
for (const p of PAGES) {
  const h = rd(`${p}index.html`), main = /<main[\s\S]*<\/main>/.exec(h)?.[0] ?? '';
  check(`${p} keeps the content security policy, no inline script or style, no preview text`, h.includes(`content="${CSP}"`) && !/<script(?![^>]*\bsrc=)[^>]*>/.test(h) && !/\sstyle="|<style/.test(h) && !/noindex|[Pp]review|\{\{/.test(h));
  check(`${p} footer names no survey benchmarks`, !h.includes('survey figures'));
  check(`${p} has no characters or pictures`, !!main && !/<(img|svg|picture|canvas|video)\b/.test(main));
}
if (month) { const h = rd(`${MONTH}index.html`) + rd(`${MONTH}app.js`) + rd(`${MONTH}style.css`); check('the savings calculator is not in this build (not approved for release)', !/data-step="8"|might take|gosave|retiresave/i.test(h)); }
const js = [`${LITTLE}page.js`, `${PARENT}page.js`, ...(month ? [`${MONTH}page.js`, `${MONTH}app.js`] : [])].map(rd).join('\n');
const named = js.match(/localStorage|sessionStorage|indexedDB|\.cookie\b|cookieStore|serviceWorker|\bcaches\b|sendBeacon|XMLHttpRequest|\bfetch\(|teb-|location\.(href|search|assign|replace)|pushState|replaceState|analytics\./g);
check('code names no storage, request or address API (the monthly tool may set its step)', !named, [...new Set(named ?? [])].join(', '));
const saved = fx ? JSON.parse(readFileSync(join(fx, readdirSync(fx).filter((f) => f.endsWith('.json')).sort().at(-1)), 'utf8')).storage : {'teb-blueprint-v2': '{"someone":"plan"}'};
const srv = await serve(root), browser = await chromium.launch();
const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'}), p = await ctx.newPage(), snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
try {
  p.setDefaultTimeout(10_000);
  await p.goto(`${srv.origin}privacy/`); await p.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved);
  const before = await snap(), requests = [], errors = [];
  p.on('request', (r) => requests.push([r.method(), r.url()])); p.on('pageerror', (e) => errors.push(String(e))); await p.addInitScript(spy); await p.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  for (const page of PAGES) {
    const at = srv.origin + page; await p.goto(at); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(50); const loaded = requests.length, urls = new Set([p.url()]);
    await p.locator('main details').evaluateAll((all) => all.forEach((d) => { d.open = true; }));
    if (page === LITTLE) { for (const el of await p.locator('.ticks input').all()) await el.check(); await p.click('[data-print]'); await p.click('button[type=reset]'); check('boxes clear, print works', !(await p.locator('.ticks input:checked').count()) && (await p.evaluate(() => window.__printed)) === 1); }
    if (page === PARENT) {
      for (const [i, w] of ['ss', 'ss', 'ss', 'ssi', 'ssi', 'ns'].entries()) { await p.locator('.check-which input').nth(i).check(); check(`benefit ${i + 1} shows its own answer`, (await p.locator('.which-out>div:visible').count()) === 1 && (await p.locator(`.which-out [data-w=${w}]`).isVisible())); }
      for (const el of await p.locator('main textarea').all()) await el.fill('Private words'); await p.click('[data-print]');
    }
    if (page === MONTH) {
      await p.click('#ex'); const t = await p.innerText('#out'); check('the example adds up', ['At least $3,650 a month', '$4,150 a month', '$1,980 a month', '$2,580 a month'].every((x) => t.includes(x))); urls.add(p.url());
      await p.click('#prev'); await p.click('#prev'); await p.click('[data-mode=quick]'); await p.fill('#total', '4321'); await p.click('#next'); await p.fill('#now', '58'); await p.check('input[name=work][value=stopped]'); await p.check('input[name=sswhen][value=none]');
      for (let i = 0; i < 5; i++) { await p.click('#next'); urls.add(p.url()); } check('unknowns are named, never zero', /So far, \$4,321 a month/.test(await p.innerText('#out')) && /Not included yet: /.test(await p.innerText('#out')));
      await p.goBack(); await p.waitForTimeout(100); urls.add(p.url());
    }
    await p.waitForTimeout(100); const log = [...new Set(await p.evaluate(() => window.__log))];
    check(`${page} uses no storage and no way to send (observed)`, !log.length, log.join(', '));
    check(`${page} requests nothing after it has loaded; the address holds no answers`, requests.length === loaded && [...urls].every((u) => (page === MONTH ? /^(#start|#step-\d)?$/.test(u.slice(at.length)) && u.startsWith(at) : u === at)), JSON.stringify([...requests.slice(loaded), ...urls]));
  }
  check('only this site\'s files were requested, no cookies, no errors', requests.every(([m, u]) => m === 'GET' && u.startsWith(srv.origin) && !u.includes('?')) && !(await ctx.cookies()).length && !errors.length, errors.join(' | '));
  await p.goto(`${srv.origin}privacy/`); check('saved Blueprint data is byte-identical', before === await snap());
} catch (e) { check('completes', false, String(e).split('\n')[0]); }
await browser.close(); srv.close(); done();
