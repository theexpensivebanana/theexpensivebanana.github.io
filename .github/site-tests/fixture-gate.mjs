#!/usr/bin/env node
/**
 * Saved-progress deploy gate (v3.4; permanent rule: no website update may cause any visitor to lose saved progress).
 * For every fixture (real data saved by every released version, plus v3.4 shapes):
 *  1. load it in the build under test → the visitor sees exactly what they saw before (plan, ticks, totals, next deposit);
 *  2. reload → identical; the stored data keeps every legacy field and an unknown future field (nothing dropped);
 *  3. --prev <root>: data written by the build under test still shows the same plan in the previous release (rollback);
 *  4. --variant <root>: with a changed engine and changed benchmark data, saved plans are unchanged and new plans change.
 * Runs in the studio repo and, unchanged, in the public site repo's workflow. Exit code 1 blocks the deploy.
 *  5. backups (--backups <dir>): every backup file and backup code saved by a released version restores, on a new device,
 *     to exactly the plan the visitor saw when they made it.
 * Usage: node fixture-gate.mjs --root <site> [--fixtures <dir>] [--backups <dir>] [--prev <site>] [--variant <site>]
 */
import {chromium} from 'playwright';
import {existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {KEY, TRACKED, diff, readDisplay, seed, serve} from './lib.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.';
const fixturesDir = arg('fixtures') ?? join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const prev = arg('prev');
const variant = arg('variant');
const backupsDir = arg('backups') ?? (fixturesDir.endsWith('fixtures') ? `${fixturesDir}-backups` : undefined);
const fixtures = readdirSync(fixturesDir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(fixturesDir, f), 'utf8')));
const ALL = ['path', 'balance', 'targetLine', 'amounts', 'next', 'progress', 'rows', 'ticked', 'tickedDates', 'locked', 'lockMsg', 'track', 'affordOut', 'miles', 'breakdown'];
const LEGACY_INPUTS = ['path', 'balance', 'mode', 'pop', 'band', 'level', 'target', 'start', 'len', 'unit', 'afford', 'affordRhythm', 'track'];
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };

