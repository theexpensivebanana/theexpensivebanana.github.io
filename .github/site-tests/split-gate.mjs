#!/usr/bin/env node
/**
 * Deploy gate for the Money Together Split Calculator (/money-together/split/). The tool promises that it saves nothing and
 * sends nothing, so the gate OBSERVES it in a browser: every storage call is recorded, then the tool is used end to end with a
 * visitor's saved Blueprint plans already on the device. Any storage of any kind, any request, any change of the page address or
 * any change to saved Blueprint data blocks the deploy. Usage: node split-gate.mjs --root <site> --fixtures <dir> [--releases <file>, tests only]
 * A build without the calculator is blocked, unless it is a byte-identical copy of a registered older release (a rollback).
 */
import {chromium} from 'playwright';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {KEY, diff, knownRelease, loadReleases, readDisplay, serve} from './lib.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = arg('root') ?? '.', fixturesDir = arg('fixtures') ?? join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const PAGE = 'money-together/split/', results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ` · ${detail}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} split gate checks passed`); process.exit(bad ? 1 : 0); };

// a preview copy of the tool must keep the same promise, so every copy in the site is checked
const copies = ['', ...readdirSync(root, {withFileTypes: true}).filter((d) => d.isDirectory() && d.name.startsWith('preview')).map((d) => `${d.name}/`)].filter((d) => existsSync(join(root, d, PAGE)));
if (!copies.includes('')) {
  // fail closed: only a byte-identical copy of a registered older release (a rollback) may lack the calculator
  const known = knownRelease(root, loadReleases(arg('releases')));
  check(`the calculator page is in this build${known ? ` (not needed: this is registered release ${known.version})` : ''}`, !!known, 'missing, and this is not a registered older release');
  if (!known || !copies.length) done();
}
// Every link, on every page, must lead to a page and section that are really in the build, and no page may promise what isn't there.
{
  const walk = (d) => readdirSync(join(root, d), {withFileTypes: true}).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.html') ? [join(d, e.name)] : []));
  const dead = [], placeholder = [];
  for (const f of walk('.')) {
    const html = readFileSync(join(root, f), 'utf8');
    for (const [, u] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
      if (/^https?:/.test(u)) continue;
      const [path, hash] = u.split('#'), file = path.split('?')[0];
      if (u === '' || u === '#' || /^[a-z]+:/i.test(u)) { dead.push(`${f} → "${u}"`); continue; }
      let t = file === '' ? f : file.startsWith('/') ? file.slice(1) : normalize(join(dirname(f), file));
      if (file === './' || file.endsWith('/') || t === '' || t === '.') t = join(t, 'index.html');
      if (!existsSync(join(root, t))) dead.push(`${f} → ${u}`);
      else if (hash && t.endsWith('.html') && !new RegExp(`\\bid="${hash}"`).test(readFileSync(join(root, t), 'utf8'))) dead.push(`${f} → ${u} (no such section)`);
    }
    if (/coming soon|coming later|under construction|lorem ipsum/i.test(html)) placeholder.push(f);
  }
  check('every link in the site leads to a page and section that exists', dead.length === 0, dead.join(' | '));
  check('no placeholder text', placeholder.length === 0, placeholder.join(' | '));
  if (copies.includes('')) {
    const home = readFileSync(join(root, 'index.html'), 'utf8'), rows = [...home.matchAll(/<a class="tool-row" href="([^"]*)"/g)].map((m) => m[1]);
    // once the Money Together hub exists it lists the calculator, and the homepage lists the hub instead (never both)
    const hub = existsSync(join(root, 'money-together/index.html')) ? readFileSync(join(root, 'money-together/index.html'), 'utf8') : '';
    check('the homepage lists the calculator (or the hub that has it) once, and the Savings Blueprint first', rows[0] === 'blueprint/' && rows.filter((h) => h === (hub ? 'money-together/' : PAGE)).length === 1 && !(hub && rows.includes(PAGE)) && (!hub || /<a[^>]*href="split\/"/.test(hub)), rows.join(', '));
    const page = readFileSync(join(root, PAGE, 'index.html'), 'utf8');
    check('the calculator page links back to the page that lists it', (hub ? /class="back" href="\.\.\/"/ : /class="back" href="\.\.\/\.\.\/"/).test(page));
    check('the page says it does not save, and that the Blueprint does, on the visitor\'s device', /The calculator itself doesn't save/.test(page) && /Savings Blueprint<\/a> is different: it does save your plan, on your own device only/.test(page));
  }
}
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
const fixtures = readdirSync(fixturesDir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(fixturesDir, f), 'utf8')));
const srv = await serve(root), browser = await chromium.launch();

