#!/usr/bin/env node
/**
 * Uses the LIVE site like a visitor, in a real browser, right after a deployment (read-only: nothing is sent, and the saved plan is made up
 * and lives only in this test's browser). Every calculator's example must add up, every internal link must open, the worksheet must print on
 * 2 pages, and a saved Savings Blueprint plan with ticks must look the same before and after all of it, and the same as in the released files.
 * A page that isn't in <releaseRoot> is skipped. Usage: node live-tools.mjs <https://site | folder to serve> <releaseRoot> --fixtures <dir>
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {KEY, readDisplay, serve} from './lib.mjs';

const [where, repo] = process.argv.slice(2), fx = process.argv[process.argv.indexOf('--fixtures') + 1], results = [];
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const local = await serve(repo), other = /^https?:/.test(where) ? null : await serve(where), base = other ? other.origin : `${where.replace(/\/$/, '')}/`;
const browser = await chromium.launch(), phone = {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'};
const plan = readdirSync(fx).filter((f) => /^v.*-3-ticked\.json$/.test(f)).sort().at(-1), saved = JSON.parse(readFileSync(join(fx, plan), 'utf8')).storage;
const snap = (p) => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
const seeded = async (origin) => { const c = await browser.newContext(phone), p = await c.newPage(); p.setDefaultTimeout(15_000); await p.goto(`${origin}privacy/`); await p.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved); return {c, p}; };
const shown = async (p, origin) => { await p.goto(`${origin}blueprint/`); await p.waitForTimeout(600); return JSON.stringify(await readDisplay(p)); };
/** page, how to fill it, what must then be on it */
const sum = {'#take-0': '4000', '#take-1': '2000', '#m1': '3000'};
const TOOLS = [
  ['money-together/split/', sum, ['$2,500.00', '$500.00', '$2,000.00', '$1,000.00', '$1,500.00']],
  ['money-together/paycheck/', null, ['3 full months', '15 full months', '1 full month', '$1,600.00']],
  ['money-together/wedding/', null, ['$38,000', '$35,000', '$15,000', '$23,000']],
  ['debt-payoff/', null, ['$1,120.51', '$1,174.45', '$53.94']],
  ['car-costs/', null, ['$66,211 to $70,211', '$59,005 to $63,005', '$77,800']],
  ['subscriptions/', null, [/\$\d/]],
  ['money-together/home/', null, ['$41,000.00', '$50,000.00', '$2,738.79', '$1,661.21']],
];
try {
  const {c, p} = await seeded(base), before = await snap(p), sent = [], errors = [], host = new URL(base).host;
  p.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && (u.host !== host || r.method() !== 'GET')) sent.push(`${r.method()} ${r.url()}`); }); p.on('pageerror', (e) => errors.push(String(e)));
  const plan1 = await shown(p, base), after1 = await snap(p), ticks = Object.values(JSON.parse(saved[KEY]).plans ?? JSON.parse(saved[KEY]).ticks ?? {}).length;
  const l = await seeded(local.origin); check(`a saved plan with ticks shows exactly as in the released files (${plan})`, ticks > 0 && plan1 === await shown(l.p, local.origin), plan1.slice(0, 200)); await l.c.close();
  for (const [path, fill, want] of TOOLS) {
    if (!existsSync(join(repo, path, 'index.html'))) { console.log(`SKIP ${path} isn't in this release`); continue; }
    await p.goto(base + path); const url = p.url();
    if (fill) for (const [s, v] of Object.entries(fill)) { await p.fill(s, v); await p.locator(s).blur(); } else await p.click('#example');
    await p.waitForTimeout(400); const t = await p.innerText('main'), miss = want.filter((w) => (w instanceof RegExp ? !w.test(t) : !t.includes(w)));
    check(`${path} calculates`, !miss.length && p.url() === url, miss.join(', '));
    if (path.endsWith('/home/')) { await p.fill('#other', ''); await p.locator('#other').blur(); await p.waitForTimeout(200); check(`${path} names a blank "everything else"`, /\$2,261\.21/.test(await p.innerText('#a-big')) && /Not counted yet: everything else you spend or save a month/.test(await p.innerText('#a-text'))); }
  }
  if (existsSync(join(repo, 'money-together/family/index.html'))) {
    await p.goto(`${base}money-together/family/`); const d = p.locator('main details'), n = await d.count(); await d.evaluateAll((all) => all.forEach((x) => { x.open = true; }));
    const t = await p.innerText('main'); check('money-together/family/ opens all its paths', n >= 8 && /Still deciding/.test(t) && /Not having children/.test(t) && /your life and plans are just as valid/.test(t), `${n} sections`);
    await p.goto(`${base}money-together/family/worksheet/`); const pdf = (await p.pdf({preferCSSPageSize: true, printBackground: true})).toString('latin1'), pages = pdf.match(/\/Type\s*\/Page\b(?!s)/g)?.length; check('the Family worksheet prints on exactly 2 pages', pages === 2, String(pages));
  }
  if (existsSync(join(repo, 'retirement/index.html'))) {
    await p.goto(`${base}retirement/helping-a-parent/`); await p.locator('.check-which input[value=ssi]').first().check(); check('Helping a Parent shows the SSI answer', await p.locator('.which-out [data-w=ssi]').isVisible() && !(await p.locator('.which-out [data-w=ss]').isVisible()));
    await p.goto(`${base}retirement/little-or-nothing-saved/`); await p.locator('.ticks input').first().check(); await p.click('button[type=reset]'); check('Little or Nothing Saved: boxes tick and clear', !(await p.locator('.ticks input:checked').count()));
    await p.goto(`${base}retirement/`); const d = await p.locator('.rt-doors a').count(), m = existsSync(join(repo, 'retirement/monthly-gap/index.html')); check('Life After Work offers only what is released', d === (m ? 3 : 2), `${d} doors`);
    if (m) { await p.goto(`${base}retirement/monthly-gap/`); await p.click('#ex'); const t = await p.innerText('#out'); check('A Month After Work calculates', ['At least $3,650 a month', '$4,150 a month', '$1,980 a month', '$2,580 a month'].every((x) => t.includes(x))); await p.goBack(); await p.waitForTimeout(200); check('A Month After Work: Back goes one step', !(await p.locator('#out').isVisible()) && p.url().startsWith(`${base}retirement/monthly-gap/`)); }
  }
  if (existsSync(join(repo, 'money-together/retirement/index.html'))) { await p.goto(`${base}money-together/retirement/`); const pdf = (await p.pdf({preferCSSPageSize: true, printBackground: true})).toString('latin1'), pages = pdf.match(/\/Type\s*\/Page\b(?!s)/g)?.length; check('Life After Work, Together prints on exactly 2 pages', pages === 2, String(pages)); }
  // navigation: every internal link on every page, followed once
  const seen = new Map(), todo = [''];
  while (todo.length) { const u = todo.shift(); if (seen.has(u)) continue; const r = await c.request.get(base + u); seen.set(u, r.status()); if (!/html/.test(r.headers()['content-type'] ?? '')) continue;
    for (const m of (await r.text()).matchAll(/<a\b[^>]*\shref="([^"#?]+)/g)) { const x = new URL(m[1], base + u); if (x.host === host && /^https?:$/.test(x.protocol)) todo.push(x.pathname.slice(1)); } }
  const dead = [...seen].filter(([, s]) => s !== 200); check(`every internal link opens (${seen.size} addresses)`, seen.size > 8 && !dead.length, JSON.stringify(dead));
  await p.goto(`${base}privacy/`); check('saved data is byte for byte what it was before the tools were used', after1 === await snap(p) && before.length > 50);
  check('the same saved plan still shows after using every tool', plan1 === await shown(p, base));
  check('nothing was sent anywhere, and no cookie was set', !sent.length && !(await c.cookies()).length, sent.slice(0, 3).join(' | ')); check('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
} catch (e) { check('finished without crashing', false, String(e).slice(0, 400)); }
await browser.close(); local.close(); other?.close();
const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} live tool checks passed`); process.exit(bad ? 1 : 0);
