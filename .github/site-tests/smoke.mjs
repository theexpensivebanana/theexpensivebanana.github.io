#!/usr/bin/env node
/**
 * Post-deploy smoke test for the live site (v3.4): every page and download answers, the planner bundle on the live site is
 * the one just deployed (same bytes as the repo) and uses the live storage key, the workbook PDF is the 3-page PDF.
 * Usage: node smoke.mjs https://theexpensivebanana.com [repoRoot]
 */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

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
  check('live planner uses the live storage key, never the preview one', app.buf.toString().includes('"teb-"') && !app.buf.toString().includes('teb-preview'));
  const pdf = await get('/downloads/savings-action-plan.pdf');
  check('workbook PDF downloads (3 pages)', pdf.status === 200 && pdf.buf.subarray(0, 4).toString() === '%PDF' && (pdf.buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length === 3);
  for (const n of [1, 2, 3]) { const r = await get(`/assets/workbook/page-${n}-thumb.png`); check(`workbook preview ${n}`, r.status === 200 && r.type.includes('png')); }
  if (results.every(Boolean)) break;
  if (attempt < 6) { console.log(`not all checks pass yet (CDN may be updating); retrying in 30 s (${attempt}/6)`); await new Promise((r) => setTimeout(r, 30_000)); }
}
const failed = results.filter((r) => !r).length;
console.log(`${results.length - failed}/${results.length} smoke checks passed`);
process.exit(failed ? 1 : 0);