/** Records every way a page can keep or send something. `__log` is read at the end; the calls still work. */
const spy = () => {
  const log = (window.__log = []);
  const wrap = (obj, fn, name) => { const o = obj?.[fn]; if (typeof o === 'function') obj[fn] = function (...a) { log.push(`${name}.${fn}`); return o.apply(this, a); }; };
  for (const f of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) wrap(Storage.prototype, f, 'Storage');
  for (const s of ['localStorage', 'sessionStorage']) { const d = Object.getOwnPropertyDescriptor(Window.prototype, s) ?? Object.getOwnPropertyDescriptor(window, s); if (d?.get) Object.defineProperty(window, s, {configurable: true, get() { log.push(s); return d.get.call(window); }}); }
  for (const f of ['open', 'deleteDatabase', 'databases']) wrap(IDBFactory.prototype, f, 'indexedDB');
  if (window.CacheStorage) for (const f of ['open', 'match', 'has', 'keys']) wrap(CacheStorage.prototype, f, 'caches');
  if (window.CookieStore) for (const f of ['set', 'get', 'getAll', 'delete']) wrap(CookieStore.prototype, f, 'cookieStore');
  if (window.ServiceWorkerContainer) wrap(ServiceWorkerContainer.prototype, 'register', 'serviceWorker');
  if (window.StorageManager) wrap(StorageManager.prototype, 'getDirectory', 'opfs');
  const c = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  Object.defineProperty(document, 'cookie', {configurable: true, get() { log.push('cookie read'); return c.get.call(document); }, set(v) { log.push('cookie write'); c.set.call(document, v); }});
  const n = Object.getOwnPropertyDescriptor(Window.prototype, 'name') ?? Object.getOwnPropertyDescriptor(window, 'name');
  if (n?.set) Object.defineProperty(window, 'name', {configurable: true, get: () => n.get.call(window), set(v) { log.push('window.name write'); n.set.call(window, v); }});
  for (const f of ['pushState', 'replaceState']) wrap(History.prototype, f, 'history');
  wrap(window, 'fetch', 'net'); wrap(Navigator.prototype, 'sendBeacon', 'net'); wrap(XMLHttpRequest.prototype, 'open', 'xhr'); wrap(window, 'open', 'window');
  for (const k of ['WebSocket', 'EventSource', 'BroadcastChannel', 'SharedWorker', 'Worker', 'RTCPeerConnection']) if (window[k]) window[k] = new Proxy(window[k], {construct(t, a) { log.push(k); return new t(...a); }});
};
const snapshot = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

/** Everything a visitor can do, including mistakes, both copies, clearing and a reload. */
async function useIt(page) {
  await page.click('#example');
  if (!/\$1,846\.15/.test(await page.locator('#table').innerText())) throw new Error('the example does not show By income $1,846.15');
  await page.locator('.way').evaluateAll((all) => all.forEach((d) => { d.open = true; }));
  await page.fill('#take-0', '4,321.09'); await page.selectOption('#freq-1', 'weekly');
  await page.locator('#gross-more').evaluate((d) => { d.open = true; }); await page.fill('#gross-0', '9000'); await page.fill('#gross-1', '14000');
  await page.check('#basis-gross'); await page.check('#inc-own');
  await page.click('#add-bill'); await page.keyboard.type('Internet'); await page.locator('#bills .money input').last().fill('77.77');
  await page.click('#add-goal'); await page.locator('#goals input[data-r=target]').last().fill('900'); await page.locator('#goals input[data-r=months]').last().fill('7');
  await page.fill('#custom-0', 'abc'); await page.fill('#custom-0', '61.5'); await page.fill('#custom-1', '38.5');
  await page.selectOption('#pick-way', 'proportional');
  if (await page.locator('#parts').isVisible()) await page.click('#parts');
  // force skips Playwright's wait for a steady element (a blocked copy button is aria-disabled on purpose), so wait for the page to settle first
  for (const b of ['#copy-simple', '#copy-full']) {
    await page.locator(b).evaluate((n) => new Promise((done) => {
      let last = NaN, same = 0;
      const step = () => { n.scrollIntoView({block: 'center', behavior: 'instant'}); const y = n.getBoundingClientRect().top; same = y === last ? same + 1 : 0; last = y; if (same >= 3) done(); else requestAnimationFrame(step); };
      step();
    }));
    await page.click(b, {force: true});
  }
  await page.waitForTimeout(50);
  await page.fill('#take-0', '4,3x'); await page.locator('#take-0').blur();
}

