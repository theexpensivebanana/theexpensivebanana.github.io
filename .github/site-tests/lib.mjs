/**
 * Shared helpers for the saved-progress compatibility suite (v3.4). Self-contained (Node + Playwright only) so the same
 * files run in the studio repo and, unchanged, in the public website repo's deploy gate (.github/site-tests/).
 */
import {createServer} from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {extname, join} from 'node:path';

export const KEY = 'teb-blueprint-v2';
const TYPES = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.pdf': 'application/pdf', '.json': 'application/json'};

/** A static server whose root can be switched (same origin = same browser storage). */
export async function serve(root) {
  const s = {root};
  const server = createServer((req, res) => {
    let p = join(s.root, decodeURIComponent((req.url ?? '/').split('?')[0]));
    if (p.endsWith('/')) p = join(p, 'index.html');
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'content-type': TYPES[extname(p)] ?? 'application/octet-stream'});
    res.end(readFileSync(p));
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  s.origin = `http://127.0.0.1:${server.address().port}/`;
  s.close = () => server.close();
  return s;
}

/** What a visitor sees of their plan: the oracle for "identical plans, ticks, totals and next deposit". */
export const readDisplay = (page) => page.evaluate(() => {
  const el = (id) => document.getElementById(id);
  const t = (id) => (el(id)?.textContent ?? '').trim().replace(/\s+/g, ' ');
  const shown = (id) => { const e = el(id); return !!e && !e.hidden && e.offsetParent !== null; };
  const pressed = (id) => el(id)?.getAttribute('aria-pressed') === 'true';
  return {
    path: pressed('path-goal') ? 'goal' : pressed('path-afford') ? 'afford' : null,
    balance: el('balance').value,
    targetLine: t('target-line'),
    amounts: Array.from(document.querySelectorAll('#amounts .amt-box')).map((b) => b.textContent.trim().replace(/\s+/g, ' ')),
    next: t('next'),
    progress: t('progress'),
    rows: document.querySelectorAll('#ticks input').length,
    ticked: document.querySelectorAll('#ticks input:checked').length,
    tickedDates: Array.from(document.querySelectorAll('#ticks input:checked')).map((i) => i.parentElement.textContent.trim().replace(/\s+/g, ' ')),
    locked: el('balance').disabled,
    lockMsg: shown('lock') ? t('lock-msg') : '',
    track: el('track').value,
    affordOut: t('afford-out'),
    miles: Array.from(document.querySelectorAll('#miles li')).map((li) => li.textContent.trim().replace(/\s+/g, ' ')),
    // v3.4.1+: the carried-forward breakdown ('' when not shown); older fixtures don't record it
    breakdown: el('breakdown') && !el('breakdown').hidden ? t('breakdown') : '',
  };
});
/** The fields that describe the tracked plan itself (compared even after an engine or data change). */
export const TRACKED = ['next', 'progress', 'rows', 'ticked', 'tickedDates', 'locked', 'lockMsg', 'miles', 'balance'];

/** Seeds a fixture's storage before the page's own script runs (once per context). */
export const seed = async (ctx, storage) => ctx.addInitScript((data) => {
  if (sessionStorage.getItem('__seeded')) return;
  sessionStorage.setItem('__seeded', '1');
  for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
}, storage);

/** Fields the expected side doesn't record (older fixtures) are skipped. */
export const diff = (a, b, fields) => fields.filter((f) => a[f] !== undefined && JSON.stringify(a[f]) !== JSON.stringify(b[f])).map((f) => `${f}: ${JSON.stringify(b[f])} ≠ ${JSON.stringify(a[f])}`);
