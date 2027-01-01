// One research run, one stage per request. Each stage reads the saved run, does one job, and returns the changed run.
import { search, extract, think, ServiceError } from './providers.js';
import { PLAN, JUDGE, WRITE, CHECK, ANSWER } from './prompts.js';
import { criteria, tier, TIER } from './fit.js';
import { overlap, bestLine, longest, shortened, plainLine, clip, squash, fold, keywords, sameStory, sameTitle, hasName, samePerson, steering, plainText, passages, rank, pickLines, literal, findDate, showDate, strayNumbers, spoken } from './text.js';

const MAX_CREDITS = 5, MAX_READ = 5;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const today = () => new Date().toISOString().slice(0, 10);
const slug = (s) => fold(s).replace(/[^a-z0-9]/g, '');

export function newRun(id, p, now) {
  return {
    id, p, p0: { ...p }, created: now, finished: 0, status: 'running', phase: 'plan', qi: 0, queries: [], terms: [], looking: '',
    events: [], sources: {}, findings: [], used: null, draft: null, prev: null, reviewed: false, greet: '', stop: null, waits: 0, tries: 0, from: null,
    pending: { g: 0, now: 'Reading your brief and planning searches' }, use: { searches: 0, credits: 0, calls: 0, tokens: 0 },
  };
}
const fail = (r, service, why, stage) => {
  r.status = 'failed';
  r.stop = { kind: 'failed', service, why, stage, read: Object.values(r.sources).filter((s) => s.state === 'read').length };
};
const end = (r, status, stop) => { r.status = status; r.stop = stop; r.pending = null; r.finished = Date.now(); };

async function ask(env, r, spec, input) {
  let small = spec.light;
  for (let i = 0; ; i++) {
    try {
      r.use.calls++;
      const { out, tokens, left } = await think(env, { ...spec, light: small, input });
      r.use.tokens += tokens;
      if (!small && left !== null) r.use.left = left;
      if (small && !spec.light) r.small = 1;
      return out;
    } catch (e) {
      // The larger model's free daily allowance is used up. The smaller one has its own, and the same checks apply to its answers.
      if (e.why === 'limit' && e.wait > 45 && !small) { small = true; i--; continue; }
      // One more try for a malformed answer. Everything else goes back to the user.
      if (e.why !== 'malformed' || i) throw e;
    }
  }
}
const spend = (r, n) => {
  if (r.use.credits + n > MAX_CREDITS) throw new ServiceError('Tavily', 'runbudget');
  r.use.credits += n;
};

