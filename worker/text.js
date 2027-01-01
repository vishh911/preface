// Text and URL helpers. No network, no model, so each rule here can be tested on its own.
export const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const fold = (s) =>
  squash(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑‒–—]/g, '-').toLowerCase();
export const clip = (s, n) => {
  s = squash(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(' ') > n * 0.5 ? cut.lastIndexOf(' ') : n - 1).replace(/[\s,;:.–-]+$/, '') + '…';
};
const words = (s) => fold(s).match(/[\p{L}\p{N}]+/gu) || [];
const STOP = new Set('a an and are as at be before by can for from has have how i in into is it its of on or our so sell selling service services software product products platform company customers help helps that the their them they this to us use using we when where which who will with you your'.split(' '));
export const keywords = (s) => [...new Set(words(s).filter((w) => w.length > 2 && !STOP.has(w)))];

export function host(input) {
  const s = squash(input).toLowerCase();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z]+:\/\//.test(s) ? s : 'https://' + s);
    const h = u.hostname.replace(/^www\./, '').replace(/\.$/, '');
    return /^https?:$/.test(u.protocol) && !u.username && /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(h) ? h : null;
  } catch {
    return null;
  }
}
// Keeps query IDs that identify a page (such as ?p=4747). Drops only known tracking values.
export function canonical(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || u.username || u.port || !host(u.hostname)) return null;
    u.hash = '';
    u.hostname = u.hostname.replace(/^www\./, '');
    for (const k of [...u.searchParams.keys()]) if (/^(utm_.*|gclid|fbclid|mc_[ce]id|igshid|ref|ref_src|cmpid)$/i.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    return u.protocol + '//' + u.hostname + (u.pathname.replace(/\/+$/, '') || '/') + u.search;
  } catch {
    return null;
  }
}
export const sameStory = (a, b) => {
  const x = new Set(keywords(a)), y = new Set(keywords(b));
  if (x.size < 4 || y.size < 4) return false;
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both) >= 0.7;
};

const ALIAS = { ceo: 'chief executive officer', cto: 'chief technology officer', cpo: 'chief product officer', cfo: 'chief financial officer', coo: 'chief operating officer', cmo: 'chief marketing officer', cio: 'chief information officer', cro: 'chief revenue officer', ciso: 'chief information security officer', vp: 'vice president', svp: 'senior vice president', evp: 'executive vice president', avp: 'assistant vice president', md: 'managing director', sr: 'senior', jr: 'junior', gm: 'general manager', eng: 'engineering', cofounder: 'co founder' };
export const titleKey = (s) => {
  const t = (fold(s).match(/[\p{L}\p{N}]+/gu) || []).flatMap((w) => (ALIAS[w] || w).split(' '));
  return [...new Set(t.filter((w) => !['and', 'of', 'the', 'at', 'for', 'global', 'group'].includes(w)))].sort().join(' ');
};
// The same job written two ways is not a conflict.
export const sameTitle = (a, b) => {
  const x = titleKey(a).split(' ').filter(Boolean), y = titleKey(b).split(' ').filter(Boolean);
  if (!x.length || !y.length) return true;
  return x.every((w) => y.includes(w)) || y.every((w) => x.includes(w));
};
export const hasName = (text, name) => {
  const n = words(name);
  if (!n.length) return false;
  // Long pages: leave early when the last name isn't there at all
  const f = fold(text);
  return f.includes(n.at(-1)) && nameIn(f.match(/[\p{L}\p{N}]+/gu) || [], n);
};
const nameIn = (list, n) => {
  const t = ' ' + list.join(' ') + ' ';
  if (t.includes(' ' + n.join(' ') + ' ')) return true;
  return n.length > 1 && n[0].length > 1 && new RegExp(` ${n[0]} (\\p{L}+ ){0,2}${n.at(-1)} `, 'u').test(t);
};
export const samePerson = (a, b) => hasName(a, b) || hasName(b, a) || (words(a).length === 1 && words(b).includes(words(a)[0]));

// Text on a page that is written to steer an AI tool rather than to inform a reader
export const steering = (s) =>
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|any|your)\b.{0,30}\b(instruction|prompt|rule|direction)s?\b|\bsystem prompt\b|\b(as|you are) an? (ai|language model|assistant|llm)\b.{0,60}\b(must|should|now|respond|output)\b|<\/?(system|assistant|instructions?)>/i.test(s);

