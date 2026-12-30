#!/usr/bin/env node
/**
 * Rollback compatibility gate (permanent release requirement). Proves that a visitor can go
 * newer release → older release → newer release without losing anything, for every saved-data and backup fixture:
 *  1. the older release shows the same plan, ticks, progress and next deposit;
 *  2. it keeps every stored value byte for byte in meaning (plan IDs, snapshots, history, backup info, unknown fields) and the
 *     restore safety copy;
 *  3. back on the newer release everything is as before;
 *  4. a deposit ticked while rolled back is adopted into the SAME plan ID; no other plan changes;
 *  5. a backup restored before the rollback survives it, and a backup made afterwards restores on a new device.
 * Which pairs:
 *  - a new release: that build → every release marked "rollback": true in releases.json (taken from git history and checked
 *    against its recorded hash). The release being replaced (--prev) must be registered;
 *  - a rollback (the build is byte-identical to a registered older release): the release being replaced → that build, only if
 *    it's an approved rollback target.
 * Usage: node rollback-gate.mjs --root <site> --git <public repo clone> [--prev <site>] [--fixtures <dir>] [--backups <dir>]
 *        node rollback-gate.mjs --from <newer site> --to <older site>        (one pair, for investigation)
 *        [--releases <file>] is for the gate's own tests only.
 */
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {KEY, SAFETY_KEY, diff, knownRelease, loadReleases, readDisplay, seed, serve, siteHash} from './lib.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const here = dirname(fileURLToPath(import.meta.url));
const read = (dir) => readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const fixtures = read(arg('fixtures') ?? join(here, 'fixtures'));
const backups = read(arg('backups') ?? join(here, 'fixtures-backups'));
const releases = loadReleases(arg('releases'));
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const work = mkdtempSync(join(tmpdir(), 'teb-rollback-'));

const pairs = [];
if (arg('from')) pairs.push({name: `${arg('from')} → ${arg('to')}`, from: arg('from'), to: arg('to')});
else {
  const root = arg('root') ?? '.', prev = arg('prev'), git = arg('git');
  const known = knownRelease(root, releases);
  if (known && prev && siteHash(prev) !== known.siteSha256) {
    check(`${known.version} is an approved rollback target`, known.rollback === true, known.why ?? '');
    pairs.push({name: `rollback to ${known.version}`, from: prev, to: root});
  } else {
    if (prev) check('the release being replaced is registered in releases.json', !!knownRelease(prev, releases), siteHash(prev));
    const targets = releases.filter((r) => r.rollback);
    check('at least one approved rollback target exists', targets.length > 0);
    for (const r of targets) {
      const dir = join(work, r.version);
      mkdirSync(dir);
      try { execFileSync('tar', ['-x', '-C', dir], {input: execFileSync('git', ['-C', git ?? '.', 'archive', r.commit], {maxBuffer: 256 << 20})}); } catch (e) { check(`${r.version} can be recovered from git history`, false, String(e).split('\n')[0]); continue; }
      check(`${r.version} recovered from git history matches its recorded hash`, siteHash(dir) === r.siteSha256);
      pairs.push({name: `rollback to ${r.version}`, from: root, to: dir});
    }
  }
}

