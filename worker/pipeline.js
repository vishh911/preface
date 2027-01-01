// One research run, one stage per request. Each stage reads the saved run, does one job, and returns the changed run.
import { search, extract, think, ServiceError } from './providers.js';
import { PLAN, JUDGE, WRITE, CHECK } from './prompts.js';
import { clip, squash, fold, keywords, sameStory, sameTitle, hasName, samePerson, steering, plainText, passages, rank, literal, findDate, showDate, strayNumbers } from './text.js';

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
  for (let i = 0; ; i++) {
    try {
      r.use.calls++;
      const { out, tokens } = await think(env, { ...spec, input });
      r.use.tokens += tokens;
      return out;
    } catch (e) {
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
  const { name, company, title, domain, offer } = r.p;
  const o = await ask(env, r, PLAN, { today: today(), prospect: { name, company, title, domain }, offer });
  const tidy = (q) => clip(String(q).replace(/["“”]/g, ''), 110).replace('…', '');
  // A query must name the company, and must not carry the pitch to a search engine
  const good = (q) => fold(q).includes(fold(company).split(' ')[0]) && !fold(q).includes(fold(offer).slice(0, 40));
  const role = tidy(o.role_query), work = tidy(o.work_query), sell = tidy(o.offer_query);
  const kw = keywords(offer).slice(0, 3).join(' ');
  r.terms = o.terms.map((t) => clip(t, 30)).slice(0, 8);
  r.looking = clip(o.looking_for, 140);
  const all = [
    { q: hasName(role, name) && good(role) ? role : `${name} ${company} ${title}`.trim(), now: `${name}’s role`, why: 'Confirm who they are and what they do now' },
    { q: good(work) ? work : `${company} ${title} ${name} news`, now: 'news linked to their work', why: 'Find a recent event connected to them' },
    { q: good(sell) ? sell : `${company} ${kw}`, now: 'a link to what you sell', why: 'Look for anything connected to your offer' },
  ];
  r.queries = r.from ? [all[2]] : all.filter((x, i) => all.findIndex((y) => fold(y.q) === fold(x.q)) === i);
  r.events.push({ g: 0, what: `${name} and what you sell`, why: 'Decide what would count as a good reason', out: r.looking });
  if (r.from) r.events.push({ g: 1, what: 'Saved sources', why: 'The prospect hasn’t changed, so earlier pages still count', out: `${plural(Object.keys(r.sources).length, 'page')} reused from your research on ${r.from.time}` });
  r.events.push({ g: 1, what: 'Searches to run', why: 'Cover the person’s role, recent news and your offer', out: `${r.queries.length} ${r.queries.length === 1 ? 'search' : 'searches'} planned`, list: r.queries.map((x) => x.q) });
  r.phase = 'search';
}

/* ---- Search ---- */
const pubOf = (url, company) => {
  const h = new URL(url).hostname;
  return h.replace(/\.(com|co|org|net|io|in|ai)(\.\w\w)?$/, '').includes(slug(company)) ? company : h;
};
function candidate(r, x, qi) {
  const own = slug(x.url.split('/')[2]).includes(slug(r.p.company).slice(0, 14)) || (r.p.domain && new URL(x.url).hostname.endsWith(r.p.domain));
  const t = x.title + ' ' + x.content;
  return x.score + (own ? 0.35 : 0) + (hasName(t, r.p.name) ? 0.4 : 0) + Math.min(0.3, r.terms.filter((w) => fold(t).includes(fold(w))).length * 0.08) - (qi ? 0 : -0.05);
}
async function find(env, r) {
  const { q, now, why } = r.queries[r.qi], ev = { g: 2, q, why, hits: [], dup: [] };
  try {
    spend(r, 1);
    r.use.searches++;
    for (const x of await search(env, q)) {
      const same = Object.values(r.sources).find((s) => s.url === x.url || sameStory(s.title, x.title));
      if (same) {
        if (!ev.hits.includes(same.id)) { ev.hits.push(same.id); ev.dup.push(same.id); }
        if (same.url !== x.url) (same.also ||= []).push(x.url);
        same.score += 0.1;
        continue;
      }
      const id = 's' + (Object.keys(r.sources).length + 1);
      const title = squash(x.title) || new URL(x.url).hostname;
      const d = x.date && !isNaN(Date.parse(x.date)) ? new Date(x.date).toISOString().slice(0, 10) : null;
      r.sources[id] = { id, url: x.url, title, pub: pubOf(x.url, r.p.company), day: d, date: showDate(d), long: showDate(d, 1), label: clip(title, 26), state: 'found', score: candidate(r, x, r.qi), qi: r.qi };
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
// Opens the strongest page from each search first, then the next best overall
function choose(r) {
  const list = Object.values(r.sources).filter((s) => s.state === 'found').sort((a, b) => b.score - a.score);
  const room = r.from ? 2 : MAX_READ, pick = new Set();
  for (let i = 0; i < r.queries.length; i++) { const s = list.find((x) => x.qi === i && !pick.has(x)); if (s) pick.add(s); }
  for (const s of list) if (pick.size < room) pick.add(s);
  for (const s of list) { s.state = pick.has(s) ? 'open' : 'skip'; if (s.state === 'skip') s.note = 'Not opened. Other pages looked more relevant.'; }
}

/* ---- Read ---- */
async function read(env, r, pool) {
  const list = Object.values(r.sources).filter((s) => s.state === 'open');
  spend(r, 1);
  let got;
  try {
    got = await extract(env, list.map((s) => s.url));
  } catch (e) {
    r.use.credits--;
    throw e;
  }
  let good = 0;
  for (const s of list) {
    const raw = got.get(s.url), lines = raw ? plainText(raw).split('\n') : [], kept = lines.filter((t) => !steering(t)), text = kept.join('\n');
    // A second look after lines are joined, in case an instruction was split across two
    const clean = passages(text).filter((t) => !steering(squash(t)));
    const ev = { g: 3, s: s.id, why: s.qi === 0 && !r.from ? `Find ${r.p.name}’s current role` : s.qi === 1 ? 'Find what happened and who is quoted' : 'Look for a link to what you sell' };
    if (!clean.length) {
      s.state = 'bad';
      ev.bad = 1;
      ev.out = raw ? 'The page had no readable text' : 'Page didn’t load';
    } else {
      good++;
      s.state = 'read';
      if (!s.day) { s.day = findDate(text, s.url); s.date = showDate(s.day); s.long = showDate(s.day, 1); }
      pool[s.id] = rank(clean, { ...r.p, terms: r.terms }, 12).map((x) => x.t);
      ev.out = `${hasName(text, r.p.name) ? `Mentions ${r.p.name}` : `Doesn’t mention ${r.p.name}`}${lines.length > kept.length ? '. Text aimed at AI tools was ignored' : ''}`;
    }
    r.events.push(ev);
  }
  if (!good && !Object.values(r.sources).some((s) => s.state === 'read')) {
    for (const s of list) s.state = 'open';
    r.events = r.events.filter((e) => e.g !== 3);
    r.use.credits--;
    throw new ServiceError('Tavily', 'unreadable');
  }
  r.phase = 'judge';
}

/* ---- Judge: identity, then findings ---- */
async function judge(env, r, pool) {
  const index = {}, sources = [];
  const live = Object.values(r.sources).filter((s) => s.state === 'read' && pool[s.id]?.length);
  const per = live.length > 4 ? 4 : 5;
  for (const s of live) {
    const top = rank(pool[s.id], { ...r.p, terms: r.terms }, per);
    sources.push({ id: s.id, publisher: s.pub, title: clip(s.title, 140), date: s.day || 'unknown', passages: Object.fromEntries(top.map(({ t, i }) => { const k = `${s.id}.${i + 1}`; index[k] = { s: s.id, t }; return [k, clip(t, 440)]; })) });
  }
  const { name, company, title, domain, offer } = r.p;
  const o = await ask(env, r, JUDGE, { today: today(), prospect: { name, company, entered_title: title || 'not given', domain }, offer, sources });
  for (const l of o.labels) if (r.sources[l.source] && squash(l.label)) r.sources[l.source].label = clip(l.label, 26);

  const where = (k) => index[k]?.s || null, text = (k) => index[k]?.t || '';
  const all = (id) => (pool[id] || []).join('\n') + '\n' + r.sources[id].title;
  /* Identity. Every conclusion must point to a passage that names the person. */
  const I = o.identity, greet = squash(I.greet);
  r.greet = greet && fold(name).split(' ').includes(fold(greet)) ? greet : name;
  const anyPage = live.some((s) => hasName(all(s.id), name));
  const cited = hasName(text(I.passage), name) || (where(I.passage) && hasName(all(where(I.passage)), name));
  let st = I.status;
  const now = squash(I.current_title), seen = now && fold(text(I.passage)).includes(fold(now));
  if (st === 'title_differs' && (!title || sameTitle(title, now))) st = 'confirmed';
  if (st === 'title_differs' && !(cited && seen)) st = 'unclear';
  if (st === 'left_company' && !(cited && I.now_at && fold(all(where(I.passage))).includes(fold(I.now_at)) && fold(I.now_at) !== fold(company))) st = 'unclear';
  if (st === 'confirmed' && !anyPage) st = 'unclear';
  if (!title && seen && st === 'confirmed') r.p.title = now;

  /* Findings. The quote must be on the page, and the link to the person must be provable. */
  let lost = 0;
  const seenQ = new Set();
  r.findings = o.findings.map((f, n) => {
    const s = where(f.passage), q = s && literal(text(f.passage), f.quote);
    if (!q || seenQ.has(fold(q))) { lost += q ? 0 : 1; return null; }
    seenQ.add(fold(q));
    const src = r.sources[s], body = all(s), by = squash(f.said_by), other = by && !samePerson(by, name);
    let link = f.person_link, pwhy = clip(f.person_why, 120);
    if (link !== 'none' && other) { link = 'none'; pwhy = `The page credits ${by}, not ${r.greet}`; }
    if ((link === 'quoted' || link === 'named') && !hasName(body, name)) { link = 'none'; pwhy = `The page doesn’t mention ${r.greet}`; }
    const age = src.day ? (Date.now() - Date.parse(src.day)) / 864e5 : 0, old = age > 730;
    const stray = strayNumbers(f.fact, text(f.passage) + ' ' + src.title + ' ' + src.long);
    const fits = f.kind === 'signal' && link !== 'none' && f.offer_fits && !old && !stray.length && f.matters && f.connects;
    return {
      id: 'f' + (n + 1), s, n, name: clip(f.name, 30), fact: clip(f.fact, 260), quote: q, link, kind: f.kind,
      said: by && !other && hasName(body, by) ? `Exact passage from ${name}, quoted by ${src.pub}` : `Exact passage from ${src.pub}`,
      st: fits ? 'fits' : f.kind === 'role' ? 'role' : 'aside',
      p: [link === 'none' ? 0 : 1, pwhy], o: [f.offer_fits ? 1 : 0, clip(f.offer_why, 120)],
      m: clip(f.matters, 300), c: clip(f.connects, 340),
      why: old ? `From ${src.long}, which is too old to open with.` : stray.length ? 'The summary went further than the passage, so it was set aside.' : clip(f.verdict, 160),
      best: '',
    };
  }).filter(Boolean);
  r.events.push({
    g: 4, what: `${name}’s role and who each page credits`, why: 'Never credit a quote to the wrong person', bad: st === 'confirmed' ? 0 : 1,
    out: st === 'confirmed' ? `${r.p.title ? 'Role confirmed' : 'Person confirmed'}. ${clip(I.note, 200)}` : st === 'title_differs' ? 'The current title doesn’t match the one you entered' : clip(I.note, 220),
  });
  if (st === 'unclear') return end(r, 'who', { kind: 'who', note: clip(I.note, 240) || `The pages we read don’t confirm ${name} at ${company}.` });
  const best = r.findings.find((f) => f.n === o.chosen && f.st === 'fits') || r.findings.filter((f) => f.st === 'fits').sort((a, b) => ['quoted', 'named', 'their_area'].indexOf(a.link) - ['quoted', 'named', 'their_area'].indexOf(b.link) || (r.sources[b.s].day || '').localeCompare(r.sources[a.s].day || ''))[0];
  r.best = best?.id || null;
  for (const f of r.findings) f.best = f === best && f.n === o.chosen && o.chosen_why ? clip(o.chosen_why, 240) : f === best ? 'The strongest finding that connects to both.' : 'Chosen by you.';
  r.lost = lost;
  r.gap = clip(o.gap, 260);
  if (st !== 'confirmed') {
    const past = where(I.entered_passage);
    return end(r, 'confirm', { kind: 'confirm', moved: st === 'left_company' ? squash(I.now_at) : '', entered: title, current: now, src: where(I.passage), past: past && hasName(all(past), name) ? past : null, note: clip(I.note, 240) });
  }
  compare(r);
}
function compare(r) {
  const f = r.findings.find((x) => x.id === r.best);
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
const evidence = (r, f) => { const s = r.sources[f.s]; return { quote: f.quote, source_title: s.title, publisher: s.pub, date: s.day || 'unknown' }; };
async function compose(env, r, f) {
  const { name, company, title, offer } = r.p;
  const o = await ask(env, r, WRITE, { today: today(), prospect: { name, title, company }, offer, finding: { ...evidence(r, f), fact: f.fact, credited_to_prospect: f.link === 'quoted', why_it_matters: f.m, how_it_connects: f.c } });
  return { subject: clip(o.subject, 90).replace(/[.!]$/, ''), opening: squash(o.opening), idea: squash(o.idea), ask: squash(o.ask) };
}
const PRONOUN = /\b(he|she|him|his|her|hers)\b/i;
async function verify(env, r, f, d) {
  const ev = evidence(r, f), base = [ev.quote, ev.source_title, r.sources[f.s].long, r.p.offer, r.p.title, r.p.company].join(' ');
  let removed = 0;
  for (let round = 0; round < 2; round++) {
    const o = await ask(env, r, CHECK, { evidence: ev, prospect: { name: r.p.name, title: r.p.title, company: r.p.company }, offer: r.p.offer, email: d });
    let bad = 0;
    for (const k of ['subject', 'opening', 'idea', 'ask']) {
      const stray = k === 'idea' ? [] : strayNumbers(d[k], base);
      if (o[k].verdict === 'supported' && !stray.length && !PRONOUN.test(d[k])) continue;
      bad++;
      removed++;
      const fix = squash(o[k].fix);
      // The finding's own sentence is the narrowest true opening we have
      d[k] = fix && !strayNumbers(fix, base).length && !PRONOUN.test(fix) ? fix : k === 'opening' ? `I saw this from ${ev.publisher}: “${f.quote}”` : k === 'subject' ? f.name : k === 'idea' ? '' : 'Would it be useful to talk about this?';
    }
    if (!bad) return { d, removed };
  }
  // Still disputed after one rewrite: quote the source word for word and drop the suggestion
  return { d: { ...d, opening: `I saw this from ${ev.publisher}: “${f.quote}”`, subject: f.name }, removed };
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
