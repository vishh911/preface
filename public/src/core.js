/* ---------- Small tools ---------- */
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const low = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
/* The name to use in labels. Never guessed from the first word: it is the full name until research has confirmed how to greet them */
const nick = (r) => clip(r.greet || r.p.name, 22);
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const KEY = 'preface-1';

/* Updates the page in place, so focus, typing, scroll position and CSS transitions all survive a change */
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || (a.nodeType === 1 && a.dataset.k !== b.dataset.k)) {
    a.replaceWith(b);
    return;
  }
  if (a.nodeType === 3) {
    if (a.data !== b.data) a.data = b.data;
    return;
  }
  if (a.nodeType !== 1) return;
  const own = a.hasAttribute('data-own');
  for (const { name, value } of [...b.attributes])
    if (a.getAttribute(name) !== value && !(own && (name === 'd' || name === 'style'))) a.setAttribute(name, value);
  for (const { name } of [...a.attributes])
    if (!b.hasAttribute(name) && !(own && (name === 'd' || name === 'style'))) a.removeAttribute(name);
  if (a.nodeName === 'TEXTAREA') {
    if (a.value !== b.value) a.value = b.value;
    return;
  }
  if (a.nodeName === 'INPUT') {
    if (a.value !== b.value) a.value = b.value;
    return;
  }
  const old = [...a.childNodes],
    keyed = new Map(old.filter((n) => n.dataset?.k).map((n) => [n.dataset.k, n]));
  let at = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = n.dataset?.k;
    if (k && keyed.has(k)) {
      const m = keyed.get(k);
      keyed.delete(k);
      if (m !== at) a.insertBefore(m, at);
      else at = at.nextSibling;
      morph(m, n);
      continue;
    }
    while (at && at.dataset?.k && keyed.has(at.dataset.k) && !k) {
      const nx = at.nextSibling;
      if (![...b.childNodes].some((x) => x.dataset?.k === at.dataset.k)) {
        keyed.delete(at.dataset.k);
        at.remove();
        at = nx;
      } else break;
    }
    if (at && !k && !at.dataset?.k && at.nodeName === n.nodeName) {
      const nx = at.nextSibling;
      morph(at, n);
      at = nx;
    } else a.insertBefore(n, at);
  }
  while (at) {
    const nx = at.nextSibling;
    at.remove();
    at = nx;
  }
}
/* ---------- State ---------- */
let S;
const blank = () => ({ name: '', company: '', title: '', domain: '', offer: '', ideal: '', roles: '', needs: '', kinds: '' });
const BASE = ['name', 'company', 'title', 'domain', 'offer'];
const P = (k) => ({ ...blank(), ...EX.find((e) => e[0] === k)[3] });
const fresh = (keep = {}) => ({
  dark: matchMedia('(prefers-color-scheme:dark)').matches,
  view: 'new',
  runs: [],
  load: 'wait', // history: wait, ok, fail
  ready: true,
  cur: null,
  tab: 'draft',
  form: blank(),
  before: null, // the form an example or an edit replaced
  ex: null, // example the form was filled from
  from: null, // run being edited, so unchanged people keep their sources
  err: {},
  fail: null,
  send: 0,
  key: null,
  open: null,
  src: null,
  stage: null,
  editing: 0,
  work: null,
  note: '',
  msg: '',
  copy: '',
  ask: 0,
  who: { title: '', domain: '' },
  ref: 0, // targeting section open
  mem: !!memory(),
  exs: 0, // example list open
  exp: {}, // opened details in the evidence panel
  hq: '', // History: search, outcome, tier
  ho: '',
  ht: '',
  how: 'khilan',
  fs: null, // step opened in the flow diagram
  paused: 0, // opening drawing
  wide: 0, // side panel takes about half the width
  nf: '', // What's next: show only parts with this status
  queue: [], // prospects waiting their turn
  im: null, // the file being imported
  left: null, // new research still allowed today
  talk: {},
  panel: 0, // the assistant // questions asked, kept per run
  menu: 0,
  dim: 0,
  whoErr: '',
  intro: 99,
  flow: 99,
  story: undefined,
  w: 1440,
  ...keep,
});
const runs = () => S.runs;
const run = () => S.runs.find((r) => r.id === S.cur);
/* Server data, plus the two things every screen needs: the events so far with the one in progress, and a readable time */
function ready(r) {
  r.step = r.events.length;
  r.ev = r.pending ? [...r.events, r.pending] : r.events;
  const n = new Date(r.created);
  r.time = n.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + n.toTimeString().slice(0, 5);
  return r;
}
/* The recorded example behind the opening drawing, in the same shape as a run */
const sample = (k) => ({
  id: 'example',
  p: P(k),
  greet: SAMPLE[k].greet,
  status: k === 'conflict' ? 'confirm' : SAMPLE[k].used ? 'review' : 'hold',
  events: [],
  ev: [],
  step: 99,
  sources: Object.fromEntries(Object.entries(SOURCES).filter(([s]) => SAMPLE[k].f.some((f) => f.s === s)).map(([id, s]) => [id, { id, state: 'read', ...s }])),
  findings: SAMPLE[k].f,
  used: SAMPLE[k].used,
});
const evs = (r) => r.ev;
const live = (r) => r.status === 'running';
const passed = (r, g) => (r.id === 'example' ? r.status === 'review' || g < (r.status === 'hold' ? 6 : 5) : r.events.some((e) => e.g === g) && r.pending?.g !== g);
const fnd = (r, id) => r.findings.find((f) => f.id === id);
const ofSrc = (r, s) => r.findings.filter((f) => f.s === s);
/* Which of the two tests a page passes. A page that only names the person still connects to them */
const fitsP = (r, s) => (ofSrc(r, s).length ? ofSrc(r, s).some((f) => f.p[0]) : !!r.sources[s].named),
  fitsO = (r, s) => ofSrc(r, s).some((f) => f.o[0]);
const srcOf = (r, f) => r.sources[f.s];
/* what is known about a source now: none, found, reading, read, bad */
const sst = (r, s) => {
  const x = r.sources[s]?.state;
  return !x ? 'none' : x === 'read' || x === 'bad' ? x : r.pending?.ss?.includes(s) ? 'reading' : 'found';
};
const rep = (r, s) => r.events.some((e) => e.dup?.includes(s));
/* The drawing holds four pages. The chosen page always has a place, then pages with findings. The rest are listed in the steps. */
function srcList(r) {
  const val = (s) => (s.id === fnd(r, r.used)?.s ? 9 : 0) + (ofSrc(r, s.id).length ? 3 : 0) + ({ read: 2, open: 2, bad: 1 }[s.state] || 0) + Math.min(1, (s.score || 0) / 3);
  const all = Object.values(r.sources),
    pool = all.some((s) => s.state !== 'found') ? all.filter((s) => s.state !== 'skip') : all;
  const top = new Set([...pool].sort((a, b) => val(b) - val(a)).slice(0, 4));
  return all.filter((s) => top.has(s)).map((s) => s.id);
}
const known = (r) => r.findings.filter((f) => sst(r, f.s) === 'read');
const pOn = (r) => passed(r, 4),
  oOn = (r) => passed(r, 5);
