// Serves /api. Static files are served by Cloudflare from ./public. One visitor can never read another visitor's runs.
import { newRun, step, redraft, acceptTitle, pendingFor, answer } from './pipeline.js';
import { ServiceError } from './providers.js';
import { cleanTargeting, sameTargeting } from './fit.js';
import { base2, bio } from './pipeline.js';
import { squash, host, fold, hasName, keywords } from './text.js';
import { GUIDE } from './guide.js';

const DAY = 864e5, LOCK = 50000, ASKS_PER_RUN = 8;
const LIMIT = { name: 100, company: 100, title: 150, offer: 600 };
const NO = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };
const json = (body, status = 200, head = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...NO, ...head } });
const oops = (status, code, message, more) => json({ error: { code, message, ...more } }, status);
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const rid = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function session(req, url) {
  const old = req.headers.get('cookie')?.match(/(?:^|;\s*)preface_sid=([0-9a-f]{48})(?:;|$)/)?.[1], token = old || rid();
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  return { sid: await hex(token), cookie: old ? null : `preface_sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800${local ? '' : '; Secure'}` };
}
function clean(p) {
  const o = {}, err = {};
  for (const k of Object.keys(LIMIT)) {
    o[k] = typeof p?.[k] === 'string' ? squash(p[k].replace(/[\u0000-\u001f\u007f]/g, ' ')) : '';
    if (o[k].length > LIMIT[k]) err[k] = `Keep this under ${LIMIT[k]} characters.`;
  }
  o.domain = host(typeof p?.domain === 'string' ? p.domain : '');
  if (o.domain === null) err.domain = 'Enter a website like company.com.';
  if ((o.name.match(/\p{L}/gu) || []).length < 2) err.name = 'Enter the prospect’s name.';
  if (!/[\p{L}\p{N}]/u.test(o.company)) err.company = 'Enter the company name.';
  if ((o.offer.match(/\p{L}/gu) || []).length < 8) err.offer = o.offer ? 'Say a little more about what you sell.' : 'Enter what you sell.';
  Object.assign(o, cleanTargeting(p));
  return { p: o, err: Object.keys(err).length ? err : null };
}
/* Counts first, then spends. The check and the increase are one statement, so two requests can't share the last place. */
async function take(env, scope, limit, expires, n = 1) {
  const r = await env.DB.prepare('INSERT INTO usage (scope, n, expires) SELECT ?1, ?2, ?3 WHERE ?2 <= ?4 ON CONFLICT (scope) DO UPDATE SET n = n + ?2 WHERE n + ?2 <= ?4 RETURNING n').bind(scope, n, expires, limit).first();
  return !!r;
}
const give = (env, scope, n = 1) => env.DB.prepare('UPDATE usage SET n = MAX(0, n - ?2) WHERE scope = ?1').bind(scope, n).run();

const row = (env, sid, id) => env.DB.prepare('SELECT * FROM runs WHERE id = ?1 AND sid = ?2 AND expires > ?3').bind(id, sid, Date.now()).first();
const shown = (r, ver, busy) => { const { p0, crit, site: site_, phase, qi, queries, terms, parts, n, lost, gap, best, more, ...o } = r; return { ...o, site: site_ || '', ver, busy: busy ? 1 : 0 }; };
const save = (env, x, r, pool) => env.DB.prepare('UPDATE runs SET data = ?1, pool = COALESCE(?2, pool), status = ?3, ver = ver + 1, lock = NULL WHERE id = ?4 AND (lock = ?5 OR (?5 IS NULL AND lock IS NULL AND ver = ?6)) RETURNING ver').bind(JSON.stringify(r), pool ? JSON.stringify(pool) : null, r.status, x.id, x.token ?? null, x.ver).first();
async function claim(env, sid, id) {
  const token = rid(), now = Date.now();
  const x = await env.DB.prepare('UPDATE runs SET lock = ?1, lock_at = ?2 WHERE id = ?3 AND sid = ?4 AND expires > ?2 AND (lock IS NULL OR lock_at < ?5) RETURNING *').bind(token, now, id, sid, now - LOCK).first();
  return x && { ...x, token };
}
const unlock = (env, x) => env.DB.prepare('UPDATE runs SET lock = NULL WHERE id = ?1 AND lock = ?2').bind(x.id, x.token).run();
const busy = (x) => !!x.lock && Date.now() - x.lock_at < LOCK;

