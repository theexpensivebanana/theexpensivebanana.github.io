#!/usr/bin/env node
/**
 * Live verification (read-only): downloads every published file from the live site and compares it byte for byte with a
 * release folder. Run after every deployment and before the next one, from a machine that can reach the site.
 * Usage: node live-compare.mjs <releaseRoot> [https://theexpensivebanana.com]
 */
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const root = process.argv[2], base = (process.argv[3] ?? 'https://theexpensivebanana.com').replace(/\/$/, '');
const files = [];
const walk = (rel) => { for (const e of readdirSync(join(root, rel), {withFileTypes: true})) {
  if (rel === '' && ['.git', '.github', '.nojekyll', 'CNAME'].includes(e.name)) continue; // not served as pages
  const r = rel ? `${rel}/${e.name}` : e.name;
  if (e.isDirectory()) walk(r); else files.push(r);
} };
walk('');
let bad = 0;
for (const f of files.sort()) {
  let why = '';
  try {
    const r = await fetch(`${base}/${f}?verify=${Date.now()}`, {cache: 'no-store', signal: AbortSignal.timeout(30_000)});
    if (r.status !== 200) why = `HTTP ${r.status}`;
    else if (!Buffer.from(await r.arrayBuffer()).equals(readFileSync(join(root, f)))) why = 'different bytes';
  } catch (e) { why = String(e); }
  if (why) { bad++; console.log(`FAIL ${f} · ${why}`); }
}
console.log(`${files.length - bad}/${files.length} live files identical to the release`);
process.exit(bad || !files.length ? 1 : 0);