const chosen = (r) => (oOn(r) && r.used) || null;
function dec(r, f) {
  if (!oOn(r)) return f.st === 'role' && pOn(r) ? 'Role check' : 'Not compared yet';
  if (f.id === chosen(r)) return r.draft ? 'Used in the draft' : 'Chosen';
  return { fits: 'Also fits', role: 'Role check', aside: 'Set aside' }[f.st];
}
const alts = (r) => (r.draft ? known(r).filter((f) => f.st === 'fits' && f.id !== r.used) : []);
const fact = (r) => r.draft?.cl.find((c) => c.t === 'fact');
const linked = (r) => !!fact(r)?.ok;
const edited = (r) => r.draft.body !== r.draft.b0 || r.draft.subject !== r.draft.s0;
const plain = (r) => r.draft.subject.trim() + '\n\n' + r.draft.body.trim();
const hollow = (r) => !r.draft.subject.trim() || !r.draft.body.trim();
const status = (r) =>
  ({
    running: 'In progress',
    review: r.reviewed ? 'Reviewed' : 'Ready for review',
    confirm: 'Needs confirmation',
    who: 'Needs confirmation',
    hold: 'On hold',
    failed: 'Research incomplete',
    stopped: 'Stopped',
  })[r.status];
const gist = (r) =>
  ({
    running: () => r.pending?.now || 'Research in progress',
    review: () => r.draft.subject.trim() || 'No subject',
    confirm: () => (r.stop.moved ? `May now work at ${r.stop.moved}` : `Listed as ${r.stop.current}`),
    who: () => 'We couldn’t confirm this person',
    hold: () => (r.stop.kind === 'excluded' ? r.account.why : 'No finding connects to both'),
    failed: () => WHY(r).h,
    stopped: () => 'You stopped this research',
  })[r.status]();
const stageNow = (r) => (live(r) ? (r.pending?.g ?? 0) : r.status === 'review' ? 8 : r.status === 'failed' ? r.stop.stage : (r.events.at(-1)?.g ?? 0));
function stageState(r, g) {
  const now = stageNow(r);
  if (live(r)) return g < now ? 'done' : g === now ? 'now' : 'next';
  if (g < now) return 'done';
  if (g > now) return 'off';
  return r.status === 'review' ? 'now' : 'stop';
}
const narrow = () => S.w < 860;

/* ---------- Shared pieces ---------- */
const b = (act, label, cls = '', v = '', attr = '') =>
  `<button type="button" class="b ${cls}" data-act="${act}" data-v="${esc(v)}" data-fk="${act}:${esc(v)}" ${attr}>${label}</button>`;
const ICON = {
  sun: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path d="M10 1.5v2.6M10 15.9v2.6M1.5 10h2.6M15.9 10h2.6M4 4l1.8 1.8M14.2 14.2 16 16M16 4l-1.8 1.8M5.8 14.2 4 16"/></svg>',
  moon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.6 12.3A7 7 0 0 1 7.7 3.4a7 7 0 1 0 8.9 8.9Z"/></svg>',
};
const themeBtn = () =>
  `<button type="button" class="b ico" data-act="theme" data-fk="theme" aria-label="Switch to ${S.dark ? 'light' : 'dark'} theme" title="Switch to ${S.dark ? 'light' : 'dark'} theme">${S.dark ? ICON.sun : ICON.moon}</button>`;
const logo = () =>
  `<button type="button" class="brand" data-act="new" data-fk="brand" aria-label="Preface, go to New research">${LOGO}<span>Preface</span></button>`;
/* The server only returns public http and https addresses it found itself. This checks again before linking. */
const open = (r, s) =>
  /^https?:\/\//.test(r.sources[s].url)
    ? `<a class="lnk" href="${esc(r.sources[s].url)}" target="_blank" rel="noopener noreferrer" data-fk="link:${s}">View original source<span class="sr"> on ${esc(new URL(r.sources[s].url).hostname)} in a new tab</span></a>`
    : '';
/* the two checks, drawn as the two pins of the illustration: solid when the finding connects, dashed when it does not */
const pinIcon = (s) =>
  `<svg class="pi ${s}" viewBox="0 0 18 22" aria-hidden="true"><ellipse cx="9" cy="16" rx="7.5" ry="4.4"/>${s === 'y' ? '<path d="M9 1.5V16"/><circle cx="9" cy="16" r="1.6"/>' : ''}</svg>`;
const yn = (r, f) => {
  const p = !pOn(r) ? 'q' : f.p[0] ? 'y' : 'n',
    o = !oOn(r) ? 'q' : f.o[0] ? 'y' : 'n';
  return `<ul class="yn"><li class="${p}">${pinIcon(p)}<b>${esc(nick(r))}</b> <span>${pOn(r) ? esc(f.p[1]) : 'Not checked yet'}</span></li><li class="${o}">${pinIcon(o)}<b>What you sell</b> <span>${oOn(r) ? esc(f.o[1]) : 'Not compared yet'}</span></li></ul>`;
};
const quote = (f) => `<mark>${esc(f.quote)}</mark>`;
function psg(r, f, shut) {
  const s = srcOf(r, f),
    me = f.id === r.used && linked(r),
    q = quote(f);
  return `<figure class="psg" data-k="psg-${f.id}" data-psg="${f.id}"><p class="said">${esc(f.said)}</p><blockquote>${me ? `<button type="button" class="q" data-act="back" data-fk="back:q">${q}<span class="sr">. Highlight the sentence in the email</span></button>` : q}</blockquote><figcaption><cite>${esc(s.title)}</cite><span>${esc(s.pub)}. ${esc(s.long)}.</span><span class="row">${open(r, f.s)}${me ? b('back', 'Show in email', 'txt', 'b') : ''}${shut ?? b('open', 'Close passage', 'txt', f.id)}</span></figcaption></figure>`;
}
/* our reasoning, kept apart from the source: why it matters to the person, and how it connects to the offer */
const reason = (r, f) =>
  `<section class="rsn" aria-label="Our reasoning"><h3>Our reasoning</h3><dl><div>${pinIcon('y')}<dt>Why it matters to ${esc(nick(r))}</dt><dd>${esc(f.m)}</dd></div><div>${pinIcon('y')}<dt>How it connects to what you sell</dt><dd>${esc(f.c)}</dd></div></dl><p class="hint">This is our inference. The source doesn’t say it.</p></section>`;
const prop = (r, f) =>
  `<div class="prop">${b('redraft', S.work === r.id ? 'Rewriting' : 'Rewrite using this finding', 'sec', f.id, S.work ? 'disabled' : '')}<p class="hint">${edited(r) ? 'Replaces your edited email. You can undo it.' : 'Replaces the subject and body. You can undo it.'} No new search.</p></div>`;