/* How much new research this visitor can still start today. Shown before a list is imported. */
async function left(req, env, sid) {
  const day = new Date().toISOString().slice(0, 10), ip = (await hex(day + (req.headers.get('cf-connecting-ip') || 'local'))).slice(0, 24), v = +env.RUNS_PER_VISITOR;
  const caps = { [`v:${day}:${sid.slice(0, 24)}`]: [v, 1], [`i:${day}:${ip}`]: [v * 2, 1], [`g:${day}`]: [+env.RUNS_PER_DAY, 1], [`c:${day.slice(0, 7)}`]: [+env.CREDITS_PER_MONTH, 4] }, keys = Object.keys(caps);
  const l = await env.DB.prepare('SELECT scope, n FROM usage WHERE scope IN (?1, ?2, ?3, ?4)').bind(...keys).all(), used = Object.fromEntries(l.results.map((x) => [x.scope, x.n]));
  return Math.max(0, Math.min(...keys.map((k) => Math.floor((caps[k][0] - (used[k] || 0)) / caps[k][1]))));
}

async function create(req, env, sid, body) {
  const { p, err } = clean(body.p);
  if (err) return oops(422, 'input', 'Check the highlighted fields.', { fields: err });
  if (!/^[\w-]{8,64}$/.test(body.key || '')) return oops(400, 'bad', 'That request was incomplete. Try again.');
  const twin = await env.DB.prepare('SELECT * FROM runs WHERE sid = ?1 AND idem = ?2').bind(sid, body.key).first();
  if (twin) return json({ run: shown(JSON.parse(twin.data), twin.ver, busy(twin)) });
  if (!env.TAVILY_API_KEY || !env.GROQ_API_KEY) return oops(503, 'setup', 'Live research isn’t available right now. Your details are still here.');
  const now = Date.now();
  const active = await env.DB.prepare("SELECT * FROM runs WHERE sid = ?1 AND status = 'running' AND expires > ?2 LIMIT 1").bind(sid, now).first();
  // The twin of this same click can land between the two checks
  if (active?.idem === body.key) return json({ run: shown(JSON.parse(active.data), active.ver, busy(active)) });
  if (active) return oops(409, 'active', `Research on ${JSON.parse(active.data).p.name} is still running. Let it finish or stop it first.`, { id: active.id });
  const day = new Date().toISOString().slice(0, 10), month = day.slice(0, 7), ip = (await hex(day + (req.headers.get('cf-connecting-ip') || 'local'))).slice(0, 24);
  const scopes = [[`v:${day}:${sid.slice(0, 24)}`, +env.RUNS_PER_VISITOR, 1, 'visitor'], [`i:${day}:${ip}`, +env.RUNS_PER_VISITOR * 2, 1, 'visitor'], [`g:${day}`, +env.RUNS_PER_DAY, 1, 'day'], [`c:${month}`, +env.CREDITS_PER_MONTH, 4, 'month']];
  const held = [];
  for (const [s, max, n, what] of scopes) {
    if (await take(env, s, max, now + (what === 'month' ? 40 : 2) * DAY, n)) { held.push([s, n]); continue; }
    await Promise.all(held.map(([a, b]) => give(env, a, b)));
    return oops(429, 'quota', what === 'visitor' ? 'You’ve reached today’s limit for new research. You can still open and edit saved runs.' : `Preface has reached its free ${what === 'day' ? 'daily' : 'monthly'} limit for new research. You can still open and edit saved runs.`);
  }
  const id = rid().slice(0, 20), r = newRun(id, p, now);
  let pool = {};
  // Only the offer changed: keep the pages already read for this exact person
  if (body.from) {
    const x = await row(env, sid, body.from), old = x && JSON.parse(x.data);
    const same = old && ['name', 'company', 'domain'].every((k) => fold(old.p[k]) === fold(p[k])) && [fold(old.p.title), fold(old.p0.title)].includes(fold(p.title)) && (fold(old.p.offer) !== fold(p.offer) || !sameTargeting(old.p, p));
    const kept = same ? Object.values(old.sources).filter((s) => s.state === 'read') : [];
    if (kept.length > 1) {
      pool = Object.fromEntries(Object.entries(JSON.parse(x.pool)).filter(([k]) => kept.some((s) => s.id === k)));
      r.sources = Object.fromEntries(kept.map((s) => [s.id, { ...s, kept: 1 }]));
      r.from = { id: old.id, time: new Date(old.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) };
    }
  }
  // Someone else at a company already researched today: keep its own pages, matched by website and never by name alone. The person is judged from scratch.
  if (!r.from && p.domain) {
    const l = await env.DB.prepare('SELECT data, pool, created FROM runs WHERE sid = ?1 AND expires > ?2 ORDER BY created DESC LIMIT 12').bind(sid, now).all();
    for (const x of l.results) {
      const old = JSON.parse(x.data);
      if (base2(old.site || '') !== base2(p.domain) || fold(old.p.name) === fold(p.name)) continue;
      const kept = Object.values(old.sources).filter((s) => s.state === 'read' && base2(new URL(s.url).hostname) === base2(p.domain) && !bio(s.title, old.p.name)).slice(0, 2);
      if (!kept.length) continue;
      const all = JSON.parse(x.pool);
      pool = Object.fromEntries(kept.map((s) => [s.id, all[s.id] || []]));
      r.sources = Object.fromEntries(kept.map((s) => [s.id, { ...s, kept: 1, named: hasName(pool[s.id].join(' '), p.name) ? 1 : 0, own: 0, hit: 0 }]));
      r.from = { id: old.id, account: 1, time: new Date(old.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) };
      break;
    }
  }
  try {
    await env.DB.prepare('INSERT INTO runs (id, sid, idem, status, data, pool, created, expires) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)').bind(id, sid, body.key, r.status, JSON.stringify(r), JSON.stringify(pool), now, now + DAY).run();
  } catch {
    // Lost a race with an identical submission
    await Promise.all(held.map(([a, b]) => give(env, a, b)));
    const t = await env.DB.prepare('SELECT * FROM runs WHERE sid = ?1 AND idem = ?2').bind(sid, body.key).first();
    return t ? json({ run: shown(JSON.parse(t.data), t.ver) }) : oops(500, 'error', 'We couldn’t save this run. Try again.');
  }
  return json({ run: shown(r, 1) }, 201);
}

