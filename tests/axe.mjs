// Automated accessibility rules (axe-core, WCAG 2.2 A and AA) on every main screen, light and dark, desktop and phone
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const runs = JSON.parse(readFileSync('private/fixtures.json')), b = await chromium.launch();
let bad = 0, n = 0;
for (const [w, dark] of [[1440, 0], [1440, 1], [390, 0], [390, 1]]) {
  const p = await (await b.newContext({ reducedMotion: 'reduce', bypassCSP: true, colorScheme: dark ? 'dark' : 'light', viewport: { width: w, height: 844 } })).newPage();
  await p.route('**/api/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ready":true,"runs":[]}' }));
  await p.goto('http://127.0.0.1:8790/');
  await p.waitForFunction(() => S.load === 'ok');
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  for (const v of ['new', 'target', 'how', 'next', 'import', 'history', ...runs.map((r) => r.tag)]) {
    await p.evaluate(([v, all]) => { S.ref = 0; S.talk = {}; S.panel = 0; S.im = null; if (v === 'import') { S.im = { name: 'a.csv', ...mapRows([['Name', 'Company'], ['Ana Silva', 'Acme'], ['', 'Acme']]) }; recheck(S.im); } window.AFTER = () => { const r = run(); if (r && !live(r)) { ACT.talk(); ACT.tq('unknown'); if (r.draft) ACT.tq('shorter'); render(); } }; S.exp = { co: 1, pe: 1, no: 1, ot: 1 }; if (v === 'target') { S.view = 'new'; S.ref = S.exs = 1; S.form.needs = 'Must sell online'; } else if (['new', 'history', 'how', 'next', 'import'].includes(v)) { S.exs = 0; S.form = blank(); S.view = v; S.runs = v === 'history' ? all.map(ready) : []; } else { const r = ready(all.find((x) => x.tag === v)); S.runs = [r]; show(r); } render(); }, [v, runs]);
    await p.evaluate(() => { if (S.view === 'run') AFTER(); });
    await p.waitForTimeout(300);
    const out = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0].target} ${x.nodes[0].failureSummary.split('\n')[1] || ''}`)));
    n++;
    if (out.length) { bad++; console.log('FAIL', w, dark ? 'dark' : 'light', v, out); }
  }
}
for (const path of ['how-it-works', 'not-a-page']) for (const [w, c] of [[1440, 'light'], [375, 'dark']]) {
  const p = await (await b.newContext({ bypassCSP: true, colorScheme: c, viewport: { width: w, height: 844 } })).newPage();
  await p.goto('http://127.0.0.1:8790/' + path);
  await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const out = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((x) => x.id + ' ' + x.nodes[0].target)));
  n++;
  if (out.length || await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) { bad++; console.log('FAIL', w, c, path, out); }
}
await b.close();
console.log(`axe: ${n - bad} of ${n} screens have no violations`);
process.exitCode = bad ? 1 : 0;