function spans(r, s, e, click) {
  let out = '',
    p = s;
  for (const c of [...r.draft.cl].filter((c) => !c.gone && c.e > s && c.s < e).sort((x, y) => x.s - y.s)) {
    const a = Math.max(c.s, p),
      z = Math.min(c.e, e);
    if (z <= a) continue;
    out +=
      esc(r.draft.body.slice(p, a)) +
      `<span class="cl ${c.t}${c.ok ? '' : ' bad'}${c.t === 'fact' && c.ok && S.open === r.used ? ' on' : ''}" data-cl="${c.t}"${click && c.t === 'fact' && c.ok ? ' data-act="ref"' : ''}>${esc(r.draft.body.slice(a, z))}</span>`;
    p = z;
  }
  return out + esc(r.draft.body.slice(p, e));
}
function ref(r) {
  const c = fact(r);
  if (!c || c.gone) return '';
  return c.ok
    ? `<button type="button" class="ref" data-k="ref" data-own data-act="ref" data-fk="ref" aria-expanded="${S.open === r.used}" aria-label="Source 1. Show the passage behind this sentence">1</button>`
    : `<span class="ref bad" data-k="ref" data-own role="img" aria-label="Edited. Check wording">!</span>`;
}
/* Restoring may only touch the sentence itself. If its place is no longer clear, the user chooses to add it back instead. */
const clearSpot = (r) => {
  const c = fact(r);
  if (!c || c.gone) return false;
  const t = r.draft.body.slice(c.s, c.e);
  return !t.includes('\n') && t.length <= c.x.length * 1.6 + 30;
};
const flag = (r) => {
  const c = fact(r);
  if (!c || c.ok) return '';
  return `<div class="flag" data-k="flag">${
    c.gone
      ? `<b>Source removed.</b> The sentence with a source is no longer in this email. ${b('putback', 'Add it back', 'txt')}`
      : clearSpot(r)
        ? `<b>Edited. Check wording.</b> This sentence no longer links to a source. ${b('restore', 'Restore sentence', 'txt')}`
        : `<b>Edited. Check wording.</b> We can’t tell which words replaced the sourced sentence. ${b('putback', 'Add the original as a new paragraph', 'txt')}`
  }</div>`;
};
const editor = (r) =>
  `<div class="ed" data-k="ed-${r.id}-${r.draft.k}"><div class="mir" aria-hidden="true">${spans(r, 0, r.draft.body.length)}\u200b</div>${ref(r)}<textarea id="body" data-fk="body" aria-label="Email body" spellcheck="true" maxlength="8000" ${S.work === r.id ? 'readonly' : ''}>${esc(r.draft.body)}</textarea></div>`;
function reader(r, { under, side } = {}) {
  let pos = 0;
  const c = fact(r);
  return (
    `<div class="rd" data-k="rd-${r.id}-${r.draft.k}">` +
    r.draft.body
      .split('\n\n')
      .map((t) => {
        const s = pos,
          e = s + t.length;
        pos = e + 2;
        const mine = r.draft.cl.filter((x) => !x.gone && x.s < e && x.e > s),
          f = mine.some((x) => x.t === 'fact');
        return `<div class="pp">${f ? ref(r) : ''}${side ? side(mine[0]) : ''}<p>${spans(r, s, e, 1)}</p>${f && under ? under() : ''}</div>`;
      })
      .join('') +
    '</div>'
  );
}
/* A text area, so a long subject wraps instead of running off a phone screen. Line breaks are removed. */
const subj = (r) =>
  `<label class="subj"><span>Subject</span><textarea id="subject" data-fk="subject" rows="1" maxlength="300" autocomplete="off" ${S.work === r.id ? 'readonly' : ''}>${esc(r.draft.subject)}</textarea></label>`;
const empty = (r) => (S.msg ? `<p class="err" data-k="msg" role="alert">${esc(S.msg)}</p>` : '');
const acts = (r) =>
  `<div class="acts">${r.reviewed ? `<span class="ok">Reviewed</span>${b('unrev', 'Undo review', 'txt')}` : b('rev', 'Mark as reviewed', 'sec')}${b('gmail', 'Open in Gmail<span class="sr">, in a new tab</span>', 'sec')}${b('copy', S.copy === 'ok' ? 'Email copied' : 'Copy email', 'pri' + (S.copy === 'ok' ? ' did' : ''))}</div>`;
const copyfail = (r) =>
  S.copy !== 'fail'
    ? ''
    : `<div class="warn cf" data-k="cf" role="alert"><p>We couldn’t copy the email. Select the text and copy it manually.</p><textarea id="manual" readonly rows="5" aria-label="Email as plain text">${esc(plain(r))}</textarea><div class="row">${b('seltext', 'Select text', 'sec')}${b('closecf', 'Close', 'txt')}</div></div>`;
const notice = (r) =>
  S.note
    ? `<div class="notice" data-k="note"><span>${esc(S.note)}</span>${r.prev ? b('undo', 'Undo', 'txt') : ''}${b('dismiss', 'Dismiss', 'txt')}</div>`
    : '';
const stat = (r) =>
  `<span class="st${r.reviewed ? ' done' : ''}">${r.reviewed ? 'Reviewed by you' : status(r)}${edited(r) ? '. Edited by you' : ''}</span>`;
const when = (r) => (live(r) ? 'Research in progress' : `Researched ${esc(r.time)}`);
/* What was missing, when a draft was still possible without it */
const part = (r) => {
  const pg = r.events.filter((e) => e.g === 3 && e.bad).length,
    q = r.events.filter((e) => e.g === 2 && e.bad).length;
  const t = [pg && (pg > 1 ? `${pg} pages didn’t load.` : 'One page didn’t load.'), q && (q > 1 ? `${q} searches didn’t finish.` : 'One search didn’t finish.')].filter(Boolean).join(' ');
  const sm = r.small && !live(r) ? '<p class="part">Today’s free limit for the larger model was reached, so a smaller model did some of this work. Check it closely.</p>' : '';
  return (t && r.status === 'review' ? `<p class="part">${t} The draft uses the sources that did.</p>` : '') + sm;
};
const counts = (r) => {
  const n = (k) => Object.values(r.sources).filter((s) => s.state === k).length,
    rp = Object.values(r.sources).filter((s) => rep(r, s.id)).length,
    q = r.use.searches;
  return [`${q} ${q === 1 ? 'search' : 'searches'}`, `${n('read')} ${n('read') === 1 ? 'page' : 'pages'} read`, n('bad') && `${n('bad')} unavailable`, rp && `${rp} ${rp === 1 ? 'repeat' : 'repeats'} grouped`].filter(Boolean).join(', ');
};

/* New research form */
const fld = (id, label, opt, ph = '') =>
  `<div class="f f-${id}"><label for="f-${id}">${label}${opt ? ' <i>optional</i>' : ''}</label><input id="f-${id}" data-form="${id}" data-fk="f-${id}" value="${esc(S.form[id])}" placeholder="${ph}" maxlength="${{ title: 150, domain: 253 }[id] || 100}" autocomplete="off" ${S.err[id] ? `aria-invalid="true" aria-describedby="e-${id}"` : ''}>${S.err[id] ? `<p class="err" id="e-${id}">${S.err[id]}</p>` : ''}</div>`;
const offerF = (label = 'What you sell') =>
  `<div class="f f-offer"><label for="f-offer">${label}</label><textarea id="f-offer" data-form="offer" data-fk="f-offer" rows="2" placeholder="Say what your product does and who it helps" maxlength="600" aria-describedby="h-offer${S.err.offer ? ' e-offer' : ''}" ${S.err.offer ? 'aria-invalid="true"' : ''}>${esc(S.form.offer)}</textarea>${S.err.offer ? `<p class="err" id="e-offer">${S.err.offer}</p>` : ''}<p class="hint" id="h-offer">Preface looks for a finding that connects the prospect’s work to this.</p></div>`;
