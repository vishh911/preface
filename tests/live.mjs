// One real run against the local or public app. Uses real quota: 4 search credits and 4 model calls.
//   node tests/live.mjs "Name" "Company" "Title" "domain" "Offer" [base address]
const [name, company, title = '', domain = '', offer, A = 'http://localhost:8787'] = process.argv.slice(2);
let cookie = '';
const call = async (m, p, body) => { const r = await fetch(A + '/api/runs' + p, { method: m, headers: { origin: A, 'content-type': 'application/json', ...(cookie && { cookie }) }, body: JSON.stringify(body || {}) }); cookie ||= r.headers.get('set-cookie')?.split(';')[0] || ''; return r.json(); };
const t0 = Date.now(), s = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
let x = await call('POST', '', { p: { name, company, title, domain, offer, roles: process.env.ROLES || '', rules: JSON.parse(process.env.RULES || '[]') }, key: crypto.randomUUID() });
if (x.error) { console.log(x.error); process.exit(1); }
let n = 0;
while (x.run.status === 'running') { x = await call('POST', `/${x.run.id}/advance`); if (x.error) { console.log(x.error); break; } for (const e of x.run.events.slice(n)) console.log(s(), `[${e.g}]`, e.q || (e.s && x.run.sources[e.s].url) || e.what, '->', e.out, e.list?.join(' | ') || ''); n = x.run.events.length; if (x.wait) { console.log(s(), 'rate limit, waiting', x.wait); await new Promise((r) => setTimeout(r, x.wait * 1000)); } }
const r = x.run;
console.log('\nSTATUS', r.status, JSON.stringify(r.stop), JSON.stringify(r.use), s());
if (r.account) { console.log('ACCOUNT', r.account.tier, r.account.prov ? 'provisional' : '', r.account.why); for (const c of r.account.list) console.log('  ', c.k, c.t, '=>', c.state, '|', c.note, '|', (c.quote || '').slice(0, 90)); console.log('PERSON', JSON.stringify(r.persona)); }
for (const s of Object.values(r.sources)) console.log('  ', s.id, s.state, s.title.slice(0, 110));
for (const f of r.findings) console.log(`- ${f.id === r.used ? '*' : ' '} ${f.st} [${r.sources[f.s].label}, ${r.sources[f.s].date}] ${f.fact}\n    said: ${f.said} | "${f.quote}"\n    person ${f.p} | offer ${f.o}\n    ${f.why}`);
if (r.draft) console.log('\nSubject:', r.draft.subject, '\n\n' + r.draft.body, '\n\nwords', r.draft.body.split(/\s+/).length);