async function mutate(env, sid, id, what, body) {
  const x = await claim(env, sid, id);
  if (!x) {
    const y = await row(env, sid, id);
    return y ? json({ run: shown(JSON.parse(y.data), y.ver, 1), wait: 2 }, 202) : oops(404, 'gone', 'This run is no longer saved.');
  }
  const r = JSON.parse(x.data), pool = JSON.parse(x.pool);
  const done = async (wait = 0) => { const s = await save(env, x, r, pool); return s ? json({ run: shown(r, s.ver), wait }) : oops(409, 'stale', 'This run changed in another tab. Reload to see it.'); };
  const same = async () => { await unlock(env, x); return json({ run: shown(r, x.ver) }); };
  try {
    if (what === 'advance') {
      if (r.status !== 'running') return same();
      return done(await step(env, r, pool));
    }
    if (what === 'stop') {
      if (r.status !== 'running') return same();
      Object.assign(r, { status: 'stopped', stop: { kind: 'stopped' }, pending: null, finished: Date.now() });
      return done();
    }
    if (what === 'retry') {
      if (!['failed', 'stopped'].includes(r.status)) return same();
      if (++r.tries > 4) { await unlock(env, x); return oops(429, 'tries', 'This run has been retried several times. Start new research instead.'); }
      Object.assign(r, { status: 'running', stop: null, finished: 0, waits: 0 });
      r.pending = pendingFor(r);
      return done();
    }
    if (what === 'confirm') {
      if (r.status !== 'confirm' || !r.stop.current || r.stop.moved) return same();
      acceptTitle(r);
      return done();
    }
    if (what === 'redraft') {
      if (r.status !== 'review' || !r.findings.some((f) => f.id === body.finding && f.st === 'fits')) return same();
      const day = new Date().toISOString().slice(0, 10);
      if (!(await take(env, `w:${day}`, +env.REWRITES_PER_DAY, Date.now() + 2 * DAY))) { await unlock(env, x); return oops(429, 'quota', 'Preface has reached its free daily limit for rewrites. Your draft hasn’t changed.'); }
      try {
        await redraft(env, r, body.finding);
      } catch (e) {
        await unlock(env, x);
        if (!(e instanceof ServiceError)) throw e;
        return oops(503, 'writer', e.why === 'limit' ? 'The writing service is busy. Your draft hasn’t changed. Try again in a minute.' : 'The writing service didn’t respond. Your draft hasn’t changed.');
      }
      return done();
    }
    return same();
  } catch (e) {
    await unlock(env, x);
    throw e;
  }
}
const okDraft = (d, r) => d && typeof d.subject === 'string' && typeof d.body === 'string' && d.subject.length <= 300 && d.body.length <= 8000 && Array.isArray(d.cl) && d.cl.length < 6 && r.findings.some((f) => f.id === d.k && f.st === 'fits');
// Saves the user's edits. A citation is kept only while its exact sentence is still in the body.
const safeDraft = (d, was) => {
  const cl = [];
  for (const c of was.cl) {
    const g = d.cl.find((z) => z?.t === c.t) || {}, n = (v) => Math.max(0, Math.min(d.body.length, Math.trunc(+v) || 0));
    const s = n(g.s), e = Math.max(s, n(g.e)), ok = d.body.slice(s, e) === c.x;
    cl.push({ t: c.t, x: c.x, s, e, ok: ok ? 1 : 0, ...(g.gone && !ok ? { gone: 1 } : {}) });
  }
  return { k: was.k, subject: d.subject, body: d.body, cl, b0: was.b0, s0: was.s0 };
};
async function edit(env, sid, id, body) {
  const x = await row(env, sid, id);
  if (!x) return oops(404, 'gone', 'This run is no longer saved.');
  const r = JSON.parse(x.data);
  if (r.status !== 'review' || busy(x)) return oops(409, 'stale', 'This draft is being updated. Try again.');
  if (body.undo) {
    if (!r.prev) return json({ run: shown(r, x.ver) });
    Object.assign(r, { used: r.prev.used, draft: r.prev.draft, reviewed: r.prev.reviewed, prev: null });
  } else {
    if (!okDraft(body.draft, r) || body.draft.k !== r.draft.k) return oops(409, 'stale', 'This draft changed in another tab. Reload to see it.');
    const before = r.draft;
    r.draft = safeDraft(body.draft, before);
    const changed = before.subject !== r.draft.subject || before.body !== r.draft.body;
    // Approval belongs to exact wording, so the client states which wording it reviewed
    r.reviewed = !!body.reviewed && !!r.draft.subject.trim() && !!r.draft.body.trim() && (!!body.mark || (r.reviewed && !changed));
  }
  const s = await save(env, { id, ver: x.ver }, r, null);
  return s ? json({ run: shown(r, s.ver) }) : oops(409, 'stale', 'This draft changed in another tab. Reload to see it.');
}

