#!/usr/bin/env node
/**
 * Deploy gate for Money Talk (/money-together/talk/). Its promises: answers are never stored, sent or counted; personal questions record nothing;
 * a skip never says who skipped; "Leave now" is on every screen, clears the page and opens an unrelated site. The gate OBSERVES the shipped page in a
 * browser, for every topic. Any storage, request, address change, input on a personal question or failing exit blocks the deploy.
 * Usage: node talk-gate.mjs --root <site> --fixtures <dir>. A build without the page passes only if nothing in the site links to it.
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
import {spy} from './spy.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fixturesDir = arg('fixtures'), PAGE = 'money-together/talk/', results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} Money Talk gate checks passed`); process.exit(bad ? 1 : 0); };

if (!existsSync(join(root, PAGE, 'index.html'))) {
  // allowed only before the section exists (or after a rollback to a release without it): with a hub or the folder there, the page must be too
  check('Money Talk is not in this build, and nothing expects it', !existsSync(join(root, PAGE)) && !existsSync(join(root, 'money-together/index.html')) && !/money-together\/talk/.test(readFileSync(join(root, 'index.html'), 'utf8')));
  done();
}
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
const html = readFileSync(join(root, PAGE, 'index.html'), 'utf8'), js = readFileSync(join(root, PAGE, 'app.js'), 'utf8');
check('keeps the site\'s content security policy', html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
check('no inline script or style', !/<script(?![^>]*\bsrc=)[^>]*>/.test(html) && !/\sstyle="/.test(html) && !/<style/.test(html));
check('history shows a neutral title, and no referrer is sent', html.includes('<title>The Expensive Banana</title>') && html.includes('<meta name="referrer" content="no-referrer">'));
const named = js.match(/localStorage|sessionStorage|indexedDB|\.cookie\b|cookieStore|serviceWorker|\bcaches\b|sendBeacon|XMLHttpRequest|\bfetch\(|teb-|pushState|replaceState|location\.(href|hash|search)|analytics\.|mailto:/g);
check('code names no storage, request, address, analytics or feedback API', !named, [...new Set(named ?? [])].join(', '));
check('support details are present', ['1-800-799-7233', '88788', '1-855-812-1001', 'https://www.thehotline.org/', '911'].every((x) => js.includes(x)));

const srv = await serve(root), browser = await chromium.launch(), at = srv.origin + PAGE;
const saved = fixturesDir ? JSON.parse(readFileSync(join(fixturesDir, readdirSync(fixturesDir).filter((f) => f.endsWith('.json')).sort().at(-1)), 'utf8')).storage : {'teb-blueprint-v2': '{"someone":"plan"}'};
const snapshot = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
const TOPICS = ['M1', 'M2', 'M3', 'M4', 'M5'], PERSONAL_ONLY = ['M3', 'M5'];
async function open(watch = true) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'}), page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(`${srv.origin}privacy/`);
  await page.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, saved);
  const before = await snapshot(page), requests = [], errors = [];
  if (watch) await page.addInitScript(spy);
  page.on('request', (r) => requests.push([r.method(), r.url()])); page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(at); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(50);
  return {ctx, page, before, requests, errors, loaded: requests.length};
}
const go = (p, a) => p.click(`[data-go="${a}"]`), h1 = (p) => p.locator('main h1').innerText();
const choose = async (p, m, mode, len) => { await go(p, 'topics'); await p.click(`[data-m="${m}"]`); await p.click(`[data-mode="${mode}"]`); await p.click(`[data-len="${len}"]`); };
/** One private turn: tap the first option, except where told to skip. A screen without options must be a prompt. */
const turn = async (p, skipAt = -1) => { for (let i = 0; i < 40 && (await p.$('#app [data-go=next]')); i++) { if (await p.$('#app input')) { if (i === skipAt) await go(p, 'skip'); else { await p.locator('#app input').first().click(); await go(p, 'next'); } } else await go(p, 'next'); } };
const leaveOnScreen = async (p) => { const b = await p.locator('header [data-leave]').boundingBox(); return !!b && b.height >= 44 && b.y >= 0 && b.y < 120; };