const go = () =>
  `<div class="go"><button type="submit" class="b pri big" data-fk="go" ${S.send ? 'aria-disabled="true"' : ''}>${S.send ? 'Starting research' : 'Research prospect'}</button><p class="hint">Reads public pages. If a finding fits, it also writes a draft. No email is sent. <a class="lnk" href="/how-it-works#privacy" target="_blank" rel="noopener">How your details are used</a></p></div>`;
const unk = () =>
  S.fail ? `<div class="warn" data-k="unk" role="alert"><p>${esc(S.fail.message)}</p>${S.fail.id ? `<div class="row">${b('openrun', 'Open that research', 'sec', S.fail.id)}</div>` : ''}</div>` : '';
const filled = () => { const m = memory(); return Object.keys(blank()).some((k) => k !== 'kinds' && S.form[k].trim() && S.form[k] !== m?.[k]); };
const formBar = () =>
  S.before || filled()
    ? `<p class="bk">${S.before ? `Your previous details were replaced. ${b('unload', 'Undo', 'txt')} ` : ''}${filled() ? b('wipe', 'Clear form', 'txt') : ''}</p>`
    : '';
const exs = () =>
  `<div class="exs"><button type="button" class="b sec exb" data-act="exs" data-fk="exs" aria-expanded="${!!S.exs}" aria-controls="exl">${storyOf(S.form) ? `Example: ${EX.find((e) => e[0] === storyOf(S.form))[1]}` : 'Try an example'}<svg class="cv" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>${S.exs ? `<div class="exl" id="exl" data-k="exl">${EX.map(([id, n, t]) => b('load', `${n}<small>${t}</small>`, 'ex' + (storyOf(S.form) === id ? ' on' : ''), id, `aria-pressed="${storyOf(S.form) === id}"`)).join('')}</div>` : ''}</div>`;

/* Stage details, one per stage */
const srcLine = (r, s) => `<li>${esc(r.sources[s].title)}`;
function detail(r, g) {
  const list = evs(r)
      .map((e, i) => ({ e, i }))
      .filter((x) => x.e.g === g),
    st = stageState(r, g);
  if (g === 8)
    return r.draft
      ? `<p class="dh">Read the draft, check its source, then copy it or open it in Gmail. Nothing is sent from Preface.</p>`
      : `<p class="dh">${live(r) ? 'Not started yet.' : `No draft to review. ${esc(gist(r))}.`}</p>`;
  if (!list.length) return `<p class="dh">${st === 'off' ? `Not reached. Research stopped at “${STAGES[stageNow(r)]}”.` : st === 'stop' ? esc(gist(r)) + '.' : 'Not started yet.'}</p>`;
  const spare = g === 3 ? Object.values(r.sources).filter((s) => s.state === 'skip') : [];
  return (
    list
      .map(({ e, i }) => {
        const on = i === r.step;
        const body = on
          ? `<p class="di">${esc(e.now)}</p>${e.ss ? `<ul class="hits">${e.ss.map((s) => srcLine(r, s) + '</li>').join('')}</ul>` : ''}`
          : e.hits
            ? `<p class="do${e.bad ? ' bad' : ''}">${esc(e.out)}</p>${e.hits.length ? `<ul class="hits">${e.hits.map((s) => srcLine(r, s) + (e.dup.includes(s) ? ' <em>Repeat, grouped</em>' : '') + '</li>').join('')}</ul>` : ''}`
            : e.list
              ? `<p class="do">${esc(e.out)}</p><ul class="hits">${e.list.map((q) => `<li>“${esc(q)}”</li>`).join('')}</ul>`
              : `<p class="do${e.bad ? ' bad' : ''}">${esc(e.out)}</p>`;
        return `<div class="de" data-k="de${i}"><p class="dw">${e.q ? '“' + esc(e.q) + '”' : esc(e.s ? r.sources[e.s].title : e.what)}</p><p class="dy">${esc(e.why)}</p>${body}${e.s && !on ? open(r, e.s) : ''}</div>`;
      })
      .join('') +
    (spare.length ? `<div class="de" data-k="de-spare"><p class="dw">Found but not opened</p><p class="dy">Other pages looked more relevant</p><ul class="hits">${spare.map((s) => srcLine(r, s.id) + '</li>').join('')}</ul></div>` : '') +
    (g === 5 && r.account && oOn(r) ? `<h3 class="dh3">The company, against your targeting</h3>${r.account.list.length ? crits(r) : ''}<h3 class="dh3">Findings</h3>` : '') +
    (g === 5 && oOn(r)
      ? `<ul class="cmpl">${known(r)
          .map((f) => `<li><p class="cn"><b>${esc(f.name)}</b> ${dec(r, f)}</p>${yn(r, f)}${f.id === r.used ? '' : `<p class="dy">${esc(f.why)}</p>`}</li>`)
          .join('')}</ul>`
      : '')
  );
}
/* Everything known about one source */
function srcDetail(r, s) {
  const S_ = r.sources[s],
    st = sst(r, s),
    via = r.events.filter((e) => e.hits?.includes(s)),
    fs = pOn(r) ? known(r).filter((f) => f.s === s) : [];
  return `<div class="sd" data-k="sd-${s}"><h3>${esc(S_.title)}</h3><p class="dy">${esc(S_.pub)}. ${esc(S_.long)}.</p>${S_.kept ? `<p class="dy">Saved from your research on ${esc(r.from.time)}.</p>` : via.length ? `<p class="dy">Found by ${via.map((e) => '“' + esc(e.q) + '”').join(' and ')}${via.length > 1 ? '. Counted once.' : '.'}</p>` : ''}${S_.also?.length ? `<p class="dy">The same story appeared on ${S_.also.length} other ${S_.also.length > 1 ? 'pages' : 'page'}. Counted once.</p>` : ''}${st === 'bad' ? '<p class="do bad">Page didn’t load.</p>' : st === 'reading' ? '<p class="di">Reading now</p>' : st === 'found' ? `<p class="dy">${esc(S_.note || 'Not opened yet.')}</p>` : pOn(r) && !fs.length ? '<p class="dy">Nothing on this page was useful for this draft.</p>' : ''}
  ${fs.map((f) => `<div class="sf" data-k="sf-${f.id}"><p class="cn"><b>${esc(f.name)}</b> ${dec(r, f)}</p><p class="said">${esc(f.said)}</p><blockquote>${quote(f)}</blockquote>${oOn(r) && f.st === 'fits' ? reason(r, f) : yn(r, f) + (oOn(r) ? `<p class="why"><b>Our reasoning</b> ${esc(f.why)}</p>` : '')}${r.draft && f.st === 'fits' && f.id !== r.used ? prop(r, f) : ''}</div>`).join('')}<div class="row">${open(r, s)}${b('src', 'Close source', 'txt', s)}</div></div>`;
}
const nowBlock = (r) => {
  const e = r.pending,
    last = r.events.at(-1),
    bad = r.events.find((x) => x.bad && x.g < 4);
  return {
    now: e?.now || 'Saving the result',
    last: last ? (last.s ? r.sources[last.s].label.replace(/[….]$/, '') + '. ' : '') + last.out + (/[.…]$/.test(last.out) ? '' : '.') : 'Nothing finished yet.',
    next: STAGES[(e?.g ?? 7) + 1],
    bad: r.hang ? 'The free model service is busy. Research will continue in a moment.' : S.lost === 3 ? 'Research is paused because Preface isn’t responding. Everything found so far is saved.' : S.lost === 2 ? 'Preface isn’t responding. It will keep trying for a short while.' : S.lost ? 'Connection lost. Research will continue when you’re back online.' : bad ? `${bad.g === 2 ? 'One search didn’t finish' : 'One page didn’t load'}. Research is continuing without it.` : '',
  };
};
const nnl = (r) => {
  const n = nowBlock(r);
  return `<dl class="nnl" aria-live="off"><div class="n1"><dt>Now</dt><dd data-k="n${r.step}">${esc(n.now)}</dd></div><div><dt>Last result</dt><dd>${esc(n.last)}</dd></div><div><dt>Next</dt><dd>${n.next}</dd></div></dl>${n.bad ? `<p class="part">${n.bad}</p>` : ''}${S.lost === 3 ? b('resume', 'Try again', 'sec') : ''}`;
};

