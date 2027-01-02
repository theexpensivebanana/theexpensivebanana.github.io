#!/usr/bin/env node
/** Deploy gate for the same kind of static page: Life After Work, Together (/money-together/retirement/). Nothing stored, sent, typed or put in the address, whatever is opened. Usage: node retirement-talk-gate.mjs --root <site> */
import {chromium} from 'playwright';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {serve} from './lib.mjs';
import {spy} from './spy.mjs';
const i = process.argv.indexOf('--root'), root = i > 0 ? process.argv[i + 1] : '.', results = [], check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d && !ok ? ` · ${d}` : ''}`); };
const done = () => { const bad = results.filter((r) => !r).length; console.log(`${results.length - bad}/${results.length} retirement conversation checks passed`); process.exit(bad ? 1 : 0); };
const P = ['money-together/retirement/'], hubFile = join(root, 'money-together/index.html'), hub = existsSync(hubFile) ? readFileSync(hubFile, 'utf8') : '';
if (!existsSync(join(root, P[0], 'index.html'))) { check('the conversation is not in this build, and nothing links to it', !existsSync(join(root, P[0])) && !hub.includes('href="retirement/"')); done(); }
check('the hub lists it once', hub.split('href="retirement/"').length === 2);
for (const p of P) { const h = readFileSync(join(root, p, 'index.html'), 'utf8'); check(`${p}: security policy kept; no fields, no inline script, no address fragments`, h.includes("connect-src 'none'") && !/<(input|textarea|select|form)\b/.test(h) && !/<script(?![^>]*\bsrc=)/.test(h) && !/href="#/.test(h)); }
check('no characters or pictures in the page', !/<(img|svg|picture|canvas)\b/.test(/<main[\s\S]*<\/main>/.exec(readFileSync(join(root, P[0], 'index.html'), 'utf8'))[0]));
const srv = await serve(root), b = await chromium.launch(), c = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}), p = await c.newPage(), sent = [];
try {
  p.setDefaultTimeout(10_000); await p.addInitScript(spy); p.on('request', (r) => sent.push(r.url()));
  for (const path of P) {
    await p.goto(srv.origin + path); await p.evaluate(() => document.fonts.ready); const n = sent.length, all = p.locator('main details > summary');
    for (let k = 0; k < await all.count(); k++) await all.nth(k).click(); await p.waitForTimeout(100);
    const log = await p.evaluate(() => window.__log);
    check(`${path}: opening everything stores nothing, sends nothing and leaves the address alone (observed)`, !log.length && sent.length === n && p.url() === srv.origin + path && !(await c.cookies()).length && await p.evaluate(() => !localStorage.length && !sessionStorage.length), JSON.stringify([log, sent.slice(n)]));
  }
} catch (e) { check('completes', false, String(e).split('\n')[0]); }
await b.close(); srv.close(); done();