/* The guide, closest parts first. Empty when nothing in it shares a word with the question, so no call is made for nonsense. */
const guideFor = (q, n) => {
  const want = new Set(keywords(q));
  const l = GUIDE.map(([id, t, a, re]) => [`guide-${id}`, `About Preface. ${t} ${a}`, (re.test(q) ? 5 : 0) + keywords(`${t} ${a}`).filter((w) => want.has(w)).length]).sort((a, b) => b[2] - a[2]);
  return l[0][2] ? Object.fromEntries(l.slice(0, n).map(([k, t]) => [k, t])) : {};
};
/* A question asked away from any one result: how Preface works, or what this browser has saved */
async function siteQuestion(env, sid, body) {
  const q = typeof body.q === 'string' ? squash(body.q.replace(/[\u0000-\u001f\u007f]/g, ' ')) : '';
  if ((q.match(/\p{L}/gu) || []).length < 3 || q.length > 300) return oops(422, 'input', q.length > 300 ? 'Keep the question under 300 characters.' : 'Type a question first.');
  if (!env.GROQ_API_KEY) return oops(503, 'setup', 'Only the suggested questions work right now.');
  const day = new Date().toISOString().slice(0, 10), till = Date.now() + 2 * DAY, mine = `q:${day}:${sid.slice(0, 24)}`;
  if (!(await take(env, mine, ASKS_PER_RUN, till))) return oops(429, 'quota', 'You’ve reached today’s limit for typed questions here. The suggested questions still work.');
  if (!(await take(env, `a:${day}`, +env.ASKS_PER_DAY, till))) { await give(env, mine); return oops(429, 'quota', 'Preface has reached its free daily limit for typed questions. The suggested questions still work.'); }
  const l = await env.DB.prepare("SELECT status, json_extract(data, '$.p.name') AS name, json_extract(data, '$.p.company') AS company, json_extract(data, '$.account.tier') AS tier, json_extract(data, '$.reviewed') AS seen FROM runs WHERE sid = ?1 AND expires > ?2 ORDER BY created DESC LIMIT 12").bind(sid, Date.now()).all();
  const SAYS = { running: 'research in progress', review: 'has a draft ready for review', confirm: 'needs the title or employer confirmed', who: 'person could not be confirmed', hold: 'on hold, no reason to write was found', failed: 'not finished, technical problem', stopped: 'stopped by the rep' };
  const more = guideFor(q, GUIDE.length);
  l.results.forEach((x, i) => { more[`saved-${i + 1}`] = `Saved research: ${x.name}, ${x.company}. ${x.seen ? 'Draft reviewed' : SAYS[x.status]}. Company fit: ${x.tier ? 'Tier ' + x.tier : 'unknown'}.`; });
  if (!Object.keys(more).length) return json({ answer: { ok: 0 } });
  try {
    return json({ answer: await answer(env, null, {}, q, more) });
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    return oops(503, 'writer', 'The model service is busy, so this question wasn’t answered. The suggested questions still work.');
  }
}
/* One question about one finished run. Reads only that run, never searches, and never touches the larger model's allowance. */
async function question(env, sid, id, body) {
  const x = await row(env, sid, id), q = typeof body.q === 'string' ? squash(body.q.replace(/[\u0000-\u001f\u007f]/g, ' ')) : '';
  if (!x) return oops(404, 'gone', 'This run is no longer saved.');
  const r = JSON.parse(x.data);
  if (r.status === 'running') return oops(409, 'active', 'Wait for the research to finish, then ask again.');
  if ((q.match(/\p{L}/gu) || []).length < 3 || q.length > 300) return oops(422, 'input', q.length > 300 ? 'Keep the question under 300 characters.' : 'Type a question first.');
  if (!env.GROQ_API_KEY) return oops(503, 'setup', 'Only the suggested questions work right now.');
  const day = new Date().toISOString().slice(0, 10), till = Date.now() + 2 * DAY;
  if (!(await take(env, `q:${id}`, ASKS_PER_RUN, till))) return oops(429, 'quota', 'You’ve asked as many typed questions as one run allows. The suggested questions still work.');
  if (!(await take(env, `a:${day}`, +env.ASKS_PER_DAY, till))) { await give(env, `q:${id}`); return oops(429, 'quota', 'Preface has reached its free daily limit for typed questions. The suggested questions still work.'); }
  try {
    return json({ answer: await answer(env, r, JSON.parse(x.pool), q, guideFor(q, 4)) });
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    return oops(503, 'writer', 'The model service is busy, so this question wasn’t answered. The suggested questions still work.');
  }
}

