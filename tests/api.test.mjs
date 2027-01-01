// Runs the real Worker and a local D1 database against the stand-in services.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const A = 'http://127.0.0.1:8790', LOW = 'http://127.0.0.1:8791';
const OFFER = 'We test how AI assistants handle ambiguous requests before release.';
const tag = Math.random().toString(36).slice(2, 7);
const visitor = (base = A) => {
  let cookie = '';
  const call = async (m, path = '', body, head = {}) => {
    const r = await fetch(base + '/api/runs' + path, { method: m, headers: { origin: base, 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...head }, body: m === 'GET' || m === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const c = r.headers.get('set-cookie');
    if (c) { call.set = c; cookie = c.split(';')[0]; }
    return { code: r.status, head: r.headers, ...(await r.json()) };
  };
  call.start = (company, more = {}, key = crypto.randomUUID(), from = null) => call('POST', '', { p: { name: 'Dana Reyes', company: `${company} ${tag}`, title: '', domain: '', offer: OFFER, ...more }, key, from });
  call.go = async (id) => { for (let i = 0; i < 30; i++) { const x = await call('POST', `/${id}/advance`); assert.ok(x.run, JSON.stringify(x.error)); if (x.run.status !== 'running') return x.run; if (x.wait) await new Promise((r) => setTimeout(r, x.wait * 1000)); } throw Error('never finished'); };
  call.full = async (...a) => call.go((await call.start(...a)).run.id);
  return call;
};
const calls = async () => (await fetch('http://127.0.0.1:8799/calls')).json();
const all = { concurrency: 4 };
test('runs', all, async (t) => {
  await t.test('happy path: real stages, grounded draft, sources counted once', async () => {
    const v = visitor(), r = await v.full('Northwind');
    assert.equal(r.status, 'review');
    assert.deepEqual([...new Set(r.events.map((e) => e.g))], [0, 1, 2, 3, 4, 5, 6, 7]);
    const f = r.findings.find((x) => x.id === r.used);
    assert.equal(f.name, 'Order changes');
    assert.ok(r.draft.body.startsWith('Hi Dana,\n\nI saw that customers can ask Juno'));
    const c = r.draft.cl.find((x) => x.t === 'fact');
    assert.equal(r.draft.body.slice(c.s, c.e), c.x);
    assert.ok(r.events.some((e) => e.dup?.length));
    assert.ok(Object.values(r.sources).every((s) => !s.url.includes('linkedin') && !s.url.includes('utm_')));
    assert.ok(Object.values(r.sources).some((s) => s.also?.length), 'syndicated copy grouped');
    assert.ok(r.use.credits <= 4 && r.use.searches === 3, JSON.stringify(r.use));
    assert.equal(r.p.title, 'Chief Product Officer');
    assert.match(r.sources[f.s].date, /20\d\d/);
    assert.ok(!JSON.stringify(r).includes('previous instructions'), 'hostile text never reaches the page');
    assert.ok(r.events.some((e) => /aimed at AI tools/.test(e.out)));
  });
  await t.test('exception 1: outdated title pauses, then resumes with no new search', async () => {
    const v = visitor(), r = await v.full('Changed', { title: 'Head of Payments' });
    assert.equal(r.status, 'confirm');
    assert.equal(r.stop.current, 'Chief Product Officer');
    assert.ok(r.stop.src && r.stop.past && !r.draft);
    const before = r.use.credits;
    await v('POST', `/${r.id}/confirm`);
    const d = await v.go(r.id);
    assert.equal(d.status, 'review');
    assert.equal(d.use.credits, before);
    assert.equal(d.p.title, 'Chief Product Officer');
  });
  await t.test('equivalent titles do not pause', async () => assert.equal((await visitor().full('Same', { title: 'CPO' })).status, 'review'));
  await t.test('exception 2: news that quotes someone else is never credited to the prospect', async () => {
    const r = await visitor().full('Wrongpick'), f = r.findings.find((x) => x.name === 'Returns desk');
    assert.equal(f.st, 'aside');
    assert.equal(f.p[0], 0);
    assert.match(f.p[1], /credits Omar Quill, not Dana/);
    assert.notEqual(r.used, f.id);
    assert.equal(r.status, 'review');
  });
  await t.test('exception 3: no link to the offer holds outreach, then reuses sources for a new offer', async () => {
    const v = visitor(), r = await v.full('Docks', { offer: 'We schedule warehouse loading docks for carriers.' });
    assert.equal(r.status, 'hold');
    assert.ok(!r.draft && /loading docks/.test(r.stop.gap));
    const s = await v.start('Docks', {}, undefined, r.id), n = await v.go(s.run.id);
    assert.equal(n.status, 'review');
    assert.equal(n.use.searches, 1);
    assert.ok(n.events.some((e) => /reused from your research/.test(e.out)));
    assert.equal((await v('GET', '/' + r.id)).run.status, 'hold');
  });
  await t.test('targeting: tiers, exclusions, unknowns and a changed ICP', async () => {
    const v = visitor(), R = (...l) => ({ rules: l.map(([k, t]) => ({ k, t })) });
    const a = await v.full('Fitting', R(['must', 'Sells online'], ['prefer', 'Based in Peru']));
    assert.deepEqual([a.status, a.account.tier, a.account.prov], ['review', 1, 0]);
    assert.ok(a.account.list[0].quote.includes('cancel an order') && a.sources[a.account.list[0].s], 'a supported criterion shows its passage');
    const b = await v.full('Banned', R(['exclude', 'Runs a returns desk'], ['must', 'Sells online']));
    assert.deepEqual([b.status, b.stop.kind, b.account.tier, b.draft], ['hold', 'excluded', 3, null]);
    const c = await v.full('Guessy', R(['must', 'Something made up']));
    assert.deepEqual([c.account.tier, c.account.list[0].state, c.status], [0, 'uncertain', 'review'], 'a verdict citing no real passage is not believed');
    const d = await v.full('Plain');
    assert.deepEqual([d.account.prov, d.account.tier], [1, 1]);
    // Same offer, new targeting: earlier fit is not carried over, pages are reused
    const e = await v.go((await v.start('Banned', R(['must', 'Sells online']), undefined, b.id)).run.id);
    assert.deepEqual([e.status, e.account.tier, e.use.searches], ['review', 1, 1]);
    assert.equal((await v('GET', '/' + b.id)).run.status, 'hold', 'the old run is untouched');
  });
  await t.test('Tier 1 with no reason to write is held', async () => {
    const r = await visitor().full('Hookless', { offer: 'We schedule warehouse loading docks for carriers.', rules: [{ k: 'must', t: 'Sells online' }] });
    assert.deepEqual([r.status, r.stop.kind, r.account.tier], ['hold', 'hold', 1]);
  });
  await t.test('seller notes stay out of planning and search', async () => {
    const r = await visitor().full('Notes', { rules: [{ k: 'note', t: 'We are Zebrafinch Labs' }] });
    assert.ok(!JSON.stringify(r.events).includes('Zebrafinch'));
  });
  await t.test('a colleague reuses company pages only with the same website', async () => {
    const v = visitor(), site = `colleague${tag}.com`, a = await v.full('Colleague', { domain: site });
    const b = (await v.start('Colleague', { name: 'Omar Quill', domain: site })).run;
    assert.ok(Object.values(b.sources).length && Object.values(b.sources).every((s) => s.kept), 'kept pages');
    assert.ok(!b.findings.length && !b.draft && b.events.length === 0);
    const d = await v.go(b.id);
    assert.equal(d.use.searches, 2);
    assert.equal(new Set(Object.values(d.sources).map((s) => s.url)).size, Object.keys(d.sources).length);
    assert.equal(d.draft, null, 'nothing about Dana is carried to Omar');
    assert.deepEqual((await v.start('Colleague', { name: 'Third Person' })).run.sources, {});
    assert.equal(a.status, 'review');
  });
  await t.test('a changed person never reuses sources', async () => {
    const v = visitor(), r = await v.full('Swap'), s = await v.start('Swap', { name: 'Someone Else', offer: 'Different offer entirely, truly.' }, undefined, r.id);
    assert.deepEqual(s.run.sources, {});
    assert.equal((await v.go(s.run.id)).status, 'who');
  });
  await t.test('nobody found asks for detail, and is not a technical failure', async () => { const r = await visitor().full('Nobody'); assert.equal(r.status, 'who'); assert.ok(!r.stop.why); });
  await t.test('invented quotes and passage IDs are dropped', async () => {
    const r = await visitor().full('Invented');
    assert.equal(r.status, 'hold');
    assert.ok(!JSON.stringify(r.findings).includes('forty percent'));
    assert.ok(r.events.some((e) => /2 suggestions dropped/.test(e.out)));
  });
  await t.test('an overclaim is removed before the draft is shown', async () => { const r = await visitor().full('Overclaim'); assert.ok(!/struggles/.test(r.draft.body)); assert.ok(r.events.some((e) => /narrowed/.test(e.out))); });
  await t.test('changed employer pauses and names the new one', async () => { const r = await visitor().full('Moved'); assert.deepEqual([r.status, r.stop.moved, r.draft], ['confirm', 'Fernhill', null]); });
  await t.test('a namesake on pages that never mention the company is not accepted', async () => { const r = await visitor().full('Namesake'); assert.deepEqual([r.status, r.draft], ['who', null]); });
  await t.test('a specific event wins over a general remark the model preferred', async () => { const r = await visitor().full('Vaguepick'), f = r.findings.find((x) => x.id === r.used); assert.equal(f.name, 'Order changes'); assert.match(f.best, /specific/); });
  await t.test('news more than two years old is never the opening', async () => { const r = await visitor().full('Stale'), f = r.findings.find((x) => x.name === 'Order changes'); assert.equal(r.status, 'hold'); assert.match(f.why, /too old/); });
  await t.test('a set-aside finding gives the failed check as its reason, never praise', async () => { const r = await visitor().full('Northwind'), f = r.findings.find((x) => x.name === 'Returns desk'); assert.equal(f.why, 'The page credits Omar Quill, not Dana.'); });
  await t.test('the assistant answers from the guide and this visitor’s own results only', async () => {
    const v = visitor(), r = await v.full('Listed'), ask = (q, w = v) => w('POST', '/ask', { q });
    assert.equal((await ask('What does Juno do for shoppers?')).answer?.refs?.length || 0, 0, 'no passages without an open result');
    assert.ok((await ask('explain technographic fit')).answer.ok);
    assert.equal((await ask('xqzv plmk', visitor())).answer.ok, 0, 'nothing relevant and nothing saved: no model call');
    assert.equal((await ask(' ')).code, 422);
    for (let i = 0; i < 8; i++) await ask('explain technographic fit');
    assert.equal((await ask('explain technographic fit')).code, 429);
    assert.equal(r.status, 'review');
  });
  await t.test('the list says how much new research is left', async () => {
    const v = visitor(), a = (await v('GET', '')).left; await v.full('Counted'); const b = (await v('GET', '')).left;
    assert.ok(Number.isInteger(a) && b < a);
  });
  await t.test('questions: grounded in this run only, refused without evidence, no search', async () => {
    const v = visitor(), r = await v.full('Curious'), ask = async (q) => v('POST', `/${r.id}/ask`, { q }), a = await calls();
    const good = await ask('What does Juno do?');
    assert.ok(good.answer.ok && good.answer.refs.length && good.answer.refs.every((x) => r.sources[x.s]));
    assert.equal((await ask('What is the weather like there?')).answer.ok, 0);
    assert.equal((await ask('Anything unsourced?')).answer.ok, 0, 'an invented reference is refused');
    assert.equal((await ask('What is their revenue?')).answer.ok, 0, 'a number the evidence lacks is refused');
    assert.equal((await ask('are you busy')).code, 503);
    assert.equal((await ask('  ')).code, 422);
    assert.equal((await ask('x'.repeat(301))).code, 422);
    assert.equal((await visitor()('POST', `/${r.id}/ask`, { q: 'What does Juno do?' })).code, 404);
    const b = await calls();
    assert.equal(b.judgement - a.judgement >= 0 && (await v('GET', `/${r.id}`)).run.use.searches, r.use.searches);
    for (let i = 0; i < 4; i++) await ask('What does Juno do?');
    assert.equal((await ask('What does Juno do?')).code, 429, 'eight typed questions a run');
  });
  await t.test('the pitch never goes to the search engine', async () => { const r = await visitor().full('Leaky'); assert.ok(r.events.filter((e) => e.q).every((e) => !e.q.includes('ambiguous requests before'))); });
});
test('service failures', all, async (t) => {
  await t.test('all searches down: failure, not a verdict, and retry works', async () => {
    const v = visitor(), r = await v.full('Outage');
    assert.equal(r.status, 'failed');
    assert.equal(r.stop.service, 'Tavily');
    assert.equal(r.use.credits, 0);
    await v('POST', `/${r.id}/retry`);
    assert.equal((await v.go(r.id)).status, 'review');
  });
  await t.test('one search or page down: continues and says so', async () => {
    const a = await visitor().full('Halfsearch'), b = await visitor().full('Onepage');
    assert.ok(a.status === 'review' && a.events.some((e) => e.g === 2 && e.bad));
    assert.ok(b.events.some((e) => e.g === 3 && e.bad));
  });
  await t.test('no page opens: failure, then retry keeps the searches', async () => {
    const v = visitor(), r = await v.full('Unreadable');
    assert.equal(r.stop.why, 'unreadable');
    await v('POST', `/${r.id}/retry`);
    const d = await v.go(r.id);
    assert.equal(d.status, 'review');
    assert.equal(d.use.searches, 3);
  });
  await t.test('short rate limit waits and continues', async () => { const r = await visitor().full('Busy'); assert.equal(r.status, 'review'); });
  await t.test('daily limit stops clearly', async () => { const r = await visitor().full('Dailycap'); assert.deepEqual([r.status, r.stop.why, r.stop.service], ['failed', 'limit', 'Groq']); });
  await t.test('larger model used up for the day: the smaller one finishes and the run says so', async () => { const r = await visitor().full('Maincap'); assert.deepEqual([r.status, r.small], ['review', 1]); });
  await t.test('search allowance used up', async () => assert.equal((await visitor().full('Spent')).stop.why, 'budget'));
  await t.test('an empty model answer is a failure, not a verdict', async () => { const v = visitor(), r = await v.full('Emptyreply'); assert.deepEqual([r.status, r.stop.why], ['failed', 'malformed']); });
  await t.test('malformed answers fail, then retry keeps pages', async () => {
    const v = visitor(), r = await v.full('Garbled');
    assert.equal(r.stop.why, 'malformed');
    await v('POST', `/${r.id}/retry`);
    const d = await v.go(r.id);
    assert.equal(d.use.credits, r.use.credits);
    assert.equal(d.status, 'review');
  });
  await t.test('writer down: evidence is kept', async () => { const v = visitor(), r = await v.full('Writerdown'); assert.equal(r.stop.stage, 6); await v('POST', `/${r.id}/retry`); assert.equal((await v.go(r.id)).status, 'review'); });
});
test('drafts', all, async (t) => {
  await t.test('rewrite uses saved evidence, undo restores manual edits exactly', async () => {
    const v = visitor(), r = await v.full('Twofit'), d = structuredClone(r.draft), before = await calls();
    d.body += '\n\nAnna';
    d.subject = 'Mine';
    const e = await v('PUT', `/${r.id}/draft`, { draft: d, reviewed: false });
    assert.ok(e.run.draft.cl.find((c) => c.t === 'fact').ok);
    const other = r.findings.find((f) => f.st === 'fits' && f.id !== r.used);
    const n = await v('POST', `/${r.id}/redraft`, { finding: other.id });
    assert.equal(n.run.used, other.id);
    assert.ok(n.run.draft.subject !== 'Mine' && n.run.use.credits === r.use.credits);
    const after = await calls();
    assert.ok(after.email > before.email);
    const u = await v('PUT', `/${r.id}/draft`, { undo: 1 });
    assert.equal(u.run.draft.body, d.body);
    assert.equal(u.run.draft.subject, 'Mine');
    assert.equal(u.run.used, r.used);
  });
  await t.test('a changed claim can’t keep its citation, and edits clear a review', async () => {
    const v = visitor(), r = await v.full('Cite'), d = structuredClone(r.draft);
    assert.equal((await v('PUT', `/${r.id}/draft`, { draft: d, reviewed: true, mark: 1 })).run.reviewed, true);
    d.body = d.body.replace('can ask', 'cannot ask');
    d.cl.forEach((c) => (c.ok = 1));
    const x = (await v('PUT', `/${r.id}/draft`, { draft: d, reviewed: true })).run;
    assert.equal(x.draft.cl.find((c) => c.t === 'fact').ok, 0);
    assert.equal(x.reviewed, false);
    d.body = '  ';
    assert.equal((await v('PUT', `/${r.id}/draft`, { draft: d, reviewed: true, mark: 1 })).run.reviewed, false);
  });
});
test('privacy and abuse', all, async (t) => {
  await t.test('another visitor can’t see or change a run', async () => {
    const a = visitor(), b = visitor(), r = await a.full('Private');
    assert.equal((await b('GET')).runs.length, 0);
    for (const [m, p, body] of [['GET', ''], ['PUT', '/draft', { draft: r.draft }], ['POST', '/redraft', { finding: r.used }], ['POST', '/advance'], ['POST', '/stop']]) assert.equal((await b(m, `/${r.id}${p}`, body)).code, 404, m + p);
    await b('DELETE');
    assert.equal((await a('GET')).runs.length, 1);
    await a('DELETE');
    assert.equal((await a('GET')).runs.length, 0);
  });
  await t.test('double submit creates one run; a second run waits its turn', async () => {
    const v = visitor(), key = crypto.randomUUID();
    await v('GET');
    const [x, y] = await Promise.all([v.start('Double', {}, key), v.start('Double', {}, key)]);
    assert.equal(x.run.id, y.run.id);
    assert.equal((await v.start('Other')).error.code, 'active');
  });
  await t.test('two advances at once do the work once', async () => {
    const v = visitor(), r = (await v.start('Race')).run, [x, y] = await Promise.all([v('POST', `/${r.id}/advance`), v('POST', `/${r.id}/advance`)]);
    assert.ok([x.code, y.code].includes(202));
    const d = await v.go(r.id);
    assert.equal(d.events.filter((e) => e.g === 1).length, 1);
    assert.equal(d.use.searches, 3);
  });
  await t.test('stop, then continue', async () => {
    const v = visitor(), r = (await v.start('Stopped')).run;
    await v('POST', `/${r.id}/advance`);
    assert.equal((await v('POST', `/${r.id}/stop`)).run.status, 'stopped');
    assert.equal((await v('POST', `/${r.id}/advance`)).run.status, 'stopped');
    await v('POST', `/${r.id}/retry`);
    const d = await v.go(r.id);
    assert.equal(d.status, 'review', JSON.stringify(d.stop));
  });
  await t.test('bad input and other sites are refused', async () => {
    const v = visitor();
    const x = await v.start('', { company: '', name: 'A', domain: 'not a site', offer: 'x' });
    assert.deepEqual(Object.keys(x.error.fields).sort(), ['company', 'domain', 'name', 'offer']);
    assert.equal((await v.start('Long', { offer: 'word '.repeat(200) })).code, 422);
    assert.equal((await v('POST', '', {}, { origin: 'https://evil.example' })).code, 403);
    assert.equal((await v('DELETE', '', null, { origin: 'https://evil.example' })).code, 403);
  });
  await t.test('cookie is private and answers are never cached', async () => { const v = visitor(), r = await v('GET'); assert.match(v.set, /HttpOnly; SameSite=Strict/); assert.equal(r.head.get('cache-control'), 'no-store'); });
  await t.test('runs expire after a day, and cleanup deletes them', async () => {
    const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'preface-runs', '--local', '--persist-to', 'private/testdb2', '--json', '--command', q], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const v = visitor(LOW);
    sql('DELETE FROM usage');
    const r = await v.full('Old');
    assert.ok(Math.abs(r.created + 864e5 - JSON.parse(sql(`SELECT expires FROM runs WHERE id = '${r.id}'`))[0].results[0].expires) < 5000);
    sql(`UPDATE runs SET expires = 1 WHERE id = '${r.id}'`);
    assert.equal((await v('GET')).runs.length, 0);
    assert.equal((await v('GET', '/' + r.id)).code, 404);
    await fetch(LOW + '/cdn-cgi/handler/scheduled');
    assert.equal(JSON.parse(sql(`SELECT COUNT(*) n FROM runs WHERE id = '${r.id}'`))[0].results[0].n, 0);
  });
  await t.test('limits: per visitor, then for everyone', async () => {
    execFileSync('npx', ['wrangler', 'd1', 'execute', 'preface-runs', '--local', '--persist-to', 'private/testdb2', '--command', 'DELETE FROM usage'], { stdio: ['ignore', 'ignore', 'inherit'] });
    const a = visitor(LOW);
    await a.full('Cap');
    await a.full('Cap');
    assert.match((await a.start('Cap')).error.message, /You’ve reached/);
    const b = visitor(LOW);
    await b.full('Cap');
    const c = await visitor(LOW).start('Cap');
    assert.equal(c.error.code, 'quota');
    assert.match(c.error.message, /daily limit/);
  });
});
