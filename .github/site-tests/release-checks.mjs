#!/usr/bin/env node
/**
 * Release checks for a production site folder (v3.4): the planner uses the live storage prefix and never the preview one;
 * no production page carries the preview bar; any preview folder in the repo uses only preview keys (so it can't touch
 * live data); the pages and downloads exist.
 * Storage keys are OBSERVED in a browser (what the planner really reads and writes), not matched against one way of writing
 * them in the bundle: every release passes or fails on what it does to a visitor's data. Usage: node release-checks.mjs <siteRoot>
 */
import {chromium} from 'playwright';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {KEY, PREVIEW_PREFIX, SAFETY_KEY, serve} from './lib.mjs';

const root = process.argv[2] ?? '.';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const app = readFileSync(join(root, 'blueprint/app.js'), 'utf8');

const srv = await serve(root);
const browser = await chromium.launch();
/** Plans, ticks three deposits and reloads at `path`, with someone else's data already stored; reports every key touched. */
async function observe(path, seeded) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  try {
    await ctx.addInitScript((data) => {
      if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v); }
      const log = (window.__keys = {read: [], write: []});
      for (const [fn, to] of [['getItem', 'read'], ['setItem', 'write'], ['removeItem', 'write']]) {
        const orig = Storage.prototype[fn];
        Storage.prototype[fn] = function (k, ...a) { if (this === window.localStorage) log[to].push(String(k)); return orig.call(this, k, ...a); };
      }
    }, seeded);
    const page = await ctx.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(srv.origin + path);
    const atLoad = await page.evaluate(() => window.__keys);
    await page.click('#path-goal');
    for (const k of [0, 1, 2]) await page.locator('#ticks input').nth(k).check();
    const later = await page.evaluate(() => window.__keys);
    await page.reload();
    const ticked = await page.locator('#ticks input:checked').count();
    const again = await page.evaluate(() => window.__keys);
    const stored = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
    const uniq = (xs) => [...new Set(xs)].sort();
    return {ticked, stored, read: uniq([...atLoad.read, ...later.read, ...again.read]), written: uniq([...later.write, ...again.write, ...Object.keys(stored).filter((k) => stored[k] !== seeded[k])])};
  } catch (e) { return {error: String(e).split('\n')[0], ticked: 0, stored: {}, read: [], written: []}; } finally { await ctx.close(); }
}
const others = {[`${PREVIEW_PREFIX}blueprint-v2`]: '{"someone":"preview"}', 'teb-othertool-v1': '{"someone":"else"}'};
const live = await observe('blueprint/', others);
const savedTicks = (() => { try { return Object.values(JSON.parse(live.stored[KEY]).ticks).some((t) => Array.isArray(t) && t.length === 3); } catch { return false; } })();
check('planner reads and saves progress under the live storage key (observed)', live.ticked === 3 && savedTicks && live.read.includes(KEY) && live.written.includes(KEY), live.error ?? `read ${live.read.join(', ') || 'nothing'} · wrote ${live.written.join(', ') || 'nothing'}`);
check('planner touches no other storage key (observed)', !live.error && [...live.read, ...live.written].every((k) => k === KEY || k === SAFETY_KEY) && Object.entries(others).every(([k, v]) => live.stored[k] === v), live.error ?? '');
check('planner never uses the preview prefix', !app.includes('teb-preview'));
const pages = ['index.html', 'blueprint/index.html', 'workbook/index.html', 'methodology/index.html', 'privacy/index.html', '404.html'];
check('all pages exist', pages.every((p) => existsSync(join(root, p))));
check('no production page shows the preview bar', pages.every((p) => !existsSync(join(root, p)) || !readFileSync(join(root, p), 'utf8').includes('preview-bar')));
check('workbook PDF present', existsSync(join(root, 'downloads/savings-action-plan.pdf')) && readFileSync(join(root, 'downloads/savings-action-plan.pdf')).subarray(0, 4).toString() === '%PDF');
for (const d of readdirSync(root).filter((x) => x.startsWith('preview') && statSync(join(root, x)).isDirectory())) {
  const f = join(root, d, 'blueprint/app.js');
  if (!existsSync(f)) continue;
  const t = readFileSync(f, 'utf8');
  check(`/${d}/ planner is isolated from live data (preview keys only)`, t.includes('teb-preview-') && !/"teb-"/.test(t) && !/teb-blueprint/.test(t));
  const mine = {[KEY]: '{"someone":"live"}', [SAFETY_KEY]: '{"someone":"copy"}'};
  const o = await observe(`${d}/blueprint/`, mine);
  check(`/${d}/ planner touches only preview keys (observed)`, !o.error && o.ticked === 3 && [...o.read, ...o.written].every((k) => k.startsWith(PREVIEW_PREFIX)) && Object.entries(mine).every(([k, v]) => o.stored[k] === v), o.error ?? `touched ${[...new Set([...o.read, ...o.written])].join(', ')}`);
}
await browser.close();
srv.close();
const failed = results.filter((r) => !r).length;
console.log(`${results.length - failed}/${results.length} release checks passed`);
process.exit(failed ? 1 : 0);
