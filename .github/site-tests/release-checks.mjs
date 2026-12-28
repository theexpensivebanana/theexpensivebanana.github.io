#!/usr/bin/env node
/**
 * Release checks for a production site folder (v3.4): the planner uses the live storage prefix and never the preview one;
 * no production page carries the preview bar; any preview folder in the repo uses only preview keys (so it can't touch
 * live data); the pages and downloads exist. Usage: node release-checks.mjs <siteRoot>
 */
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';

const root = process.argv[2] ?? '.';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const app = readFileSync(join(root, 'blueprint/app.js'), 'utf8');
check('planner uses the live storage prefix', app.includes('"teb-"') && app.includes('blueprint-v2'));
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
}
const failed = results.filter((r) => !r).length;
console.log(`${results.length - failed}/${results.length} release checks passed`);
process.exit(failed ? 1 : 0);
