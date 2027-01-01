// Writes the questions in worker/guide.js into the public page, its structured data and the browser's copy.
//   node scripts/faq.mjs           writes them
//   node scripts/faq.mjs --check   fails if they differ
import { readFileSync, writeFileSync } from 'node:fs';
import { GUIDE } from '../worker/guide.js';
const H = 'public/how-it-works.html', J = 'public/src/faq.js', old = readFileSync(H, 'utf8');
const qa = `          <h2>Common questions</h2>\n          <div class="gr qa">\n${GUIDE.map(([id, q, a]) => `          <div id="faq-${id}"><h3>${q}</h3>\n          <p>${a}</p></div>`).join('\n')}\n          </div>\n        </section>`;
let html = old.replace(/          <h2>Common questions<\/h2>[\s\S]*?<\/section>/, () => qa);
html = html.replace(/(<script type="application\/ld\+json">\s*)(\{[\s\S]*?\})(\s*<\/script>)/g, (all, a, body, z) => {
  const o = JSON.parse(body);
  if (o['@type'] !== 'FAQPage') return all;
  o.mainEntity = GUIDE.map(([, q, t]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: t } }));
  return a + JSON.stringify(o, null, 2) + z;
});
const js = `/* Written by scripts/faq.mjs from worker/guide.js. Change it there. */\nconst FAQ = [\n${GUIDE.map(([id, q, a, re, on]) => `  [${JSON.stringify(id)}, ${JSON.stringify(q)}, ${JSON.stringify(a)}, ${re}, ${JSON.stringify(on)}],`).join('\n')}\n];\n`;
if (process.argv[2] === '--check') {
  let now = ''; try { now = readFileSync(J, 'utf8'); } catch {}
  if (html !== old || js !== now) { console.error('The FAQ copies differ. Run: node scripts/faq.mjs'); process.exit(1); }
} else { writeFileSync(H, html); writeFileSync(J, js); }