const browser = await chromium.launch();
const srv = await serve(root);
const open = async (siteRoot, storage) => {
  srv.root = siteRoot;
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  await seed(ctx, storage);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(srv.origin + 'blueprint/');
  return {ctx, page, errors};
};
for (const fx of fixtures) {
  const id = `${fx.version} ${fx.scenario}`;
  const stored = JSON.parse(fx.storage[KEY]);
  const withFuture = {...fx.storage, [KEY]: JSON.stringify({...stored, zzFutureField: {keep: [1, 2, 3]}})};
  // 1 + 2: the build under test
  {
    const {ctx, page, errors} = await open(root, withFuture);
    const d1 = await readDisplay(page);
    check(`${id}: shows the same plan, ticks, totals and next deposit`, diff(fx.expect, d1, ALL).length === 0, diff(fx.expect, d1, ALL).join(' | '));
    await page.reload();
    const d2 = await readDisplay(page);
    check(`${id}: identical after a reload`, diff(d1, d2, ALL).length === 0, diff(d1, d2, ALL).join(' | '));
    const now = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
    const lost = LEGACY_INPUTS.filter((k) => k in stored && JSON.stringify(now[k]) !== JSON.stringify(stored[k]) && !(k === 'track' && stored.ticks && Object.keys(stored.ticks).length === 0));
    const tickKeys = Object.entries(stored.ticks ?? {}).filter(([, v]) => Array.isArray(v) && v.length);
    const ticksKept = tickKeys.every(([k, v]) => (now.ticks[k] && JSON.stringify([...now.ticks[k]].sort()) === JSON.stringify([...v].sort())) || (!k.startsWith('[') && Object.values(now.ticks).some((x) => JSON.stringify([...x].sort()) === JSON.stringify([...v].sort()))));
    const plansKept = Object.keys(stored.plans ?? {}).every((pid) => now.plans && now.plans[pid]);
    check(`${id}: legacy fields, ticks, plans and unknown fields kept`, lost.length === 0 && ticksKept && plansKept && JSON.stringify(now.zzFutureField) === '{"keep":[1,2,3]}', `${lost.join(',')} ticks:${ticksKept} plans:${plansKept}`);
    check(`${id}: no page errors`, errors.length === 0, errors.join(' | '));
    // 3: rollback to the previous release with the data this build wrote
    if (prev) {
      const written = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
      await ctx.close();
      const r = await open(prev, written);
      const d3 = await readDisplay(r.page);
      const fields = ['next', 'progress', 'rows', 'ticked', 'tickedDates', 'locked', 'lockMsg', 'balance', 'track'];
      check(`${id}: rollback: the previous release shows the same plan`, diff(d1, d3, fields).length === 0 && r.errors.length === 0, diff(d1, d3, fields).join(' | '));
      await r.ctx.close();
    } else await ctx.close();
  }
  // 4: data change (engine rounding + benchmark data)
  if (variant) {
    const {ctx, page, errors} = await open(variant, fx.storage);
    const d4 = await readDisplay(page);
    if (fx.expect.ticked > 0 && fx.version !== 'pre-v2') {
      // (pre-v2 rhythm-keyed ticks never carried amounts and were never on the live site; v3.4 snapshots them on first load)
      const snap = fx.version.startsWith('v3.4');
      const fields = snap ? ALL : TRACKED;
      check(`${id}: after an engine + data change the saved plan is unchanged (${snap ? 'every field' : 'tracked plan'})`, diff(fx.expect, d4, fields).length === 0 && errors.length === 0, diff(fx.expect, d4, fields).join(' | '));
    } else if (fx.scenario === 'draft-no-ticks') {
      check(`${id}: after an engine + data change a new (unsaved) plan uses the new numbers`, JSON.stringify(d4.amounts) !== JSON.stringify(fx.expect.amounts) && errors.length === 0);
    }
    await ctx.close();
  }
}
// 5: backups made by released versions restore identically (file and code), and never trigger a reminder right away
let nBackups = 0;
if (backupsDir && existsSync(backupsDir)) {
  for (const f of readdirSync(backupsDir).filter((x) => x.endsWith('.json')).sort()) {
    const fx = JSON.parse(readFileSync(join(backupsDir, f), 'utf8'));
    nBackups++;
    for (const how of ['file', 'code']) {
      const id = `${fx.version} ${fx.scenario} (${how})`;
      const {ctx, page, errors} = await open(root, {});
      if (how === 'file') {
        const tmp = join(tmpdir(), `teb-gate-${process.pid}-${nBackups}.json`);
        writeFileSync(tmp, fx.file);
        await page.setInputFiles('#restore-file', tmp);
      } else {
        await page.locator('details.paste summary').click();
        await page.fill('#restore-code', fx.code);
        await page.click('#restore-check');
      }
      const ok = await page.locator('#restore-confirm').waitFor({state: 'visible', timeout: 5000}).then(() => true, () => false);
      if (!ok) { check(`${id}: restores`, false, await page.locator('#restore-err').innerText().catch(() => '')); await ctx.close(); continue; }
      await Promise.all([page.waitForEvent('load'), page.click('#restore-yes')]);
      const d = await readDisplay(page);
      check(`${id}: restores to the same plan, ticks, totals and next deposit`, diff(fx.expect, d, ALL).length === 0 && errors.length === 0, diff(fx.expect, d, ALL).join(' | '));
      check(`${id}: no backup reminder right after restoring`, await page.locator('#backup-nudge').evaluate((e) => e.hidden));
      await ctx.close();
    }
  }
}
await browser.close();
srv.close();
const failed = results.filter((r) => !r).length;
console.log(`${fixtures.length} fixtures · ${nBackups} backups · ${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