/* Stops: what happened, and what the rep can do. A service problem never reads as a verdict on the prospect. */
function WHY(r) {
  const { service, why, read, stage } = r.stop,
    what = service === 'Tavily' ? (stage === 3 ? 'Reading pages' : 'Search') : service === 'Groq' ? { 1: 'Planning', 4: 'Comparing findings', 6: 'Writing', 7: 'Checking the draft' }[stage] || 'The model service' : 'Research';
  const h = {
    timeout: `${what} timed out`, network: `${what} couldn’t connect`, limit: `${what} hit a free usage limit`, budget: 'The free search allowance is used up', runbudget: 'This run reached its search limit',
    setup: 'Live research isn’t set up correctly', malformed: `${what} returned an answer we couldn’t use`, unreadable: 'None of the pages could be opened',
  }[why] || `${what} didn’t finish`;
  const p = read ? `${read} ${read === 1 ? 'page was' : 'pages were'} read and saved. We can’t say yet whether a finding fits.` : 'No pages were read, so we can’t say whether a finding would fit.';
  return { h, p, again: !['budget', 'runbudget', 'setup'].includes(why) };
}
function stop(r) {
  const o = r.status,
    s = r.stop,
    who = esc(r.p.name),
    ed = (x) => b('editp', 'Edit prospect', 'sec', x);
  if (o === 'confirm')
    return s.moved
      ? { h: `${who} may now work at ${esc(s.moved)}`, p: 'Drafting is paused. Research on a new employer needs its own search.', x: `<dl class="ttl"><div><dt>You entered</dt><dd>${esc(r.p.company)}</dd></div><div><dt>The page says</dt><dd>${esc(s.moved)}${s.current ? `, ${esc(s.current)}` : ''}</dd><dd class="tb">From ${esc(r.sources[s.src].pub)}. ${esc(r.sources[s.src].long)}. ${open(r, s.src)}</dd></div></dl>`, a: b('editmove', 'Research them there', 'pri') + ed('x') }
      : {
          h: `${esc(r.sources[s.src].pub)} lists ${esc(nick(r))} as ${esc(s.current)}. Use this title?`,
          p: 'Drafting is paused until the title is settled.',
          x: `<dl class="ttl"><div><dt>You entered</dt><dd>${esc(s.entered)}</dd><dd class="tb">${s.past ? `Appears as an earlier title. ${open(r, s.past)}` : 'We found no current page with this title.'}</dd></div><div><dt>Current page lists</dt><dd>${esc(s.current)}</dd><dd class="tb">From ${esc(r.sources[s.src].label)}. ${esc(r.sources[s.src].long)}. ${open(r, s.src)}</dd></div></dl>`,
          a: b('usecur', 'Use current title', 'pri', '', S.work ? 'disabled' : '') + ed('x'),
        };
  if (o === 'hold' && s.kind === 'excluded') {
    const c = r.account.list.find((x) => x.id === s.rule);
    return { h: 'Outreach on hold', p: esc(sentence(r.account.why)), x: `${c?.s ? `<blockquote class="xq">${esc(c.quote)}</blockquote><p class="hint">${esc(r.sources[c.s].pub)}. ${esc(r.sources[c.s].long)}. ${open(r, c.s)}</p>` : ''}<p class="hint">No draft was written, because this breaks a rule you set. If the rule is wrong, change it and the saved pages are used again.</p>`, a: b('editicp', 'Edit targeting', 'pri', 'x') + b('fresh', 'Research someone else', 'sec', 'x') };
  }
  if (o === 'hold')
    return { h: 'Outreach on hold', p: esc(s.gap), x: `<p class="hint">No draft was written. We checked ${counts(r)}. Change the offer if something else you sell fits ${esc(nick(r))}’s work.</p>`, a: b('editoffer', 'Edit offer', 'pri', 'x') + b('fresh', 'Research someone else', 'sec', 'x') };
  if (o === 'failed') {
    const w = WHY(r);
    return { h: `${w.h}. Your details are still here.`, p: w.p, x: '', a: (w.again ? b('retry', s.read ? 'Continue research' : 'Try again', 'pri', '', S.work ? 'disabled' : '') : '') + ed('x') };
  }
  if (o === 'stopped') return { h: 'You stopped this research', p: 'Everything found so far is saved. Nothing more will be searched unless you continue.', x: '', a: b('retry', 'Continue research', 'pri', '', S.work ? 'disabled' : '') + ed('x') };
  return {
    h: `We couldn’t confirm ${who} at ${esc(r.p.company)}`,
    p: esc(s.note),
    x: `<p class="hint">A current job title or the company’s website usually settles it. Checking again runs new searches.</p><form class="who" data-fid="who" novalidate><div class="f"><label for="w-title">Job title</label><input id="w-title" data-who="title" data-fk="w-title" maxlength="150" value="${esc(S.who.title)}" autocomplete="off"></div><div class="f"><label for="w-domain">Company domain</label><input id="w-domain" data-who="domain" data-fk="w-domain" maxlength="253" value="${esc(S.who.domain)}" autocomplete="off"></div>${S.whoErr ? `<p class="err" role="alert">${esc(S.whoErr)}</p>` : ''}<div class="row"><button class="b pri" data-fk="whogo">Check again</button>${ed('x')}</div></form>`,
    a: '',
  };
}
const stopBox = (r) => {
  const s = stop(r);
  return `<section class="stop" data-k="stop-${r.status}"><h2 tabindex="-1">${s.h}</h2><p>${s.p}</p>${part(r)}${s.x}${s.a ? `<div class="row">${s.a}</div>` : ''}${S.msg ? `<p class="err" role="alert">${esc(S.msg)}</p>` : ''}</section>${['hold', 'confirm'].includes(r.status) ? why3(r) : ''}${''}`;
};
const back = () => (run() ? `<p class="bk">${b('torun', `Back to ${esc(run().p.name)}’s research`, 'txt')}</p>` : '');
const histNote = () =>
  `<p class="hint">Only this browser can open these runs. Each one is deleted after 24 hours. ${S.ask ? `Delete all ${S.runs.length} now? ${b('clearyes', 'Delete history', 'txt')} ${b('clearno', 'Keep it', 'txt')}` : b('clearask', 'Clear history', 'txt')}</p>${S.msg ? `<p class="err" role="alert">${esc(S.msg)}</p>` : ''}`;