async function api(req, env, ctx, url) {
  const write = req.method !== 'GET';
  if (write) {
    const from = req.headers.get('origin');
    if (from !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site') return oops(403, 'origin', 'That request came from another site.');
    if (+req.headers.get('content-length') > 40000) return oops(413, 'size', 'That’s too much text to save.');
  }
  const { sid, cookie } = await session(req, url), [, , what, id, verb] = url.pathname.split('/');
  let body = {};
  if (write && req.method !== 'DELETE') {
    const t = await req.text();
    if (t.length > 40000) return oops(413, 'size', 'That’s too much text to save.');
    try { body = JSON.parse(t || '{}') || {}; } catch { return oops(400, 'bad', 'That request was incomplete. Try again.'); }
  }
  let res;
  const m = req.method;
  if (what !== 'runs') res = oops(404, 'path', 'Not found.');
  else if (!id && m === 'GET') {
    const l = await env.DB.prepare('SELECT data, ver, lock, lock_at FROM runs WHERE sid = ?1 AND expires > ?2 ORDER BY created DESC LIMIT 40').bind(sid, Date.now()).all();
    res = json({ ready: !!(env.TAVILY_API_KEY && env.GROQ_API_KEY), left: await left(req, env, sid), runs: l.results.map((x) => shown(JSON.parse(x.data), x.ver, busy(x))) });
  } else if (!id && m === 'POST') res = await create(req, env, sid, body);
  else if (!id && m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM runs WHERE sid = ?1').bind(sid).run();
    res = json({ cleared: r.meta.changes });
  } else if (id === 'ask' && !verb && m === 'POST') res = await siteQuestion(env, sid, body);
  else if (!/^[0-9a-f]{20}$/.test(id || '')) res = oops(404, 'gone', 'This run is no longer saved.');
  else if (!verb && m === 'GET') {
    const x = await row(env, sid, id);
    res = x ? json({ run: shown(JSON.parse(x.data), x.ver, busy(x)) }) : oops(404, 'gone', 'This run is no longer saved.');
  } else if (verb === 'draft' && m === 'PUT') res = await edit(env, sid, id, body);
  else if (verb === 'ask' && m === 'POST') res = await question(env, sid, id, body);
  else if (m === 'POST' && ['advance', 'stop', 'retry', 'confirm', 'redraft'].includes(verb)) {
    // Finishes the current stage even if the visitor closes the tab, so paid work is saved
    const job = mutate(env, sid, id, verb, body);
    ctx.waitUntil(job.catch(() => {}));
    res = await job;
  } else res = oops(405, 'path', 'Not found.');
  if (cookie) res.headers.append('set-cookie', cookie);
  return res;
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env, ctx, url);
    } catch (e) {
      console.error('request failed', url.pathname.split('/')[4] || 'runs', e?.message?.slice(0, 200));
      return oops(500, 'error', 'Something went wrong on our side. Your details are still here.');
    }
  },
  async scheduled(_, env) {
    const now = Date.now();
    await env.DB.batch([env.DB.prepare('DELETE FROM runs WHERE expires < ?1').bind(now), env.DB.prepare('DELETE FROM usage WHERE expires < ?1').bind(now)]);
  },
};