for (const dir of copies) {
  const at = `/${dir}${PAGE}`, html = readFileSync(join(root, dir, PAGE, 'index.html'), 'utf8');
  check(`${at} keeps the site's content security policy`, html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
  check(`${at} has no inline script or style`, !/<script(?![^>]*\bsrc=)[^>]*>/.test(html) && !/\sstyle="/.test(html) && !/<style/.test(html));
  const js = readFileSync(join(root, dir, PAGE, 'app.js'), 'utf8');
  const named = js.match(/localStorage|sessionStorage|indexedDB|\.cookie\b|cookieStore|serviceWorker|\bcaches\b|sendBeacon|XMLHttpRequest|\bfetch\(|teb-|location\.(href|hash|search|assign|replace)|pushState|replaceState/g);
  check(`${at} code names no storage, request or address API`, !named, [...new Set(named ?? [])].join(', '));

  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  try {
    await ctx.addInitScript(spy);
    const page = await ctx.newPage(), requests = [], errors = [];
    page.setDefaultTimeout(10_000);
    page.on('request', (r) => requests.push([r.method(), r.url()])); page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.origin + dir + PAGE);
    const url = page.url(), loaded = requests.length;
    await useIt(page);
    const first = await page.evaluate(() => window.__log);
    const later = requests.slice(loaded);
    await page.click('#clear');
    await page.reload(); await page.waitForTimeout(100);
    const all = [...new Set([...first, ...await page.evaluate(() => window.__log)])];
    check(`${at} uses no storage and no way to send, start to finish (observed)`, all.length === 0, all.join(', '));
    check(`${at} requests nothing after it has loaded, and only this site's files before (observed)`, later.length === 0 && requests.every(([m, u]) => m === 'GET' && u.startsWith(srv.origin) && !u.includes('?')), JSON.stringify(later));
    check(`${at} page address never changes`, page.url() === url, page.url());
    check(`${at} sets no cookies`, (await ctx.cookies()).length === 0);
    check(`${at} no page errors`, errors.length === 0, errors.join(' | '));
  } catch (e) { check(`${at} completes`, false, String(e).split('\n')[0]); } finally { await ctx.close(); }
}

// every saved plan of every released version: byte-identical after using the calculator, and still the same plan
const queue = [...fixtures];
await Promise.all(Array.from({length: 4}, async () => { for (let fx = queue.shift(); fx; fx = queue.shift()) {
  const id = `${fx.version} ${fx.scenario}`, ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  try {
    const page = await ctx.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto(`${srv.origin}privacy/`);
    await page.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, fx.storage);
    const before = await snapshot(page);
    for (const dir of copies) { await page.goto(srv.origin + dir + PAGE); await useIt(page); await page.click('#clear'); }
    const ok = before === await snapshot(page) && await page.evaluate(() => sessionStorage.length === 0);
    check(`${id}: saved Blueprint data is byte-identical after using the calculator`, ok);
    if (fx.storage[KEY]) {
      await page.goto(`${srv.origin}blueprint/`);
      const d = diff(fx.expect, await readDisplay(page), ['balance', 'next', 'progress', 'rows', 'ticked', 'tickedDates', 'locked', 'lockMsg', 'miles']);
      check(`${id}: the Blueprint shows the same plan`, d.length === 0, d.join(' | '));
    }
  } catch (e) { check(`${id}: completes`, false, String(e).split('\n')[0]); } finally { await ctx.close(); }
} }));
await browser.close();
srv.close();
done();