const histEmpty = () => {
  const inbox = S.ho === 'needs', h = `<div class="he" data-k="he-${inbox ? 'needs' : 'all'}"><h1 tabindex="-1">${inbox ? 'Needs review' : 'All research'}</h1>`;
  if (S.load === 'wait') return `${h}<p>Loading your saved research.</p></div>`;
  if (S.load !== 'ok') return `${h}<p>We couldn’t load your saved research. Check your connection, or try again in a moment.</p>${b('reload', 'Try again', 'pri')}</div>`;
  if (inbox) return `${h}<p class="ld"><b>Nothing needs your review.</b> Drafts to check and questions only you can answer appear here. Everything else stays in All research.</p><div class="row">${b('new', 'New research', 'pri big', 'e')}${b('history', 'See all research', 'sec big', 'e')}</div></div>`;
  return `${h}<p class="ld">Everyone you research appears here with the decision, the reason and the next step.</p><div class="row">${b('new', 'New research', 'pri big', 'e')}${b('import', 'Import a list', 'sec big', 'e')}</div>${egList()}</div>`;
};

/* ---------- Render ---------- */
let last = '';
/* The assistant sits beside the page when both fit, and the page is laid out for the width left */
const docked = () => !!S.panel && S.aw >= 1260;
function render() {
  sync();
  const at = S.view + S.cur;
  // On a small screen it covers the page, so moving somewhere else closes it
  if (S.panel && !docked() && S.at && S.at !== at) S.panel = 0;
  S.at = at;
  if (S.aw) S.w = S.aw - (docked() ? 400 : 0);
  const app = $('#app'),
    r = run(),
    kind = S.view === 'run' && !r ? 'history' : S.view === 'run' ? (live(r) ? 'running' : r.status === 'review' ? 'review' : 'stop') : S.view;
  const a = document.activeElement,
    fk = app.contains(a) ? a.dataset.fk : null,
    key = [S.view, S.cur, kind, S.view === 'run' ? S.tab : ''].join();
  app.className = `p pA ${S.dark ? 'dark' : 'light'} v-${kind} t-${S.tab}`;
  const n = app.cloneNode(false);
  n.innerHTML = view(r, kind);
  n.className = app.className;
  n.style.cssText = app.style.cssText;
  morph(app, n);
  if (key !== last) {
    const sc = $('.scr', app) || app;
    sc.scrollTop = 0;
    app.scrollTop = 0;
    if (fk && !$(`#app [data-fk="${CSS.escape(fk)}"]`)) $('#app h1, #app h2[tabindex]')?.focus({ preventScroll: true });
    last = key;
  }
  route();
  kick();
  save();
}
let until = 0,
  raf = 0;
function lay() {
  const app = $('#app');
  leader(app);
  const ed = $('.ed', app),
    cl = ed && $('.mir .cl.fact', ed),
    rf = ed && $('.ref', ed);
  if (rf && cl) rf.style.top = cl.offsetTop + 'px';
  const sj = $('#subject', app);
  if (sj && (sj.value !== sj.seen || sj.offsetWidth !== sj.wide)) {
    sj.style.height = 'auto';
    sj.style.height = sj.scrollHeight + 'px';
    sj.seen = sj.value;
    sj.wide = sj.offsetWidth;
  }
}
function kick(ms = 750) {
  until = performance.now() + ms;
  if (!raf) {
    lay();
    raf = requestAnimationFrame(function f() {
      lay();
      raf = performance.now() < until ? requestAnimationFrame(f) : 0;
    });
  } else lay();
}
const say = (m) => {
  const l = $('#live');
  l.textContent = '';
  setTimeout(() => (l.textContent = m), 30);
};
/* This tab remembers the unfinished form and which screen was open. Research itself is saved on the server. */
let st = 0;
const save = () => {
  clearTimeout(st);
  st = setTimeout(keep, 150);
};
function keep() {
  try {
    const { view, cur, tab, form, before, ex, from, key } = S;
    sessionStorage.setItem(KEY, JSON.stringify({ view, cur, tab, form, before, ex, from, key }));
  } catch {}
}

/* ---------- Editing: links follow their sentence and drop when its wording changes ---------- */
function edit(r, n) {
  const d = r.draft,
    a = d.body;
  if (a === n) return;
  let p = 0;
  while (p < a.length && p < n.length && a[p] === n[p]) p++;
  let q = 0;
  while (q < a.length - p && q < n.length - p && a[a.length - 1 - q] === n[n.length - 1 - q]) q++;
  const oe = a.length - q,
    dx = n.length - a.length;
  d.body = n;
  for (const c of d.cl) {
    if (!c.gone) {
      if (oe <= c.s) {
        c.s += dx;
        c.e += dx;
      } else if (p < c.e) {
        const s = Math.min(c.s, p),
          e = oe >= c.e ? n.length - q : c.e + dx;
        c.s = s;
        c.e = Math.max(s, e);
        if (!n.slice(c.s, c.e).trim()) {
          c.gone = 1;
          c.ok = 0;
        }
      }
    }
    const i = !c.gone && n.slice(c.s, c.e) === c.x ? c.s : n.indexOf(c.x);
    if (i >= 0) {
      c.s = i;
      c.e = i + c.x.length;
      c.ok = 1;
      c.gone = 0;
    } else if (!c.gone) c.ok = 0;
  }
}
function touched(r, was) {
  if (r.reviewed) {
    r.reviewed = false;
    say('Review cleared because the draft changed.');
  } else if (was && !linked(r)) say('Edited. Check wording. This sentence no longer links to a source.');
  if (S.open === r.used && !linked(r)) S.open = null;
  S.copy = S.msg = '';
  later(r);
}
/* Which example the form still matches exactly, if any */
const same = (a, b_) => a.trim().toLowerCase() === b_.toLowerCase();
const storyOf = (f) => EX.find((e) => BASE.every((k) => same(f[k], e[3][k])))?.[0] || null;
/* A new person or company can't keep details that came from an example */
function dropSample() {
  const x = S.ex && P(S.ex);
  if (!x) return;
  const co = !same(S.form.company, x.company),
    who = !same(S.form.name, x.name);
  if (!co && !who) return;
  if (S.form.title === x.title) S.form.title = '';
  if (co && S.form.domain === x.domain) S.form.domain = '';
  // Keep watching until both have changed, because people edit one field at a time
  if (co && who) S.ex = null;
}
const clear = () => Object.assign(S, { exp: {}, menu: 0, open: null, src: null, stage: null, editing: 0, note: '', msg: '', copy: '', whoErr: '', ask: 0 });
function show(r) {
  flush();
  S.cur = r.id;
  S.view = 'run';
  clear();
  S.who = { title: r.p.title, domain: r.p.domain };
  S.tab = r.status === 'review' ? 'draft' : 'research';
  S.open = r.draft && linked(r) ? r.used : null;
}

/* ---------- Actions ---------- */
let focusOn = null,
  flashOn = 0;