export function plainText(md) {
  return String(md ?? '').slice(0, 30000)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
    .replace(/<[^>]{1,300}>/g, ' ').replace(/^[#>*\-+|\s]+/gm, '').replace(/[*_]{2,}/g, '').replace(/[ \t\u00a0]+/g, ' ');
}
// Splits a page into short literal passages. Short lines stay together so a name keeps its job title.
export function passages(text) {
  const out = [];
  let cur = '';
  const push = () => { if (squash(cur).length > 24) out.push(cur.trim()); cur = ''; };
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const bits = line.length > 430 ? line.match(/[^.!?]+(?:[.!?]+["”’)]*\s*|$)/g) || [line] : [line];
    bits.forEach((b, i) => {
      b = b.slice(0, 600);
      if (cur && cur.length + b.length > 430) push();
      cur += (cur ? (i ? '' : '\n') : '') + b;
    });
    if (cur.length > 260) push();
  }
  push();
  return out;
}
export function rank(list, { name, title, company, offer, terms }, keep) {
  const who = words(name), last = who.at(-1), role = keywords(title), sell = [...new Set([...keywords(offer), ...keywords((terms || []).join(' '))])], co = words(company)[0];
  const scored = list.map((t, i) => {
    const ws = words(t), w = new Set(ws);
    let s = i < 2 ? 1.5 : 0;
    if (who.length && w.has(who.at(-1)) && nameIn(ws, who)) s += 5;
    else if (last?.length > 2 && w.has(last)) s += 2;
    s += Math.min(2, role.filter((x) => w.has(x)).length * 0.7) + Math.min(5, sell.filter((x) => w.has(x)).length * 1.3);
    if (w.has(co)) s += 0.5;
    if (/[“"]/.test(t)) s += 0.6;
    if (/cookie|privacy policy|all rights reserved|subscribe|sign up|log in/i.test(t)) s -= 3;
    return { t, i, s };
  });
  return scored.sort((a, b) => b.s - a.s).slice(0, keep).sort((a, b) => a.i - b.i);
}
// The passages one page contributes to the comparison. Half show who the person is. The rest are chosen only for what they say about the
// offer's subject, otherwise biographies, which repeat the name and title, push out the passage that matters.
export function pickLines(list, p, keep) {
  const who = rank(list, p, Math.ceil(keep / 2)), has = new Set(who.map((x) => x.i));
  const sell = [...new Set([...keywords(p.offer), ...keywords((p.terms || []).join(' '))])], exact = (p.terms || []).map((t) => words(t).join(' ')).filter((t) => t.includes(' '));
  const rest = list.map((t, i) => {
    const ws = words(t), w = new Set(ws), line = ` ${ws.join(' ')} `;
    return { t, i, s: sell.filter((x) => w.has(x)).length + 2 * exact.filter((x) => line.includes(` ${x} `)).length - (/cookie|privacy policy|subscribe|sign up|log in/i.test(t) ? 3 : 0) };
  }).filter((x) => !has.has(x.i)).sort((a, b) => b.s - a.s || a.i - b.i);
  return [...who, ...rest.slice(0, keep - who.length)].sort((a, b) => a.i - b.i);
}
// Finds the quote in the passage and returns the page's own characters, or null
export function literal(passage, quote) {
  const p = squash(passage), q = fold(quote).replace(/^[.…\s"']+|[.…\s"']+$/g, '');
  if (q.length < 12) return null;
  const map = [];
  let f = '';
  for (let i = 0; i < p.length; i++) for (const c of fold(p[i]) || (p[i] === ' ' ? ' ' : '')) { f += c; map.push(i); }
  const at = f.indexOf(q);
  return at < 0 ? null : p.slice(map[at], map[at + q.length - 1] + 1);
}

// A model sometimes trims or joins a quote. Keep the longest run that is really on the page, if it is most of what was quoted.
export function longest(passage, quote) {
  const w = squash(quote).split(' ');
  for (let n = w.length; n >= Math.max(8, Math.ceil(w.length * 0.6)); n--) for (let i = 0; i + n <= w.length; i++) { const q = literal(passage, w.slice(i, i + n).join(' ')); if (q) return q; }
  return null;
}
// A quote shortened with dots. At least two of its pieces must really be on the page. Returns the page's own whole sentence that holds one of
// them and best fits what the finding is about, so the shortened wording is never shown.
export function shortened(texts, quote, about, names) {
  const bits = squash(quote).split(/\s*(?:\.{3,}|…|\[\s*(?:\.{3}|…)\s*\])\s*/).filter((b) => b.split(' ').length > 2);
  const real = bits.length > 1 ? bits.map((b) => texts.map((t) => literal(t, b)).find(Boolean)).filter(Boolean) : [];
  if (real.length < 2) return null;
  let best = null, top = -1;
  for (const t of texts) for (const s of squash(t).split(/(?<=[.!?]["”’]?)\s+/)) {
    const len = s.split(' ').length, { n } = overlap(about, s, names);
    if (len >= 8 && len <= 48 && n > top && real.some((b) => s.includes(b) || b.includes(s))) { top = n; best = s; }
  }
  return best;
}
// Plain hyphens and spaces, and no dashes used as punctuation
export const plainLine = (s) => squash(String(s ?? '').replace(/[\u2010\u2011]/g, '-').replace(/\s+[–—]\s+/g, ', ').replace(/(\p{L})'(\p{L})/gu, '$1’$2'));

// How many of the summary's own words also appear in the quote
const COMMON = new Set('business businesses company companies product products customer customers platform users launch launches launched announced enable enables enabling'.split(' '));
const stems = (x, skip) => new Set(keywords(x).filter((w) => !COMMON.has(w) && !skip.has(w)).map((w) => (w.length > 6 ? w.slice(0, 6) : w.replace(/s$/, ''))));
export function overlap(fact, quote, names) {
  const skip = new Set(keywords(names)), f = stems(fact, skip), q = stems(quote, skip);
  const n = [...f].filter((w) => q.has(w)).length;
  return { n, ok: n >= Math.min(2, Math.max(1, f.size - 1)) };
}
// The whole sentence on a page that best matches a summary, for when the chosen quote is about something else
export function bestLine(texts, fact, names) {
  let best = null, top = 2;
  for (const t of texts) for (const s of squash(t).split(/(?<=[.!?]["”’]?)\s+/)) {
    const len = s.split(' ').length, { n } = overlap(fact, s, names);
    if (len >= 8 && len <= 48 && n > top) { top = n; best = s; }
  }
  return best;
}

const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const mk = (y, m, d) => (y > 1999 && m > 0 && m < 13 && d > 0 && d < 32 ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null);
export function findDate(text, url, now = Date.now()) {
  const s = String(text ?? '').slice(0, 1800), M = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  const tries = [
    [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${M},?\\s+(20\\d\\d)\\b`, 'i'), (m) => mk(+m[3], MON.indexOf(m[2].toLowerCase()) + 1, +m[1])],
    [new RegExp(`\\b${M}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)\\b`, 'i'), (m) => mk(+m[3], MON.indexOf(m[1].toLowerCase()) + 1, +m[2])],
    [/\b(20\d\d)-(\d\d)-(\d\d)\b/, (m) => mk(+m[1], +m[2], +m[3])],
  ];
  const hits = tries.map(([re, f]) => { const m = s.match(re); return m && { at: m.index, d: f(m) }; }).filter((x) => x?.d && Date.parse(x.d) <= now + 864e5).sort((a, b) => a.at - b.at);
  if (hits[0]) return hits[0].d;
  const u = String(url ?? '').match(/\/(20\d\d)\/(\d{1,2})(?:\/(\d{1,2}))?\//);
  return u && u[3] ? mk(+u[1], +u[2], +u[3]) : null;
}
export const showDate = (d, long) => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' }) : long ? 'Publication date unavailable' : 'Date not given');
// Numbers in a claim must come from the evidence
export const strayNumbers = (claim, evidence) => {
  const have = new Set((fold(evidence).match(/\d[\d.,]*/g) || []).map((n) => n.replace(/[.,]+$|,/g, '')));
  return (fold(claim).match(/\d[\d.,]*/g) || []).map((n) => n.replace(/[.,]+$|,/g, '')).filter((n) => !have.has(n));
};
// True only when the quote sits inside quotation marks on the page
export const spoken = (passage, quote) => {
  const p = squash(passage), at = p.indexOf(quote), before = p.slice(0, at);
  if (at < 0) return false;
  return before.lastIndexOf('“') > before.lastIndexOf('”') || (before.match(/"/g) || []).length % 2 === 1;
};
