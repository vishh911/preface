// Public pages: what a crawler receives, without running any script. Also checks what is and isn't published.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const A = 'http://127.0.0.1:8790', get = async (p) => { const r = await fetch(A + p, { redirect: 'manual' }); return { code: r.status, head: r.headers, text: await r.text() }; };
const one = (s, re) => s.match(re)?.[1];
test('both pages explain the product in plain HTML', async () => {
  const seen = new Set();
  for (const [p, words] of [['/', 'connects your prospect’s work to what you sell'], ['/how-it-works', 'Missing information stays unknown']]) {
    const r = await get(p), t = one(r.text, /<title>([^<]+)/), d = one(r.text, /name="description" content="([^"]+)/);
    assert.equal(r.code, 200);
    assert.ok(t.length < 65 && d.length > 70 && d.length < 165, `${p} title ${t.length}, description ${d.length}`);
    assert.equal(r.text.match(/<h1[ >]/g).length, 1);
    assert.ok(r.text.includes(words) && /<html lang="en">/.test(r.text) && !/noindex/.test(r.text));
    for (const k of ['og:title', 'og:description', 'og:type']) assert.ok(r.text.includes(`property="${k}"`), k);
    for (const [, j] of r.text.matchAll(/ld\+json">([\s\S]*?)<\/script>/g)) { assert.equal(JSON.parse(j)['@context'], 'https://schema.org'); assert.ok(!/"(aggregate)?rating|"review"/i.test(j), 'no invented ratings or reviews'); }
    seen.add(t);
  }
  assert.equal(seen.size, 2);
});
test('every question in the structured data is on the page', async () => {
  const { text } = await get('/how-it-works');
  for (const q of JSON.parse(one(text, /ld\+json">([\s\S]*?)<\/script>/)).mainEntity) assert.ok(text.includes(`<h3>${q.name}</h3>`) && text.includes(`<p>${q.acceptedAnswer.text}</p>`), q.name);
});
test('crawlers: pages open to search and AI search, research closed', async () => {
  const r = await get('/robots.txt');
  for (const a of ['Googlebot', 'OAI-SearchBot', '\\*']) assert.match(r.text, new RegExp(`User-agent: ${a}\nAllow: /\nDisallow: /api/`));
  assert.match((await get('/api/runs')).head.get('x-robots-tag'), /noindex/);
  const gone = await get('/no-such-page');
  assert.equal(gone.code, 404);
  assert.match(gone.text, /noindex/);
});
test('headers on pages', async () => {
  const h = (await get('/')).head;
  assert.match(h.get('content-security-policy'), /script-src 'self'/);
  assert.equal(h.get('x-frame-options'), 'DENY');
});
test('only the intended files are public', async () => {
  const all = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? all(join(d, f)) : [join(d, f)]));
  assert.deepEqual(all('public').filter((f) => !/\.(html|css|js|svg|png|woff2|txt|xml)$/.test(f) && f !== 'public/_headers'), []);
  for (const p of ['/.dev.vars', '/worker/index.js', '/wrangler.jsonc', '/private/recorded.json', '/CLAUDE.md', '/package.json', '/.git/config']) assert.equal((await get(p)).code, 404, p);
});
test('recorded examples never reach the server code', () => {
  for (const f of readdirSync('worker')) assert.ok(!/Razorpay|Khilan|Shashank|SAMPLE/i.test(readFileSync('worker/' + f, 'utf8')), f);
});
test('the address script fills every place once, and can be changed or cleared', () => {
  const d = mkdtempSync(join(tmpdir(), 'preface-'));
  cpSync('public', join(d, 'public'), { recursive: true });
  const run = (...a) => execFileSync('node', [join(process.cwd(), 'scripts/site.mjs'), ...a], { cwd: d, stdio: 'pipe' }).toString(), f = (n) => readFileSync(join(d, 'public', n), 'utf8');
  run('--clear');
  const plain = f('index.html');
  assert.throws(() => run('--check'));
  for (const bad of ['http://x.dev', 'https://x.dev/page', 'x.dev', 'https://localhost']) assert.throws(() => run(bad), bad);
  run('https://one.example.dev');
  run('https://two.example.dev');
  assert.match(run('--check'), /two\.example\.dev/);
  assert.equal(f('index.html').match(/rel="canonical"/g).length, 1);
  assert.ok(!['index.html', 'how-it-works.html', 'robots.txt', 'sitemap.xml'].some((n) => f(n).includes('one.example')));
  assert.equal(JSON.parse(one(f('index.html'), /ld\+json">([\s\S]*?)<\/script>/)).url, 'https://two.example.dev/');
  run('--clear');
  assert.equal(f('index.html'), plain);
});

test('the FAQ is the same on the page, in its structured data and in the assistant', async () => { const { execFileSync } = await import('node:child_process'); execFileSync('node', ['scripts/faq.mjs', '--check']); });
