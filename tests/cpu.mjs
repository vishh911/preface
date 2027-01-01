// CPU time of each request in a run, on the longest pages allowed. Cloudflare's free plan allows 10 ms a request.
// Runs the real stages in Node against the stand-in, with each page padded to 30,000 characters. A guide, not the live figure: Cloudflare's machines differ.
import { newRun, step } from '../worker/pipeline.js';
const env = { TAVILY_BASE: 'http://127.0.0.1:8799', GROQ_BASE: 'http://127.0.0.1:8799', TAVILY_API_KEY: 'test', GROQ_API_KEY: 'test', MODEL_MAIN: 'x-120b', MODEL_LIGHT: 'x-20b', ENVIRONMENT: 'test' };
const real = fetch, bodies = new Map(), filler = Array.from({ length: 900 }, (_, i) => `## Update ${i}\n\n[Read more](https://x.test/${i}) The team at the company published another note about orders, returns and “support” for shops in region ${i}, with details for partners and customers.`).join('\n\n');
globalThis.fetch = async (u, o) => {
  const r = await real(u, o), c = process.cpuUsage(), j = await r.json();
  if (String(u).endsWith('/extract')) for (const x of j.results) x.raw_content = (x.raw_content + '\n\n' + filler).slice(0, 90000);
  const t = JSON.stringify(j), d = process.cpuUsage(c);
  mine += (d.user + d.system) / 1000; // the padding itself isn't the app's work
  return new Response(t, { status: r.status, headers: r.headers });
};
let mine = 0;
const worst = {}, first = {};
for (let n = 0; n < 12; n++) {
  const r = newRun('a'.repeat(20), { name: 'Dana Reyes', company: `Heavy${String.fromCharCode(65 + n).repeat(4)}`, title: '', domain: '', offer: 'We test how AI assistants handle ambiguous requests before release.', rules: [], roles: '' }, Date.now());
  let pool = {}, row = JSON.stringify(r), prow = '{}';
  for (let i = 0; i < 30; i++) {
    mine = 0;
    const c = process.cpuUsage(), x = JSON.parse(row);
    pool = JSON.parse(prow);
    const ph = x.phase === 'read' && !Object.keys(pool).some((k) => k[0] === '~') ? 'download' : x.phase;
    await step(env, x, pool);
    row = JSON.stringify(x); prow = JSON.stringify(pool);
    const u = process.cpuUsage(c), ms = (u.user + u.system) / 1000 - mine;
    if (n === 0) first[ph] = Math.max(first[ph] || 0, ms); else if (n > 3) (worst[ph] ||= []).push(ms);
    if (x.status !== 'running') { if (n === 11) console.log('ended as', x.status, 'pages', Object.values(x.sources).filter((s) => s.state === 'read').length, x.stop?.note || ''); break; }
  }
}
for (const [k, l] of Object.entries(worst)) { l.sort((a, b) => a - b); console.log(k.padEnd(9), 'typical', l[l.length >> 1].toFixed(1), 'ms, highest', l.at(-1).toFixed(1), 'ms, cold', first[k].toFixed(1), 'ms'); }
