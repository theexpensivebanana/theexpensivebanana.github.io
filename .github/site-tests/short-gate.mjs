#!/usr/bin/env node
/**
 * Deploy gate for the short addresses (/car, /home, /debt, /family, /money). Each must open the real page, with and without JavaScript, and must
 * hold no script, store nothing, send nothing, and leave a saved Savings Blueprint plan exactly as it was. They never appear in the sitemap.
 * Usage: node short-gate.mjs --root <site> --fixtures <dir>. A build without them passes.
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fx = arg('fixtures'), results = [];
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} short address checks passed`); process.exit(bad ? 1 : 0); };
const LINKS = {car: 'car-costs/', home: 'money-together/home/', debt: 'debt-payoff/', family: 'money-together/family/', money: 'money-together/'};
if (!existsSync(join(root, 'car/index.html'))) { check('no short addresses in this build', Object.keys(LINKS).every((k) => !existsSync(join(root, k)))); done(); }
const map = readFileSync(join(root, 'sitemap.xml'), 'utf8'), files = readdirSync(root).filter((f) => /^google[0-9a-f]+\.html$/.test(f));
check('Google’s ownership file is one plain line, with no script', files.length === 1 && readFileSync(join(root, files[0]), 'utf8') === `google-site-verification: ${files[0]}`);
const srv = await serve(root), browser = await chromium.launch(), plan = readdirSync(fx).filter((f) => /^v.*-3-ticked\.json$/.test(f)).sort().at(-1), saved = JSON.parse(readFileSync(join(fx, plan), 'utf8')).storage;
try {
  for (const js of [true, false]) {
    const c = await browser.newContext({viewport: {width: 390, height: 844}, javaScriptEnabled: js}), p = await c.newPage(), out = [];
    p.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && (u.origin !== new URL(srv.origin).origin || r.method() !== 'GET')) out.push(r.url()); });
    for (const [from, to] of Object.entries(LINKS)) {
      if (js) { const h = readFileSync(join(root, from, 'index.html'), 'utf8'); check(`/${from} is a plain, unlisted page to ${to}`, !/<script|onclick|http-equiv="set-cookie/i.test(h) && h.includes('name="robots" content="noindex"') && h.includes(`url=../${to}"`) && !map.includes(`.com/${from}/<`) && existsSync(join(root, to, 'index.html'))); }
      for (const typed of [from, `${from}/`]) { await p.goto(srv.origin + typed.replace(/\/?$/, '/')); await p.waitForURL((u) => u.pathname === `/${to}`, {timeout: 8000}).catch(() => {}); check(`/${typed} opens /${to}${js ? '' : ' without JavaScript'}`, new URL(p.url()).pathname === `/${to}`, p.url()); }
    }
    check(`nothing was sent and no cookie was set${js ? '' : ' without JavaScript'}`, !out.length && !(await c.cookies()).length, out[0]); await c.close();
  }
  const c = await browser.newContext(), p = await c.newPage(), snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  await p.goto(`${srv.origin}privacy/`); await p.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved); const before = await snap();
  for (const [from, to] of Object.entries(LINKS)) { await p.goto(`${srv.origin}${from}/`); await p.waitForURL((u) => u.pathname === `/${to}`); }
  check('a saved plan is byte for byte the same afterwards', before.length > 50 && before === await snap());
  await p.goto(`${srv.origin}privacy/`); await p.goto(`${srv.origin}car/`); await p.waitForURL('**/car-costs/'); await p.goBack(); await p.waitForTimeout(700); check('the back button leaves, without a loop', new URL(p.url()).pathname === '/privacy/', p.url()); await c.close();
} catch (e) { check('finished without crashing', false, String(e).slice(0, 300)); }
await browser.close(); srv.close(); done();
