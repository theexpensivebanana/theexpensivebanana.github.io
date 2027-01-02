#!/usr/bin/env node
/**
 * Post-deploy smoke test for the live site (v3.4): every page and download answers, the planner bundle on the live site is
 * the one just deployed (same bytes as the repo) and uses the live storage key, the workbook PDF is the 3-page PDF.
 * Usage: node smoke.mjs https://theexpensivebanana.com [repoRoot]
 */
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {mentionsLiveKey} from './lib.mjs';

const base = (process.argv[2] ?? 'https://theexpensivebanana.com').replace(/\/$/, '');
const repo = process.argv[3] ?? '.';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const get = async (p) => {
  try { const r = await fetch(`${base}${p}?smoke=${Date.now()}`, {cache: 'no-store', headers: {'user-agent': 'teb-smoke-test'}}); return {status: r.status, buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') ?? ''}; }
  catch (e) { return {status: 0, buf: Buffer.from(String(e)), type: ''}; }
};
const sha = (b) => createHash('sha256').update(b).digest('hex');
for (let attempt = 1; attempt <= 6; attempt++) {
  results.length = 0;
  for (const p of ['/', '/blueprint/', '/workbook/', '/methodology/', '/privacy/']) {
    const r = await get(p);
    check(`${p} answers 200 with the site header`, r.status === 200 && r.buf.toString().includes('class="site-head"'), String(r.status));
  }
  const app = await get('/blueprint/app.js');
  const local = readFileSync(join(repo, 'blueprint/app.js'));
  check('live planner bundle = the deployed commit', app.status === 200 && sha(app.buf) === sha(local), `${sha(app.buf).slice(0, 12)} vs ${sha(local).slice(0, 12)}`);
  check('live planner uses the live storage key, never the preview one', mentionsLiveKey(app.buf.toString()) && !app.buf.toString().includes('teb-preview'));
  // the Split Calculator, once it is part of the release being checked
  if (existsSync(join(repo, 'money-together/split/index.html'))) for (const f of ['index.html', 'app.js', 'style.css']) {
    const r = await get(`/money-together/split/${f === 'index.html' ? '' : f}`);
    check(`live Split Calculator ${f} = the deployed commit`, r.status === 200 && sha(r.buf) === sha(readFileSync(join(repo, 'money-together/split', f))), String(r.status));
  }
  // the Money Together section, once it is part of the release being checked
  for (const [d, files] of [['unclaimed-money', ['index.html', 'style.css']], ['subscriptions', ['index.html', 'app.js', 'style.css']], ['debt-payoff', ['index.html', 'app.js', 'style.css']], ['car-costs', ['index.html', 'app.js', 'style.css']], ['retirement', ['index.html', 'style.css']], ['retirement/little-or-nothing-saved', ['index.html', 'page.js', 'style.css']], ['retirement/helping-a-parent', ['index.html', 'page.js', 'style.css']], ['retirement/monthly-gap', ['index.html', 'app.js', 'page.js', 'style.css']], ['money-together/retirement', ['index.html', 'print.js', 'style.css']]]) if (existsSync(join(repo, d, 'index.html'))) for (const f of files) {
    const r = await get(`/${d}/${f === 'index.html' ? '' : f}`);
    check(`live ${d} ${f} = the deployed commit`, r.status === 200 && sha(r.buf) === sha(readFileSync(join(repo, d, f))), String(r.status));
  }
  if (existsSync(join(repo, 'money-together/index.html'))) for (const [u, f] of [['', 'index.html'], ['style.css', 'style.css'], ['accounts/', 'accounts/index.html'], ['talk/', 'talk/index.html'], ['talk/app.js', 'talk/app.js'], ['talk/style.css', 'talk/style.css'], ...['wedding', 'paycheck', 'home'].filter((d) => existsSync(join(repo, 'money-together', d))).flatMap((d) => [[`${d}/`, `${d}/index.html`], [`${d}/app.js`, `${d}/app.js`], [`${d}/style.css`, `${d}/style.css`]])]) {
    const r = await get(`/money-together/${u}`);
    check(`live Money Together ${f} = the deployed commit`, r.status === 200 && sha(r.buf) === sha(readFileSync(join(repo, 'money-together', f))), String(r.status));
  }
  // the short addresses, once they are part of the release being checked
  if (existsSync(join(repo, 'car/index.html'))) for (const d of ['car', 'home', 'debt', 'family', 'money']) { const r = await get(`/${d}`); check(`live /${d} = the deployed commit`, r.status === 200 && sha(r.buf) === sha(readFileSync(join(repo, d, 'index.html'))), String(r.status)); }
  const pdf = await get('/downloads/savings-action-plan.pdf');
  check('workbook PDF downloads (3 pages)', pdf.status === 200 && pdf.buf.subarray(0, 4).toString() === '%PDF' && (pdf.buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length === 3);
  for (const n of [1, 2, 3]) { const r = await get(`/assets/workbook/page-${n}-thumb.png`); check(`workbook preview ${n}`, r.status === 200 && r.type.includes('png')); }
  if (results.every(Boolean)) break;
  if (attempt < 6) { console.log(`not all checks pass yet (CDN may be updating); retrying in 30 s (${attempt}/6)`); await new Promise((r) => setTimeout(r, 30_000)); }
}
const failed = results.filter((r) => !r).length;
console.log(`${results.length - failed}/${results.length} smoke checks passed`);
process.exit(failed ? 1 : 0);