const replace = (form, ex = null) => {
  S.exs = 0;
  if (filled() && !storyOf(S.form) && JSON.stringify(S.form) !== JSON.stringify(form)) S.before = { form: S.form, ex: S.ex, from: S.from };
  Object.assign(S, { form, ex, from: null, err: {}, fail: null, key: null });
};
const ACT = {
  wide: () => { S.wide = S.wide ? 0 : 1; },
  pause: () => {
    S.paused = S.paused ? 0 : 1;
    animate(S.paused ? null : 'intro');
  },
  theme: () => {
    S.dark = !S.dark;
    try {
      localStorage.setItem(KEY + '-theme', S.dark ? 'dark' : 'light');
    } catch {}
    say((S.dark ? 'Dark' : 'Light') + ' theme on.');
  },
  /* The form keeps whatever was typed. Only Clear form, or starting a run, empties it. */
  new: () => {
    flush();
    S.menu = 0;
    S.view = 'new';
    S.src = null;
    S.msg = '';
  },
  fresh: () => {
    ACT.new();
    replace(start0());
    focusOn = 'f-name';
  },
  history: () => {
    flush();
    Object.assign(S, { hq: '', ho: '', ht: '', menu: 0 });
    S.view = 'history';
    S.ask = 0;
    S.msg = '';
    if (S.load === 'fail') boot();
  },
  needs: () => {
    ACT.history();
    S.ho = 'needs';
  },
  hclear: () => Object.assign(S, { hq: '', ho: '', ht: '' }),
  opennext: (v) => ACT.openrun(v),
  rerun: (v) => {
    const r = S.runs.find((x) => x.id === v);
    if (r) return start_({ ...r.p }, null);
  },
  how: () => {
    flush();
    Object.assign(S, { view: 'how', menu: 0, msg: '' });
  },
  case: (v) => {
    S.how = v;
    S.fs = null;
  },
  tryit: (v) => {
    ACT.new();
    ACT.load(v);
  },
  menu: () => {
    S.menu = S.menu ? 0 : 1;
  },
  exs: () => {
    S.exs = S.exs ? 0 : 1;
  },
  exp: (v) => {
    S.exp = { ...S.exp, [v]: !S.exp[v] };
  },
  refine: () => {
    S.ref = S.ref ? 0 : 1;
  },
  memedit: () => {
    S.ref = 1;
    Object.assign(S.form, memory());
    focusOn = 'f-offer';
  },
  memclear: () => {
    const m = memory();
    remember(null);
    S.mem = false;
    if (m) for (const k of MINE) if (S.form[k] === m[k]) S.form[k] = '';
    focusOn = 'f-offer';
    say('Saved seller details cleared from this device.');
  },
  reload: () => boot(),
  resume: () => {
    S.lost = 0;
    drive(S.cur);
  },
  torun: () => {
    flush();
    S.menu = 0;
    if (run()) S.view = 'run';
  },
  load: (v) => {
    replace(P(v), v);
    focusOn = 'exs';
    say('Example loaded. Research has not started.');
  },
  unload: () => {
    Object.assign(S, S.before, { before: null, err: {}, fail: null, key: null });
    say('Your previous details are back.');
  },
  wipe: () => {
    replace(blank());
    focusOn = 'f-name';
    say('Form cleared.');
  },
  editp: () => {
    const r = run();
    ACT.new();
    replace(formOf(r.p));
    S.ref = r.p.rules?.length || r.p.roles ? 1 : 0;
    S.from = r.id;
    focusOn = 'f-name';
  },
  editoffer: () => {
    ACT.editp();
    focusOn = 'f-offer';
  },
  editicp: () => {
    ACT.editp();
    S.ref = 1;
    focusOn = 'f-needs';
  },
  editmove: () => {
    const r = run();
    ACT.new();
    replace({ ...formOf(r.p), company: r.stop.moved, title: r.stop.current || '', domain: '' });
    focusOn = 'go';
  },
  usecur: () => ask('confirm', 'Title updated. Research continues.'),
  retry: () => ask('retry', 'Research continues.'),
  halt: () => ask('stop', 'Research stopped.'),
  again: () => start_({ ...run().p }, null),
  tab: (v) => {
    S.tab = v;
    S.src = null;
  },
  stage: (v) => {
    const g = +v;
    S.stage = S.stage === g ? null : g;
    S.src = null;
  },
  follow: () => {
    S.stage = null;
    S.src = null;
  },
  src: (v) => {
    S.src = S.src === v ? null : v;
    S.stage = null;
  },
  open: (v) => {
    S.open = S.open === v ? null : v;
  },
  ref: () => {
    const r = run();
    S.open = S.open === r.used ? null : r.used;
    S.src = null;
    if (S.open) say('Passage open.');
  },
  back: () => {
    flashOn = 1;
  },
  redraft: async (v) => {
    const r = run();
    if (S.work) return;
    S.work = r.id;
    S.msg = '';
    render();
    say('Rewriting the email from saved sources.');
    await flush();
    const x = await api('POST', `/${r.id}/redraft`, { finding: v });
    S.work = null;
    if (x.run) merge(x.run, 1);
    if (S.cur !== r.id || S.view !== 'run') return;
    const n = run();
    if (!x.run || n.used !== v) {
      S.msg = x.error?.message || 'The email wasn’t rewritten. Try again.';
      return;
    }
    Object.assign(S, { open: v, src: null, copy: '', editing: 0, tab: 'draft', note: `Rewritten using the “${fnd(n, v).name}” finding.` });
    focusOn = 'undo:';
    say(S.note);
  },
  undo: async () => {
    const r = run();
    if (S.work) return;
    S.work = r.id;
    await flush();
    const x = await api('PUT', `/${r.id}/draft`, { undo: 1 });
    S.work = null;
    if (!x.run) {
      S.msg = x.error?.message || 'We couldn’t undo that. Try again.';
      return;
    }
    merge(x.run, 1);
    if (S.cur !== r.id) return;
    S.note = '';
    S.open = linked(run()) ? run().used : null;
    focusOn = 'copy:';
    say('Previous draft restored.');
  },
  dismiss: () => {
    S.note = '';
  },
  edit: () => {
    S.editing = 1;
    focusOn = 'body';
  },
  done: () => {
    S.editing = 0;
    focusOn = 'edit:';
  },
  rev: async () => {
    const r = run();
    if (blocked(r)) return;
    await flush();
    const x = await put(r, { reviewed: true, mark: 1 });
    if (!x.run) {
      S.msg = x.error?.message || 'We couldn’t save your review. Try again.';
      return;
    }
    // Only if nothing was typed while it saved
    if (!r.dirty) r.reviewed = x.run.reviewed;
    focusOn = 'unrev:';
    say('Marked as reviewed.');
  },
  unrev: async () => {
    const r = run();
    r.reviewed = false;
    later(r);
    focusOn = 'rev:';
    say('Review removed.');
  },
  restore: () => {
    const r = run(),
      c = fact(r);
    if (!clearSpot(r)) return ACT.putback();
    edit(r, r.draft.body.slice(0, c.s) + c.x + r.draft.body.slice(c.e));
    r.reviewed = false;
    S.open = r.used;
    later(r);
    say('Original sentence restored with its source.');
  },
  /* Adds the sentence as its own paragraph after the greeting. Every other character stays as it was. */
  putback: () => {
    const r = run(),
      c = fact(r),
      at = r.draft.body.indexOf('\n\n');
    c.gone = 1;
    edit(r, at < 0 ? c.x + (r.draft.body ? '\n\n' + r.draft.body : '') : r.draft.body.slice(0, at) + '\n\n' + c.x + r.draft.body.slice(at));
    r.reviewed = false;
    S.open = r.used;
    later(r);
    say('Original sentence added with its source. Nothing else changed.');
  },
  // Opens Gmail's own compose window with the current text. The address stays empty and nothing is sent.
  gmail: () => {
    const r = run();
    if (blocked(r)) return;
    const u = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(r.draft.subject.trim())}&body=${encodeURIComponent(r.draft.body.trim().replace(/\r?\n/g, '\r\n'))}`;
    if (u.length > 7500) {
      S.note = 'This email is too long to open in Gmail. Use Copy email instead.';
      return;
    }
    window.open(u, '_blank', 'noopener,noreferrer');
    say('Gmail opened in a new tab. Add the address and check the email before you send it.');
  },
  copy: async () => {
    const r = run();
    if (blocked(r)) return;
    try {
      await navigator.clipboard.writeText(plain(r));
      S.copy = 'ok';
      say('Email copied. Subject and body only.');
      clearTimeout(ACT.t);
      ACT.t = setTimeout(() => {
        if (S.copy === 'ok') {
          S.copy = '';
          render();
        }
      }, 3500);
    } catch {
      S.copy = 'fail';
    }
  },
  seltext: () => {
    const m = $('#manual');
    m.focus();
    m.select();
  },
  closecf: () => {
    S.copy = '';
    focusOn = 'copy:';
  },
  openrun: (v) => {
    const r = S.runs.find((x) => x.id === v);
    if (r) {
      show(r);
      if (!live(r)) animate('flow');
    }
  },
  clearask: () => {
    S.ask = 1;
    focusOn = 'clearno:';
  },
  clearno: () => {
    S.ask = 0;
    focusOn = 'clearask:';
  },
  clearyes: async () => {
    const x = await api('DELETE', '');
    S.ask = 0;
    if (x.error) {
      S.msg = 'We couldn’t delete your history. Try again.';
      return;
    }
    Object.assign(S, { runs: [], cur: null, from: null });
    say('History deleted.');
  },
};
const blocked = (r) => {
  if (!hollow(r)) return false;
  S.msg = r.draft.subject.trim() ? 'The email is empty. Add some text first.' : r.draft.body.trim() ? 'Add a subject first.' : 'Add a subject and an email first.';
  focusOn = r.draft.subject.trim() ? 'body' : 'subject';
  if (narrow() && focusOn === 'body') S.editing = 1;
  return true;
};
async function act(el) {
  await ACT[el.dataset.act]?.(el.dataset.v, el);
  if (el.dataset.act === 'seltext') return;
  render();
  if (focusOn) {
    const t = $(`#app [data-fk="${CSS.escape(focusOn)}"]`);
    focusOn = null;
    t?.focus({ preventScroll: t.id !== 'body' && !t.dataset.form });
  }
  if (flashOn) {
    flashOn = 0;
    const c = $('#app .cl.fact');
    if (c) {
      const b_ = c.getBoundingClientRect();
      if (b_.top < 90 || b_.bottom > innerHeight - 40) c.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
      c.classList.remove('fl');
      void c.offsetWidth;
      c.classList.add('fl');
    }
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && !(e.target.closest('a') && !el.matches('a'))) act(el);
});
document.addEventListener('input', (e) => {
  const t = e.target,
    r = run();
  if (t.dataset.form) {
    S.form[t.dataset.form] = t.value;
    delete S.err[t.dataset.form];
    S.fail = S.key = null;
    if (S.intro < 99) animate(null);
  } else if (t.dataset.hist) {
    S[t.dataset.hist] = t.value;
  } else if (t.dataset.who) {
    S.who[t.dataset.who] = t.value;
    S.whoErr = '';
  } else if (t.id === 'body') {
    const w = linked(r);
    edit(r, t.value);
    touched(r, w);
  } else if (t.id === 'subject') {
    r.draft.subject = t.value.replace(/\s*[\r\n]+\s*/g, ' ');
    touched(r, 0);
  } else return;
  render();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.kind) {
    S.form.kinds = JSON.stringify({ ...kinds(S.form), [t.dataset.kind]: t.value });
    delete S.err.needs;
    S.key = null;
    return render();
  }
  if ('mem' in t.dataset) {
    S.mem = t.checked;
    remember(S.mem ? S.form : null);
    say(S.mem ? 'Your seller details are saved on this device.' : 'Saved seller details cleared from this device.');
    return render();
  }
  if (!['name', 'company'].includes(e.target.dataset.form)) return;
  dropSample();
  render();
});
document.addEventListener('mouseup', (e) => {
  if (e.target.id === 'body')
    setTimeout(() => {
      const t = $('#body'),
        r = run(),
        c = r && fact(r);
      if (!t || !c?.ok || t.selectionStart !== t.selectionEnd) return;
      if (t.selectionStart > c.s && t.selectionStart < c.e && S.open !== r.used) {
        S.open = r.used;
        render();
      }
    });
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.dataset.fid === 'talk') return; // handled in ask.js
  if (e.target.dataset.fid === 'who') {
    const r = run(),
      w = { title: S.who.title.trim(), domain: S.who.domain.trim() };
    if (!w.title && !w.domain) S.whoErr = 'Enter a job title or company domain.';
    else if (same(w.title, r.p.title) && same(w.domain, r.p.domain)) S.whoErr = 'Change one of these details before checking again.';
    else return start_({ ...r.p, ...w }, null);
    return render();
  }
  dropSample();
  const f = S.form;
  S.err = {};
  S.fail = null;
  if (!f.name.trim()) S.err.name = 'Enter the prospect’s name.';
  if (!f.company.trim()) S.err.company = 'Enter the company name.';
  if (!f.offer.trim()) S.err.offer = 'Enter what you sell.';
  const rules = rulesOf(f),
    odd = clash(rules);
  if (odd) {
    S.err.needs = `“${odd[0].t}” and “${odd[1].t}” ask for opposite things. Change one.`;
    S.ref = 1;
  }
  if (toErr()) return;
  if (S.mem && !storyOf(f)) remember(f);
  start_({ ...f, rules: rules.filter((r) => r.k !== 'skip') }, S.from);
});
const toErr = () => {
  const bad = ['name', 'company', 'title', 'domain', 'offer', 'needs'].find((k) => S.err[k]);
  if (!bad) return false;
  render();
  $('#f-' + bad)?.focus();
  return true;
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'subject') return e.preventDefault();
  if (e.key === 'Escape' && (S.exs || S.menu)) {
    const back_ = S.exs ? 'exs' : 'menu';
    S.exs = S.menu = 0;
    render();
    return $(`#app [data-fk="${back_}"]`)?.focus();
  }
  if (e.key !== 'Escape' || S.view !== 'run') return;
  const r = run();
  if (S.src) {
    const v = S.src;
    S.src = null;
    render();
    $(`#app [data-fk="src:${v}"]`)?.focus();
  } else if (S.open) {
    const v = S.open;
    S.open = null;
    render();
    ($(`#app [data-fk="${v === r.used ? 'ref' : 'open:' + v}"]`) || $('#app .ref'))?.focus();
  } else if (S.stage !== null) {
    const v = S.stage;
    S.stage = null;
    render();
    $(`#app [data-fk="stage:${v}"]`)?.focus();
  }
});
for (const [ev, on] of [
  ['mouseover', 1],
  ['focusin', 1],
  ['mouseout', 0],
  ['focusout', 0],
])
  document.addEventListener(ev, (e) => {
    if (e.target.closest?.('.ref,.q')) $('#app').classList.toggle('hv', !!on);
  });