/* ---- Plan ---- */
async function plan(env, r) {
  const { name, company, title, domain, offer } = r.p, own = (r.p.rules || []).filter((x) => x.k !== 'note');
  const o = await ask(env, r, PLAN, { today: today(), prospect: { name, company, title, domain }, offer, targeting: own.length ? own.map((x) => ({ type: x.k, text: x.t })) : 'none given' });
  r.crit = criteria(r.p, o.assumed);
  const tidy = (q) => clip(String(q).replace(/["“”]/g, ''), 110).replace('…', '');
  // A query must name the company, and must not carry the pitch to a search engine
  const good = (q) => fold(q).includes(fold(company).split(' ')[0]) && !fold(q).includes(fold(offer).slice(0, 40)) && !(r.p.rules || []).some((x) => (x.k === 'note' || x.t.length > 30) && fold(q).includes(fold(x.t)));
  // A query that only uses the company's short form, such as HPE, is kept with the full name added
  const named = (q) => (q && !fold(q).includes(fold(company).split(' ')[0]) ? clip(`${company} ${q}`, 110).replace('…', '') : q);
  const role = named(tidy(o.role_query)), work = named(tidy(o.work_query)), sell = named(tidy(o.offer_query));
  r.terms = o.terms.map((t) => clip(t, 30)).slice(0, 8);
  const kw = r.terms.slice(0, 2).join(' ') || keywords(offer).slice(0, 3).join(' ');
  r.looking = clip(o.looking_for, 140);
  // The third search must be about the offer's own subject
  const topic = new Set([...keywords(offer), ...keywords(r.terms.join(' '))]);
  const all = [
    { q: hasName(role, name) && good(role) ? role : `${name} ${company} ${title}`.trim(), now: `${name}’s role`, why: 'Confirm who they are and what they do now' },
    { q: good(work) ? work : `${company} ${title} ${name} news`, now: 'news linked to their work', recent: 1, why: 'Find a recent event connected to them' },
    { q: good(sell) && keywords(sell).some((w) => topic.has(w)) ? sell : `${company} ${kw}`, now: own.length ? 'a link to what you sell and your criteria' : 'a link to what you sell', why: own.length ? 'Check the company against your offer and targeting' : 'Look for anything connected to your offer' },
  ];
  r.queries = r.from?.account ? all.slice(0, 2) : r.from ? [all[2]] : all.filter((x, i) => all.findIndex((y) => fold(y.q) === fold(x.q)) === i);
  r.events.push({ g: 0, what: `${name} and what you sell`, why: 'Decide what would count as a good reason', out: r.looking });
  if (r.from) r.events.push({ g: 1, what: 'Saved sources', why: r.from.account ? 'You already researched this company. The person is checked from scratch' : 'The prospect hasn’t changed, so earlier pages still count', out: `${plural(Object.keys(r.sources).length, 'page')} reused from your research on ${r.from.time}` });
  r.events.push({ g: 1, what: 'Searches to run', why: 'Cover the person’s role, recent news and your offer', out: `${r.queries.length} ${r.queries.length === 1 ? 'search' : 'searches'} planned`, list: r.queries.map((x) => x.q) });
  r.phase = 'search';
}

/* ---- Search ---- */
const pubOf = (url, company) => {
  const h = new URL(url).hostname;
  return h.replace(/\.(com|co|org|net|io|in|ai)(\.\w\w)?$/, '').includes(slug(company)) ? company : h;
};
// example.com from engineering.example.com, acme.co.in from www.acme.co.in
export const base2 = (h) => h.replace(/^www\./, '').split('.').slice(/\.(co|com|org|net|gov|ac)\.\w\w$/.test(h) ? -3 : -2).join('.');
// Appointment stories and biographies confirm a role and little else
const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const sent = (x) => (/[.!?…]$/.test(x) ? x : x + '.');
const reason = (x) => cap(clip(x, 120).replace(/\.$/, ''));
export const bio = (title, name) => /\b(appoint|elevat|promot|named|joins|hires|profile|biography|career)/i.test(title) || (hasName(title, name) && /^[^\w]*[\p{L}.' -]{3,40}\s*[|·@:(,–—-]/u.test(title) && hasName(title.split(/[|·@:(,–—]|\s-\s/)[0], name));
function candidate(r, x, qi) {
  const own = slug(x.url.split('/')[2]).includes(slug(r.p.company).slice(0, 14)) || (r.p.domain && new URL(x.url).hostname.endsWith(r.p.domain));
  const t = x.title + ' ' + x.content, d = x.date ? new Date(x.date).toISOString().slice(0, 10) : findDate('', x.url);
  const stale = d && Date.now() - Date.parse(d) > 730 * 864e5;
  return x.score - (stale && qi ? 0.5 : 0) + (own ? 0.35 : 0) + (hasName(t, r.p.name) ? 0.4 : own || !qi ? 0 : -0.35) - (qi && bio(x.title, r.p.name) ? 0.3 : 0) + Math.min(0.3, r.terms.filter((w) => fold(t).includes(fold(w))).length * 0.08) - (qi ? 0 : -0.05);
}
async function find(env, r) {
  const { q, why, recent } = r.queries[r.qi], ev = { g: 2, q, why, hits: [], dup: [] };
  try {
    spend(r, 1);
    r.use.searches++;
    for (const x of await search(env, q, recent)) {
      const same = Object.values(r.sources).find((s) => s.url === x.url || sameStory(s.title, x.title));
      if (same) {
        if (!ev.hits.includes(same.id)) { ev.hits.push(same.id); ev.dup.push(same.id); }
        if (same.url !== x.url) (same.also ||= []).push(x.url);
        same.score += 0.1;
        continue;
      }
      const id = 's' + (Math.max(0, ...Object.keys(r.sources).map((k) => +k.slice(1))) + 1);
      const title = squash(x.title.replace(/<[^>]*>?/g, ' ')).replace(/[\s|·-]+$/, '') || new URL(x.url).hostname;
      const d = x.date && !isNaN(Date.parse(x.date)) ? new Date(x.date).toISOString().slice(0, 10) : null;
      r.sources[id] = { id, url: x.url, title, pub: pubOf(x.url, r.p.company), day: d, date: showDate(d), long: showDate(d, 1), label: clip(title, 26), state: 'found', own: hasName(x.title + ' ' + x.content, r.p.name) ? 1 : 0, hit: r.terms.filter((w) => fold(x.title + ' ' + x.content).includes(fold(w))).length, score: candidate(r, x, r.qi), qi: r.qi };
      ev.hits.push(id);
    }
    const fresh = ev.hits.length - ev.dup.length;
    ev.out = ev.hits.length ? `${plural(fresh, 'new page')} found${ev.dup.length ? `, ${ev.dup.length} already in the list` : ''}` : 'No pages found';
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    // Tavily doesn't charge for a failed request
    if (e.why !== 'runbudget') r.use.credits--;
    if (['setup', 'budget'].includes(e.why)) throw e;
    ev.bad = 1;
    ev.err = e.why;
    ev.out = e.why === 'timeout' ? 'Search timed out' : 'Search didn’t complete';
  }
  r.events.push(ev);
  r.qi++;
  // Two searches are often enough. The third runs unless the pages found already cover the person's work and the offer, and no requirement needs checking.
  if (r.qi === 2 && r.queries.length === 3 && enough(r)) {
    r.queries.pop();
    r.events.push({ g: 2, what: 'Third search not needed', why: 'Don’t spend a search that can’t change the result', out: 'The pages found already cover the person and the offer' });
  }
  if (r.qi < r.queries.length) return;
  const all = r.events.filter((e) => e.g === 2), ids = Object.keys(r.sources);
  // No results because the service failed is not the same as no results
  if (!ids.length) {
    const broke = all.find((e) => e.bad);
    if (broke) {
      r.qi = 0;
      r.events = r.events.filter((e) => e.g !== 2);
      throw new ServiceError('Tavily', broke.err);
    }
    return end(r, 'who', { kind: 'who', note: `We found no public pages that mention ${r.p.name} at ${r.p.company}.` });
  }
  choose(r);
  r.phase = Object.values(r.sources).some((s) => s.state === 'open') ? 'read' : 'judge';
}
export function enough(r) {
  if ((r.p.rules || []).some((x) => x.k === 'must' || x.k === 'exclude')) return false;
  return Object.values(r.sources).filter((s) => s.hit > 1 && s.own && !bio(s.title, r.p.name)).length > 1;
}
// Opens the strongest page from each search first, then the next best overall
function choose(r) {
  const list = Object.values(r.sources).filter((s) => s.state === 'found').sort((a, b) => b.score - a.score);
  const room = r.from ? (r.from.account ? 3 : 2) : MAX_READ, pick = new Set();
  for (let i = 0; i < r.queries.length; i++) { const s = list.find((x) => x.qi === i && !pick.has(x)); if (s) pick.add(s); }
  // Appointment stories repeat each other, so two are enough to confirm a role
  const job = (s) => bio(s.title, r.p.name);
  for (const s of list) if (pick.size < room && !(job(s) && [...pick].filter(job).length > 1)) pick.add(s);
  for (const s of list) if (pick.size < room) pick.add(s);
  for (const s of list) { s.state = pick.has(s) ? 'open' : 'skip'; if (s.state === 'skip') s.note = 'Not opened. Other pages looked more relevant.'; }
}

/* ---- Read ---- */
// One download for all pages, then one page per request. Cleaning a long page takes a few milliseconds, and the free plan allows 10 for each request.
async function read(env, r, pool) {
  const list = Object.values(r.sources).filter((s) => s.state === 'open'), held = (s) => '~' + s.id;
  if (!list.some((s) => held(s) in pool)) {
    spend(r, 1);
    let got;
    try {
      got = await extract(env, list.map((s) => s.url));
    } catch (e) {
      r.use.credits--;
      throw e;
    }
    for (const s of list) pool[held(s)] = String(got.get(s.url) || '').slice(0, 30000);
    return;
  }
  const s = list.find((x) => held(x) in pool), raw = pool[held(s)];
  delete pool[held(s)];
  const lines = raw ? plainText(raw).split('\n') : [], kept = lines.filter((t) => !steering(t)), text = kept.join('\n');
  // A second look after lines are joined, in case an instruction was split across two
  const clean = passages(text).filter((t) => !steering(squash(t)));
  const ev = { g: 3, s: s.id, why: s.qi === 0 && !r.from ? `Find ${r.p.name}’s current role` : s.qi === 1 ? 'Find what happened and who is quoted' : 'Look for a link to what you sell' };
  if (!clean.length) {
    s.state = 'bad';
    ev.bad = 1;
    ev.out = raw ? 'The page had no readable text' : 'Page didn’t load';
  } else {
    s.state = 'read';
    s.got = today();
    s.named = hasName(text, r.p.name) ? 1 : 0;
    if (!s.day) { s.day = findDate(text, s.url); s.date = showDate(s.day); s.long = showDate(s.day, 1); }
    pool[s.id] = rank(clean, { ...r.p, terms: r.terms }, 12).map((x) => x.t);
    ev.out = `${s.named ? `Mentions ${r.p.name}` : `Doesn’t mention ${r.p.name}`}${lines.length > kept.length ? '. Text aimed at AI tools was ignored' : ''}`;
  }
  r.events.push(ev);
  if (list.length > 1) return;
  if (!Object.values(r.sources).some((x) => x.state === 'read')) {
    for (const x of Object.values(r.sources)) if (x.state === 'bad') x.state = 'open';
    r.events = r.events.filter((e) => e.g !== 3);
    r.use.credits--;
    throw new ServiceError('Tavily', 'unreadable');
  }
  // When several pages won't load, the next best ones are opened once, if the run can still afford it
  const gone = Object.values(r.sources).filter((x) => x.state === 'bad').length, next = Object.values(r.sources).filter((x) => x.state === 'skip' && x.score > 0.5).sort((a, b) => b.score - a.score).slice(0, gone);
  if (gone > 1 && next.length && !r.more && r.use.credits < MAX_CREDITS) {
    r.more = 1;
    for (const x of next) { x.state = 'open'; delete x.note; }
    return;
  }
  r.phase = 'judge';
}

/* ---- Judge: identity, then findings ---- */
async function judge(env, r, pool) {
  const index = {}, sources = [];
  const live = Object.values(r.sources).filter((s) => s.state === 'read' && pool[s.id]?.length);
  const per = live.length > 4 ? 4 : 5;
  for (const s of live) {
    const top = pickLines(pool[s.id], { ...r.p, terms: r.terms }, per);
    sources.push({ id: s.id, publisher: s.pub, title: clip(s.title, 140), date: s.day || 'unknown', about_prospect: hasName(s.title, r.p.name), passages: Object.fromEntries(top.map(({ t, i }) => { const k = `${s.id}.${i + 1}`; index[k] = { s: s.id, t }; return [k, clip(t, 440)]; })) });
  }
  const { name, company, title, domain, offer } = r.p;
  const o = await ask(env, r, JUDGE, { today: today(), prospect: { name, company, entered_title: title || 'not given', domain }, offer, target_roles: r.p.roles || 'not given', criteria: r.crit.list.map((c) => ({ id: c.id, type: { must: 'must have', exclude: 'exclusion', prefer: 'preference' }[c.k] || 'assumption', text: c.t })), sources });
  for (const l of o.labels) if (r.sources[l.source] && squash(l.label)) r.sources[l.source].label = clip(l.label, 26);

  const where = (k) => index[k]?.s || null, text = (k) => index[k]?.t || '';
  const all = (id) => (pool[id] || []).join('\n') + '\n' + r.sources[id].title;
  /* Identity. Every conclusion must point to a passage that names the person. */
  const I = o.identity, greet = squash(I.greet);
  r.greet = greet && fold(name).split(' ').includes(fold(greet)) ? greet : name;
  // One page must show this person and this company together. A namesake elsewhere is not a match.
  const firm = fold(company).split(' ')[0], anyPage = live.some((s) => hasName(all(s.id), name) && (fold(all(s.id)).includes(firm) || slug(new URL(s.url).hostname).includes(slug(company))));
  const cited = hasName(text(I.passage), name) || (where(I.passage) && hasName(all(where(I.passage)), name));
  let st = I.status;
  const now = squash(I.current_title), seen = now && fold(text(I.passage)).includes(fold(now));
  if (st === 'title_differs' && (!title || sameTitle(title, now))) st = 'confirmed';
  if (st === 'title_differs' && !(cited && seen)) st = 'unclear';
  if (st === 'left_company' && !(cited && I.now_at && fold(all(where(I.passage))).includes(fold(I.now_at)) && fold(I.now_at) !== fold(company))) st = 'unclear';
  if (st === 'confirmed' && !anyPage) st = 'unclear';
  if (!title && seen && st === 'confirmed') r.p.title = now;

  /* The company, against this seller's criteria. A verdict without a real passage becomes Uncertain. */
  const list = r.crit.list.map((c) => {
    const a = o.account.find((x) => x.rule === c.id), src = a && where(a.passage), firm = ['supported', 'contradicted'].includes(a?.state);
    const state = firm && !src ? 'uncertain' : a?.state || 'uncertain';
    return { ...c, state, note: a && !(firm && !src) ? cap(clip(a.note, 160)) : 'No page we read settles this', ...(firm && src ? { s: src, quote: bestLine([text(a.passage)], `${c.t} ${a.note}`, company) || clip(text(a.passage), 240) } : {}) };
  });
  r.account = { ...tier(list, r.crit.prov), prov: r.crit.prov, list };
  const P = o.persona;
  r.persona = { fit: st === 'confirmed' || st === 'title_differs' ? P.fit : 'unclear', known: cap(clip(P.confirmed, 200)), guess: cap(clip(P.inferred, 200)) };
  const home = live.map((s) => new URL(s.url).hostname).find((h) => slug(h).includes(slug(company)));
  r.site = r.p.domain || (home && st !== 'unclear' ? base2(home) : '');

  /* Findings. The quote must be on the page, and the link to the person must be provable. */
  let lost = 0;
  const seenQ = new Set();
  // Pages that quote the prospect about what they announce. Other facts on such a page are linked too, unless they credit someone else.
  const quotedOn = new Set(o.findings.filter((f) => f.person_link === 'quoted' && f.kind === 'signal' && (!squash(f.said_by) || samePerson(f.said_by, name)) && where(f.passage) && [...Object.values(index)].some((x) => x.s === where(f.passage) && hasName(x.t, name) && /[“"]/.test(x.t))).map((f) => where(f.passage)));
  r.findings = o.findings.map((f, n) => {
    // The quote may sit in a neighbouring passage of the same page
    const s0 = f.passage.split('.')[0], near = [f.passage, ...Object.keys(index).filter((k) => index[k].s === s0 && k !== f.passage)].filter((k) => index[k]);
    const at = near.find((k) => literal(text(k), f.quote)) || near.find((k) => longest(text(k), f.quote));
    if (at) f.passage = at;
    const s = where(f.passage) || index[near[0]]?.s;
    let q = s && (literal(text(at), f.quote) || longest(text(at), f.quote));
    // The model often shortens a quote with dots. Use the page's own whole sentence instead, if the pieces are really there.
    if (!q && near.length) q = shortened(near.map(text), f.quote, `${f.fact} ${f.offer_why}`, `${company} ${name}`);
    // The quote has to be about the same thing as the summary, not just from the same page
    const names = `${company} ${name}`;
    if (q && f.kind === 'signal' && !overlap(f.fact, q, names).ok) q = bestLine(near.map(text), f.fact, names) || q;
    if (q) f.passage = near.find((k) => text(k).includes(q)) || f.passage;
    const loose = q && !overlap(f.fact, q, names).ok;
    if (!q || seenQ.has(fold(q))) { lost += q ? 0 : 1; return null; }
    seenQ.add(fold(q));
    const src = r.sources[s], body = all(s), by = squash(f.said_by), other = by && !samePerson(by, name);
    let link = f.person_link, pwhy = reason(f.person_why);
    if (link === 'none' && !other && f.kind === 'signal' && quotedOn.has(s)) { link = 'quoted'; pwhy = `${r.greet} is quoted in this announcement`; }
    if (link !== 'none' && other) { link = 'none'; pwhy = `The page credits ${by}, not ${r.greet}`; }
    // An interview with the prospect is about them even if the quoted sentence doesn't repeat their name
    if (link === 'none' && !other && f.kind === 'signal' && hasName(src.title, name) && !bio(src.title, name)) { link = 'named'; pwhy = `${r.greet} is the subject of this page`; }
    if ((link === 'quoted' || link === 'named') && !hasName(body, name)) { link = 'none'; pwhy = `The page doesn’t mention ${r.greet}`; }
    const age = src.day ? (Date.now() - Date.parse(src.day)) / 864e5 : 0, old = age > 730;
    const stray = strayNumbers(f.fact, text(f.passage) + ' ' + src.title + ' ' + src.long);
    const fits = !loose && f.kind === 'signal' && link !== 'none' && f.offer_fits && !old && !stray.length && f.matters && f.connects;
    return {
      id: 'f' + (n + 1), s, n, sig: f.signal, name: clip(f.name, 30), fact: clip(f.fact, 260), quote: q, link, kind: f.kind,
      said: by && !other && hasName(text(f.passage), by) && spoken(text(f.passage), q) ? `Exact passage from ${name}, quoted by ${src.pub}` : `Exact passage from ${src.pub}`,
      st: fits ? 'fits' : f.kind === 'role' ? 'role' : 'aside',
      p: [link === 'none' ? 0 : 1, pwhy || (f.kind === 'role' ? 'Shows their job, not something recent' : link === 'none' ? `The page doesn’t connect this to ${r.greet}` : `The page connects this to ${r.greet}`)], o: [f.offer_fits ? 1 : 0, reason(f.offer_why) || (f.offer_fits ? 'This is something your offer applies to' : 'Nothing here is something your offer applies to')],
      m: cap(clip(f.matters, 300)), c: cap(clip(f.connects, 340)),
      why: loose && link !== 'none' ? 'The quoted words don’t describe this clearly enough to open with.' : old ? `From ${src.long}, which is too old to open with.` : stray.length ? 'The summary went further than the passage, so it was set aside.' : !fits && f.kind === 'signal' ? sent(link === 'none' ? pwhy || `The page doesn’t connect this to ${r.greet}` : !f.offer_fits ? reason(f.offer_why) || 'Nothing here is something your offer applies to' : 'The link to your offer wasn’t clear enough to use') : clip(f.verdict, 160).replace(/^kept\s*[–—:-]\s*(\p{L})/iu, (_, c) => c.toUpperCase()),
      best: '',
    };
  }).filter(Boolean);
  r.events.push({
    g: 4, what: `${name}’s role and who each page credits`, why: 'Never credit a quote to the wrong person', bad: st === 'confirmed' ? 0 : 1,
    out: st === 'confirmed' ? `${r.p.title ? 'Role confirmed' : 'Person confirmed'}. ${clip(I.note, 200)}` : st === 'title_differs' ? 'The current title doesn’t match the one you entered' : clip(I.note, 220),
  });
  if (st === 'unclear') return end(r, 'who', { kind: 'who', note: clip(I.note, 240) || `The pages we read don’t confirm ${name} at ${company}.` });
  let best = r.findings.find((f) => f.n === o.chosen && f.st === 'fits') || r.findings.filter((f) => f.st === 'fits').sort((a, b) => ['quoted', 'named', 'their_area'].indexOf(a.link) - ['quoted', 'named', 'their_area'].indexOf(b.link) || (r.sources[b.s].day || '').localeCompare(r.sources[a.s].day || ''))[0];
  // A general remark is a weak opening when something specific also fits, so the specific event wins whatever the model preferred
  const firmer = best?.sig === 'statement' && r.findings.find((f) => f.st === 'fits' && !['statement', 'other'].includes(f.sig) && ['quoted', 'named'].includes(f.link));
  if (firmer) best = firmer;
  r.best = best?.id || null;
  for (const f of r.findings) f.best = f === firmer ? 'It describes something specific. The other choice was a general remark.' : f === best && f.n === o.chosen && o.chosen_why ? clip(o.chosen_why, 240) : f === best ? 'The strongest finding that connects to both.' : 'Chosen by you.';
  r.lost = lost;
  r.gap = clip(o.gap, 260);
  if (st !== 'confirmed') {
    const past = where(I.entered_passage);
    return end(r, 'confirm', { kind: 'confirm', moved: st === 'left_company' ? squash(I.now_at) : '', entered: title, current: now, src: where(I.passage), past: past && hasName(all(past), name) ? past : null, note: clip(I.note, 240) });
  }
  compare(r);
}
function compare(r) {
  const f = r.findings.find((x) => x.id === r.best), a = r.account;
  r.events.push({ g: 5, what: 'The company, against your targeting', why: a.prov ? 'You gave no criteria, so these are assumptions from your offer' : 'Know whether this company is one you want', bad: a.tier === 3 ? 1 : 0, out: `${TIER[a.tier]}${a.prov && a.tier ? ', provisional' : ''}. ${a.why}` });
  // A confirmed exclusion or failed must-have stops here, however good the finding is
  if (a.block) return end(r, 'hold', { kind: 'excluded', rule: a.block });
  r.events.push({
    g: 5, what: 'Every finding, both ways', why: 'Use only a finding that connects to both', bad: f ? 0 : 1,
    out: (f ? `${f.name} chosen` : 'No finding connects to both') + (r.lost ? `. ${plural(r.lost, 'suggestion')} dropped because the wording wasn’t on the page` : ''),
  });
  if (!f) return end(r, 'hold', { kind: 'hold', gap: r.findings.some((x) => x.o[0] && !x.p[0]) ? `Some pages relate to your offer, but none of them connects to ${r.p.name}.` : r.gap || 'None of the pages we read connects to your offer.' });
  r.used = f.id;
  r.phase = 'write';
}
// The user accepted the title found on the page. The evidence was already judged against it, so nothing is searched again.
export function acceptTitle(r) {
  r.p.title = r.stop.current;
  Object.assign(r, { status: 'running', stop: null, finished: 0 });
  r.events.push({ g: 4, what: 'Your confirmation', why: 'You decide when sources disagree', out: `You chose the current title, ${r.p.title}` });
  compare(r);
  if (r.status === 'running') r.pending = pendingFor(r);
}

/* ---- Write and check ---- */
const offerOf = (r) => [r.p.offer, ...(r.p.rules || []).filter((x) => x.k === 'note').map((x) => x.t)].join(' ');
const evidence = (r, f) => { const s = r.sources[f.s]; return { quote: f.quote, source_title: s.title, publisher: s.pub, date: s.day || 'unknown' }; };
// An email to Dana must not talk about Dana
const third = (r, d) => ['subject', 'opening', 'idea', 'ask'].filter((k) => hasName(d[k], r.p.name) || (r.greet && new RegExp(`(^|[^\\p{L}])${r.greet.replace(/[^\p{L}\p{N} ]/gu, '.')}([^\\p{L}]|$)`, 'iu').test(d[k])));
async function compose(env, r, f) {
  const d = await draft(env, r, f);
  // One more try if it names or mislabels the reader
  if (!third(r, d).length && !PRONOUN.test(Object.values(d).join(' '))) return d;
  try {
    return await draft(env, r, f, 'Write to the prospect as "you". Do not use their name, he or she in any line.');
  } catch (e) {
    // Keep the first version. The check stage fixes those lines, and a paid answer isn't thrown away.
    if (e instanceof ServiceError) return d;
    throw e;
  }
}
async function draft(env, r, f, note) {
  const { name, company, title, offer } = r.p;
  const o = await ask(env, r, WRITE, { today: today(), prospect: { name, title, company }, offer: offerOf(r), finding: { ...evidence(r, f), fact: f.fact, credited_to_prospect: f.link === 'quoted', why_it_matters: f.m, how_it_connects: f.c }, ...(note ? { note } : {}) });
  return { subject: clip(plainLine(o.subject), 90).replace(/[.!]$/, ''), opening: plainLine(o.opening), idea: plainLine(o.idea), ask: plainLine(o.ask) };
}
const PRONOUN = /\b(he|she|him|his|her|hers)\b/i;
/* Checks wording twice: fixed rules for numbers and pronouns, and a second model that did not write the email. A disputed line is narrowed, checked again, then replaced with the source's own words or removed. */
async function verify(env, r, f, d) {
  const ev = { ...evidence(r, f), finding: f.fact }, base = [ev.quote, ev.source_title, r.sources[f.s].long, offerOf(r), r.p.title, r.p.company].join(' ');
  const safe = { subject: f.name, opening: `I saw this from ${ev.publisher}: “${f.quote}”`, idea: '', ask: 'Would it be useful to talk about this?' };
  const rule = (k, v) => PRONOUN.test(v) || third(r, { [k]: v }).length > 0 || (k !== 'idea' && strayNumbers(v, base).length > 0);
  const changed = new Set();
  for (let round = 0; round < 2; round++) {
    const o = await ask(env, r, CHECK, { evidence: ev, prospect: { name: r.p.name, title: r.p.title, company: r.p.company }, offer: offerOf(r), email: d });
    const bad = new Map();
    for (const k of Object.keys(safe)) if (d[k] && rule(k, d[k])) bad.set(k, '');
    // A complaint counts only if it points at words that are really in the line
    for (const p of o.problems) if (squash(p.words) && fold(d[p.line]).includes(fold(p.words))) bad.set(p.line, squash(p.fix));
    if (!bad.size) break;
    for (const [k, fix] of bad) {
      changed.add(k);
      d[k] = !round && fix && fold(fix) !== fold(d[k]) && !rule(k, fix) ? fix : safe[k];
    }
  }
  return { d, removed: changed.size };
}
function build(r, f, d) {
  const parts = [['', `Hi ${r.greet},`], ['fact', d.opening], ['idea', d.idea], ['offer', d.ask]].filter((x) => x[1]);
  let body = '';
  const cl = [];
  parts.forEach(([t, x], i) => { if (i) body += '\n\n'; if (t) cl.push({ t, x, s: body.length, e: body.length + x.length, ok: 1 }); body += x; });
  return { k: f.id, subject: d.subject, body, cl, b0: body, s0: d.subject };
}
async function write(env, r) {
  r.parts = await compose(env, r, r.findings.find((f) => f.id === r.used));
  r.events.push({ g: 6, what: 'Email from the chosen finding', why: 'Leave every other finding out', out: 'Subject and body written' });
  r.phase = 'check';
}
async function check(env, r) {
  const f = r.findings.find((x) => x.id === r.used), { d, removed } = await verify(env, r, f, { ...r.parts });
  r.events.push({ g: 7, what: 'Every sentence in the draft', why: 'A claim needs a passage behind it', out: removed ? `${plural(removed, 'line')} narrowed to what the source supports` : 'The opening matches its source. Nothing else states a new fact.' });
  r.draft = build(r, f, d);
  delete r.parts;
  end(r, 'review', null);
}
export async function redraft(env, r, id) {
  const f = r.findings.find((x) => x.id === id && x.st === 'fits');
  if (!f) return false;
  const { d } = await verify(env, r, f, await compose(env, r, f));
  r.prev = { used: r.used, draft: r.draft, reviewed: r.reviewed };
  r.used = id;
  r.draft = build(r, f, d);
  r.reviewed = false;
  return true;
}

/* ---- Questions about one finished run ---- */
// Uses only this run's saved evidence and the smaller model. An answer without a real reference, or with a number the evidence lacks, is not shown.
export async function answer(env, r, pool, q, more = {}) {
  const facts = {}, src = {};
  const put = (id, text, s, quote) => { if (text) { facts[id] = clip(text, 420); src[id] = { s: s || '', quote: clip(quote || '', 240) }; } };
  for (const [k, t] of Object.entries(more)) put(k, t);
  if (r) for (const c of r.account?.list || []) put(c.id, `Company criterion "${c.t}": ${c.state}. ${c.note}`, c.s, c.quote);
  if (r) for (const f of r.findings) put(f.id, `${f.id === r.used ? 'Finding used in the email' : f.st === 'fits' ? 'Finding that also fits' : 'Finding set aside'}: ${f.fact} "${f.quote}" ${f.why}`, f.s, f.quote);
  const all = Object.entries(r ? pool : {}).flatMap(([s, l]) => (r.sources[s]?.state === 'read' ? l.map((t, i) => ({ s, t, k: `${s}.${i + 1}` })) : [])), want = new Set(keywords(q));
  const near = all.map((x) => ({ ...x, n: keywords(x.t).filter((w) => want.has(w)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 5);
  for (const x of near) put(x.k, x.t, x.s, x.t);
  const use = { calls: 0, tokens: 0 };
  const o = await ask(env, { use }, ANSWER, r ? { question: q, prospect: { name: r.p.name, title: r.p.title, company: r.p.company }, offer: r.p.offer, outcome: r.status, evidence: facts } : { question: q, evidence: facts });
  const refs = [...new Set(o.refs)].filter((k) => facts[k]).slice(0, 3), text = clip(plainLine(o.answer), 420);
  const good = o.answerable && text && refs.length && !steering(text) && !strayNumbers(text, refs.map((k) => facts[k]).join(' ')).length;
  return good ? { ok: 1, text, refs: refs.filter((k) => src[k].s).map((k) => ({ s: src[k].s, quote: src[k].quote })) } : { ok: 0 };
}

/* ---- Control ---- */
export function pendingFor(r) {
  if (r.status !== 'running') return null;
  const open = Object.values(r.sources).filter((s) => s.state === 'open');
  return {
    plan: { g: 0, now: 'Reading your brief and planning searches' },
    search: r.queries[r.qi] && { g: 2, now: `Searching for ${r.queries[r.qi].now}`, q: r.queries[r.qi].q, why: r.queries[r.qi].why },
    read: { g: 3, now: `Reading ${plural(open.length, 'page')}`, ss: open.map((s) => s.id), what: 'The pages most likely to help', why: 'Use the pages themselves, not search summaries' },
    judge: { g: 4, now: 'Checking who each page is about, then comparing findings', what: 'The person, then every finding', why: 'Never credit a quote to the wrong person' },
    write: { g: 6, now: 'Writing the draft', what: 'Email from the chosen finding', why: 'Leave every other finding out' },
    check: { g: 7, now: 'Checking the draft against its source', what: 'Every sentence in the draft', why: 'A claim needs a passage behind it' },
  }[r.phase];
}
const STAGE = { plan: 1, search: 2, read: 3, judge: 4, write: 6, check: 7 };
export async function step(env, r, pool) {
  try {
    await { plan, search: find, read, judge, write, check }[r.phase](env, r, pool);
    r.tries = 0;
  } catch (e) {
    const s = e instanceof ServiceError ? e : new ServiceError('Preface', 'error');
    if (!(e instanceof ServiceError)) console.error('stage failed', r.phase, e?.stack?.split('\n').slice(0, 3).join(' | '));
    // A short rate limit is a pause, not a failure. At most three per run.
    if (s.why === 'limit' && s.wait <= 45 && r.waits < 3) { r.waits++; return Math.max(s.wait, 5); }
    fail(r, s.service, s.why, STAGE[r.phase]);
    r.finished = Date.now();
  }
  r.pending = pendingFor(r);
  return 0;
}