for (const m of TOPICS) {
  const s = await open(), {page: p} = s;
  try {
    let inputs = 0, reach = true; const see = async () => { reach = reach && await leaveOnScreen(p); };
    for (const mode of PERSONAL_ONLY.includes(m) ? ['together', 'solo'] : ['one', 'two', 'solo']) {
      await choose(p, m, mode, 'full'); await see();
      if (mode === 'one') { await turn(p); await see(); await go(p, 'blue'); await turn(p); await see(); await go(p, 'cmp'); } else await turn(p);
      while (await p.$('[data-go=cnext]')) { inputs += await p.locator('#app input, #app select, #app textarea').count(); await see(); await go(p, 'cnext'); }
      await go(p, 'take'); await see(); await go(p, 'page'); await see(); await p.click('[data-print=page]'); await p.click('[data-copy]'); await go(p, 'done'); await see(); await p.click('[data-print=sheet]'); await go(p, 'clear'); await see();
    }
    check(`${m}: talking screens have nothing to fill in, so nothing said is recorded`, inputs === 0, String(inputs));
    check(`${m}: Leave now is in reach on every screen`, reach);
    const log = [...new Set(await p.evaluate(() => window.__log))];
    check(`${m}: uses no storage and no way to send, start to finish (observed)`, log.length === 0, log.join(', '));
    check(`${m}: requests nothing after it has loaded, and only this site's files before (observed)`, s.requests.length === s.loaded && s.requests.every(([k, u]) => k === 'GET' && u.startsWith(srv.origin) && !u.includes('?')), JSON.stringify(s.requests.slice(s.loaded)));
    check(`${m}: page address never changes, no cookies, no errors`, p.url() === at && (await s.ctx.cookies()).length === 0 && !s.errors.length, `${p.url()} ${s.errors.join(' | ')}`);
    check(`${m}: saved Blueprint data is byte-identical`, s.before === await p.evaluate(() => { const d = JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])); return d; }));
  } catch (e) { check(`${m}: completes`, false, String(e).split('\n')[0]); } finally { await s.ctx.close(); }
}
// a skip by Gold, by Blue or by both gives the very same screens
{
  const seen = {};
  for (const who of ['gold', 'blue', 'both']) {
    const {ctx, page: p} = await open(false);
    try { await choose(p, 'M4', 'one', 'quick'); await turn(p, who === 'blue' ? -1 : 0); await go(p, 'blue'); await turn(p, who === 'gold' ? -1 : 0); await go(p, 'cmp'); const o = []; while (await p.$('[data-go=cnext]')) { o.push(await p.content()); await go(p, 'cnext'); } await go(p, 'take'); await go(p, 'page'); o.push(await p.content()); seen[who] = JSON.stringify(o); } catch (e) { seen[who] = String(e); } finally { await ctx.close(); }
  }
  check('a skipped question looks the same whoever skipped it', seen.gold === seen.blue && seen.blue === seen.both && seen.gold.includes('Half each') === false, 'screens differ');
}
// leaving: by button and by Escape twice, with an answer already tapped
for (const how of ['button', 'Escape twice']) {
  const {ctx, page: p} = await open(false);
  try {
    let left = ''; await ctx.route((u) => !u.href.startsWith(srv.origin), (r) => { left ||= `${r.request().url()}|${r.request().headers().referer ?? ''}`; return r.fulfill({contentType: 'text/html', body: '<h1>elsewhere</h1>'}); });
    await choose(p, 'M4', 'one', 'quick'); await p.locator('#app input').first().click(); const n = await p.evaluate(() => history.length);
    if (how === 'button') await p.click('header [data-leave]'); else { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); }
    await p.waitForURL((u) => !u.href.startsWith(srv.origin));
    check(`Leave now (${how}) opens an unrelated site, tells it nothing, and takes this page out of Back`, left === 'https://www.weather.gov/|' && await p.evaluate(() => history.length) === n, left);
    await p.goBack({waitUntil: 'commit'}); check(`Back after leaving (${how}) skips Money Talk`, !p.url().startsWith(at), p.url());
  } catch (e) { check(`Leave now (${how}) works`, false, String(e).split('\n')[0]); } finally { await ctx.close(); }
}
{ // reload clears; print shows only the kept page
  const {ctx, page: p} = await open();
  try { await choose(p, 'M4', 'one', 'quick'); await p.locator('#app input').first().click(); await go(p, 'next'); await p.reload(); check('reload clears everything', /^Better money/.test(await h1(p)) && !(await p.$('input:checked')));
    await choose(p, 'M4', 'one', 'quick'); await turn(p); await go(p, 'blue'); await turn(p); await go(p, 'cmp'); await p.emulateMedia({media: 'print'}); check("the browser's own Print shows no answers", !/Half each/.test(await p.evaluate(() => document.body.innerText))); } catch (e) { check('reload and print complete', false, String(e).split('\n')[0]); } finally { await ctx.close(); }
}
await browser.close(); srv.close(); done();