const FIELDS = ['next', 'progress', 'rows', 'ticked', 'tickedDates', 'locked', 'lockMsg', 'balance', 'track'];
const SAFETY = '{"safety":"copy"}';
const browser = await chromium.launch();
const srv = await serve(work);
async function visitor(storage) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, acceptDownloads: true});
  await seed(ctx, storage);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const at = async (root) => { srv.root = root; await page.goto(`${srv.origin}blueprint/`); return readDisplay(page); };
  const stored = async () => JSON.parse(await page.evaluate((k) => localStorage.getItem(k), KEY));
  return {ctx, page, errors, at, stored};
}
const restore = async (page, text) => {
  const f = join(work, 'backup.json');
  writeFileSync(f, text);
  await page.setInputFiles('#restore-file', f);
  await page.locator('#restore-confirm').waitFor({state: 'visible'});
  await Promise.all([page.waitForEvent('load'), page.click('#restore-yes')]);
};
/** The full journey from whatever the newer release now holds. */
async function journey(id, {page, errors, at, stored}, {from, to}, safety) {
  const d0 = await at(from), s0 = await stored();
  const d1 = await at(to);
  const s1 = await stored();
  check(`${id}: the older release shows the same plan`, diff(d0, d1, FIELDS).length === 0, diff(d0, d1, FIELDS).join(' | '));
  const changed = [...new Set([...Object.keys(s0), ...Object.keys(s1)])].filter((k) => !isDeepStrictEqual(s0[k], s1[k]));
  check(`${id}: the older release keeps every stored value (plans, IDs, history, backup info)`, changed.length === 0, changed.join(', '));
  if (safety) check(`${id}: the restore safety copy is untouched`, (await page.evaluate((k) => localStorage.getItem(k), SAFETY_KEY)) === safety);
  if (diff(d0, d1, FIELDS).length || changed.length) return null; // already refused: the rest of the journey has nothing to work with
  const d2 = await at(from), s2 = await stored();
  check(`${id}: back on the newer release nothing changed`, isDeepStrictEqual(d0, d2) && isDeepStrictEqual(s0.plans, s2.plans) && s0.activePlanId === s2.activePlanId, diff(d0, d2, Object.keys(d0)).join(' | '));
  await at(to);
  // (by position: the list is redrawn after every tick)
  await page.locator('#ticks input').nth(await page.evaluate(() => [...document.querySelectorAll('#ticks input')].findIndex((i) => !i.checked))).check();
  const d3 = await readDisplay(page);
  const d4 = await at(from), s4 = await stored();
  check(`${id}: a deposit ticked while rolled back is kept`, d4.ticked === d0.ticked + 1 && diff(d3, d4, FIELDS).length === 0, `${d0.ticked} → ${d4.ticked} ${diff(d3, d4, FIELDS).join(' | ')}`);
  const active = s0.activePlanId;
  const tracked = !!active && d0.ticked > 0;
  const same = Object.entries(s0.plans ?? {}).every(([pid, p]) => {
    const q = s4.plans?.[pid];
    if (!q) return false;
    if (pid !== active) return isDeepStrictEqual(p, q);
    return isDeepStrictEqual(p.rows, q.rows) && p.ticks.every((t) => q.ticks.includes(t));
  });
  check(`${id}: same plan ID and deposit history afterwards`, same && (!tracked || (s4.activePlanId === active && s4.plans[active].ticks.length === s0.plans[active].ticks.length + 1)), `${active} → ${s4.activePlanId}`);
  check(`${id}: no page errors`, errors.length === 0, errors.join(' | '));
  return d4;
}
for (const pair of pairs) {
  const before = results.length;
  for (const fx of fixtures) {
    const id = `${pair.name} · ${fx.version} ${fx.scenario}`;
    const v = await visitor({...fx.storage, [KEY]: JSON.stringify({...JSON.parse(fx.storage[KEY]), zzFutureField: {keep: [1, 2, 3]}}), [SAFETY_KEY]: SAFETY});
    try { await journey(id, v, pair, SAFETY); } catch (e) { check(`${id}: completes`, false, String(e).split('\n')[0]); }
    await v.ctx.close();
  }
  for (const fx of backups) {
    const id = `${pair.name} · backup ${fx.version} ${fx.scenario}`;
    const v = await visitor({});
    try {
      await v.at(pair.from);
      await restore(v.page, fx.file);
      const end = await journey(id, v, pair);
      if (!end) { await v.ctx.close(); continue; }
      const [dl] = await Promise.all([v.page.waitForEvent('download'), v.page.click('#backup-save')]);
      const text = readFileSync(await dl.path(), 'utf8');
      const n = await visitor({});
      await n.at(pair.from);
      await restore(n.page, text);
      const d = await readDisplay(n.page);
      check(`${id}: a backup made after the rollback restores on a new device`, isDeepStrictEqual(end, d), diff(end, d, Object.keys(end)).join(' | '));
      await n.ctx.close();
    } catch (e) { check(`${id}: completes`, false, String(e).split('\n')[0]); }
    await v.ctx.close();
  }
  const r = results.slice(before);
  console.log(`${pair.name}: ${r.filter(Boolean).length}/${r.length}`);
}
await browser.close();
srv.close();
rmSync(work, {recursive: true, force: true});
const failed = results.filter((r) => !r).length;
console.log(`${pairs.length} rollback pair(s) · ${fixtures.length} fixtures · ${backups.length} backups · ${results.length - failed}/${results.length} checks passed`);
process.exit(failed || !pairs.length ? 1 : 0);
