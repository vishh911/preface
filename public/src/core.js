/* ---------- Small tools ---------- */
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const low = (s) => s[0].toLowerCase() + s.slice(1),
  first = (n) => {
    const f = n.trim().split(' ')[0];
    return f.replace('.', '').length < 2 ? n.trim() : f;
  };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const KEY = 'preface-concept-a-1';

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
let S,
  uid = 0;
const blank = () => ({ name: '', company: '', title: '', domain: '', offer: '' });
const P = (k) => ({ ...EX.find((e) => e[0] === k)[3] });
function mkDraft(k) {
  const [subject, parts] = DRAFT[k];
  let body = '';
  const cl = [];
  parts.forEach(([t, x], i) => {
    if (i) body += '\n\n';
    if (t) cl.push({ t, x, s: body.length, e: body.length + x.length, ok: 1 });
    body += x;
  });
  return { k, subject, body, cl, b0: body, s0: subject };
}
function mkRun(key, p, step, time) {
  const r = {
    id: 'r' + ++uid,
    key,
    p: { ...p },
    step: step ?? EVENTS[key].length,
    time: time || '',
    used: null,
    d: null,
    prev: null,
    rev: false,
  };
  if (r.step >= EVENTS[key].length) finish(r);
  return r;
}
const initial = (r) => (r.key === 'shashank' ? 'rize' : 'refund');
const dkey = (r, f) => (r.key === 'shashank' ? 's/' : 'k/') + f;
function finish(r) {
  if (!r.time) {
    const n = new Date();
    r.time = n.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + n.toTimeString().slice(0, 5);
  }
  if (OUT[r.key] === 'review' && !r.d) {
    r.used = initial(r);
    r.d = mkDraft(dkey(r, r.used));
  }
}
function fresh(keep = {}) {
  uid = 0;
  const hist = [
    mkRun('khilan', P('khilan'), null, '31 Dec 2026, 17:42'),
    mkRun('shashank', P('shashank'), null, '31 Dec 2026, 17:20'),
    mkRun('hold', { ...P('khilan'), offer: DOCK }, null, '31 Dec 2026, 16:58'),
    mkRun('conflict', P('conflict'), null, '31 Dec 2026, 16:31'),
    mkRun('partial', P('khilan'), null, '31 Dec 2026, 16:12'),
    mkRun('failed', P('khilan'), null, '31 Dec 2026, 16:05'),
    mkRun('ambiguous', { name: 'S. Kumar', company: 'Razorpay', title: '', domain: '', offer: OFFER }, null, '31 Dec 2026, 15:50'),
  ];
  return {
    dark: matchMedia('(prefers-color-scheme:dark)').matches,
    view: 'new',
    hist,
    extra: [],
    cur: null,
    tab: 'draft',
    form: blank(),
    err: {},
    unk: 0,
    open: null,
    src: null,
    stage: null,
    editing: 0,
    play: 0,
    note: '',
    copy: '',
    block: 0,
    empty: 0,
    who: { title: '', domain: '' },
    whoErr: '',
    intro: 99,
    flow: 99,
    story: undefined,
    w: 1440,
    ...keep,
  };
}
const runs = () => (S.empty ? S.extra : [...S.extra, ...S.hist]);
const run = () => [...S.extra, ...S.hist].find((r) => r.id === S.cur);
const evs = (r) => EVENTS[r.key];
const live = (r) => r.step < evs(r).length;
const outc = (r) => (live(r) ? 'running' : OUT[r.key]);
const passed = (r, g) => evs(r).every((e, i) => e.g !== g || i < r.step) && evs(r).some((e) => e.g === g && evs(r).indexOf(e) < r.step);
const fnd = (r, id) => FIND[r.key].find((f) => f.id === id);
const ofSrc = (r, s) => {
  const l = FIND[r.key].filter((f) => f.s === s);
  return l.length ? l : KH.filter((f) => f.s === s);
};
const srcOf = (f) => SOURCES[f.s];
/* what is known about a source at this point in the run: none, found, reading, read, bad */
function sst(r, s) {
  let st = 'none';
  evs(r).forEach((e, i) => {
    if (i < r.step && e.hits?.includes(s)) st = 'found';
    if (e.s === s) {
      if (i < r.step) st = e.bad && e.g === 3 ? 'bad' : 'read';
      else if (i === r.step) st = 'reading';
    }
  });
  return st;
}
const rep = (r, s) => evs(r).some((e, i) => i < r.step && e.dup?.includes(s));
const srcList = (r) => {
  const o = [];
  evs(r).forEach((e) => e.hits?.forEach((s) => o.includes(s) || o.push(s)));
  return o;
};
const known = (r) => FIND[r.key].filter((f) => sst(r, f.s) === 'read');
const pOn = (r) => passed(r, 4),
  oOn = (r) => passed(r, 5);
const chosen = (r) => r.used || (oOn(r) && OUT[r.key] === 'review' ? initial(r) : null);
function dec(r, f) {
  if (!oOn(r)) return f.st === 'role' && pOn(r) ? 'Role check' : 'Not compared yet';
  if (f.id === chosen(r)) return 'Used in the draft';
  return { fits: 'Also fits', role: 'Role check', aside: 'Set aside' }[f.st];
}
const alts = (r) => (r.d ? known(r).filter((f) => f.st === 'fits' && f.id !== r.used) : []);
const fact = (r) => r.d?.cl.find((c) => c.t === 'fact');
const linked = (r) => !!fact(r)?.ok;
const edited = (r) => r.d.body !== r.d.b0 || r.d.subject !== r.d.s0;
const plain = (r) => r.d.subject + '\n\n' + r.d.body;
const status = (r) =>
  ({
    running: 'In progress',
    review: r.rev ? 'Reviewed' : 'Ready for review',
    confirm: 'Needs confirmation',
    who: 'Needs confirmation',
    hold: 'On hold',
    failed: 'Search failed',
  })[outc(r)];
const gist = (r) =>
  ({
    running: 'Research in progress',
    review: r.d?.subject + (r.key === 'partial' ? '. One page didn’t load.' : ''),
    confirm: 'Razorpay lists a different title',
    who: 'The name could match more than one person',
    hold: 'No finding connects to the offer',
    failed: 'Search timed out',
  })[outc(r)];
const stageNow = (r) => (live(r) ? evs(r)[r.step].g : OUT[r.key] === 'review' ? 8 : evs(r).at(-1).g);
function stageState(r, g) {
  const now = stageNow(r);
  if (live(r)) return g < now ? 'done' : g === now ? 'now' : 'next';
  if (g < now) return 'done';
  if (g > now) return 'off';
  return OUT[r.key] === 'review' ? 'now' : 'stop';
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
const open = (s) =>
  `<a class="lnk" href="${esc(SOURCES[s].url)}" target="_blank" rel="noopener" data-fk="src:${s}">Open source<span class="sr"> on razorpay.com in a new tab</span></a>`;
/* the two checks, drawn as the two pins of the illustration: solid when the finding connects, dashed when it does not */
const pinIcon = (s) =>
  `<svg class="pi ${s}" viewBox="0 0 18 22" aria-hidden="true"><ellipse cx="9" cy="16" rx="7.5" ry="4.4"/>${s === 'y' ? '<path d="M9 1.5V16"/><circle cx="9" cy="16" r="1.6"/>' : ''}</svg>`;
const yn = (r, f) => {
  const p = !pOn(r) ? 'q' : f.p[0] ? 'y' : 'n',
    o = !oOn(r) ? 'q' : f.o[0] ? 'y' : 'n';
  return `<ul class="yn"><li class="${p}">${pinIcon(p)}<b>${esc(first(r.p.name))}</b> <span>${pOn(r) ? esc(f.p[1]) : 'Not checked yet'}</span></li><li class="${o}">${pinIcon(o)}<b>What you sell</b> <span>${oOn(r) ? esc(f.o[1]) : 'Not compared yet'}</span></li></ul>`;
};
/* only exact words are marked. A summary is shown unmarked */
const quote = (f) => (f.sum ? esc(f.quote) : `<mark>${esc(f.quote)}</mark>`);
function psg(r, f, shut) {
  const s = srcOf(f),
    me = f.id === r.used && linked(r),
    q = quote(f);
  return `<figure class="psg" data-k="psg-${f.id}" data-psg="${f.id}"><p class="said">${esc(f.said)}</p><blockquote>${me ? `<button type="button" class="q" data-act="back" data-fk="back:q">${q}<span class="sr">. Highlight the sentence in the email</span></button>` : q}</blockquote><figcaption><cite>${esc(s.title)}</cite><span>${esc(s.pub)}. ${esc(s.long)}.</span><span class="row">${open(f.s)}${me ? b('back', 'Show in email', 'txt', 'b') : ''}${shut ?? b('open', 'Close passage', 'txt', f.id)}</span></figcaption></figure>`;
}
/* our reasoning, kept apart from the source: why it matters to the person, and how it connects to the offer */
const reason = (r, f) =>
  `<section class="rsn" aria-label="Our reasoning"><h3>Our reasoning</h3><dl><div>${pinIcon('y')}<dt>Why it matters to ${esc(first(r.p.name))}</dt><dd>${esc(f.m)}</dd></div><div>${pinIcon('y')}<dt>How it connects to what you sell</dt><dd>${esc(f.c)}</dd></div></dl><p class="hint">Razorpay hasn’t reported a problem with this.</p></section>`;
const prop = (r, f) =>
  `<div class="prop"><p class="lab">Proposed opening</p><p class="ptx">${esc(DRAFT[dkey(r, f.id)][1][1][1])}</p>${b('redraft', 'Redraft from this finding', 'sec', f.id)}<p class="hint">${edited(r) ? 'Replaces your edited wording. You can undo it.' : 'Replaces the subject and body. You can undo it.'}</p></div>`;
function spans(r, s, e, click) {
  let out = '',
    p = s;
  for (const c of [...r.d.cl].filter((c) => !c.gone && c.e > s && c.s < e).sort((x, y) => x.s - y.s)) {
    const a = Math.max(c.s, p),
      z = Math.min(c.e, e);
    if (z <= a) continue;
    out +=
      esc(r.d.body.slice(p, a)) +
      `<span class="cl ${c.t}${c.ok ? '' : ' bad'}${c.t === 'fact' && c.ok && S.open === r.used ? ' on' : ''}" data-cl="${c.t}"${click && c.t === 'fact' && c.ok ? ' data-act="ref"' : ''}>${esc(r.d.body.slice(a, z))}</span>`;
    p = z;
  }
  return out + esc(r.d.body.slice(p, e));
}
function ref(r) {
  const c = fact(r);
  if (!c || c.gone) return '';
  return c.ok
    ? `<button type="button" class="ref" data-k="ref" data-own data-act="ref" data-fk="ref" aria-expanded="${S.open === r.used}" aria-label="Source 1. Show the passage behind this sentence">1</button>`
    : `<span class="ref bad" data-k="ref" data-own role="img" aria-label="Edited. Check wording">!</span>`;
}
const flag = (r) => {
  const c = fact(r);
  return !c || c.ok || c.gone
    ? ''
    : `<div class="flag" data-k="flag"><b>Edited · Check wording</b> This sentence no longer links to a source. ${b('restore', 'Restore sentence', 'txt')}</div>`;
};
const editor = (r) =>
  `<div class="ed" data-k="ed-${r.id}-${r.d.k}"><div class="mir" aria-hidden="true">${spans(r, 0, r.d.body.length)}\u200b</div>${ref(r)}<textarea id="body" data-fk="body" aria-label="Email body" spellcheck="true">${esc(r.d.body)}</textarea></div>`;
function reader(r, { under, side } = {}) {
  let pos = 0;
  const c = fact(r);
  return (
    `<div class="rd" data-k="rd-${r.id}-${r.d.k}">` +
    r.d.body
      .split('\n\n')
      .map((t) => {
        const s = pos,
          e = s + t.length;
        pos = e + 2;
        const mine = r.d.cl.filter((x) => !x.gone && x.s < e && x.e > s),
          f = mine.some((x) => x.t === 'fact');
        return `<div class="pp">${f ? ref(r) : ''}${side ? side(mine[0]) : ''}<p>${spans(r, s, e, 1)}</p>${f && under ? under() : ''}</div>`;
      })
      .join('') +
    '</div>'
  );
}
const subj = (r) =>
  `<label class="subj"><span>Subject</span><input id="subject" data-fk="subject" value="${esc(r.d.subject)}" autocomplete="off"></label>`;
const acts = (r) =>
  `<div class="acts">${r.rev ? `<span class="ok">Reviewed</span>${b('unrev', 'Undo review', 'txt')}` : b('rev', 'Mark as reviewed', 'sec')}${b('copy', S.copy === 'ok' ? 'Email copied' : 'Copy email', 'pri' + (S.copy === 'ok' ? ' did' : ''))}</div>`;
const copyfail = (r) =>
  S.copy !== 'fail'
    ? ''
    : `<div class="warn cf" data-k="cf" role="alert"><p>We couldn’t copy the email. Select the text and copy it manually.</p><textarea id="manual" readonly rows="5" aria-label="Email as plain text">${esc(plain(r))}</textarea><div class="row">${b('seltext', 'Select text', 'sec')}${b('closecf', 'Close', 'txt')}</div></div>`;
const notice = (r) =>
  S.note
    ? `<div class="notice" data-k="note"><span>${esc(S.note)}</span>${r.prev ? b('undo', 'Undo', 'txt') : ''}${b('dismiss', 'Dismiss', 'txt')}</div>`
    : '';
const stat = (r) =>
  `<span class="st${r.rev ? ' done' : ''}">${r.rev ? 'Reviewed by you' : status(r)}${edited(r) ? '. Edited by you' : ''}</span>`;
const when = (r) => (live(r) ? `Sample research, ${S.play ? 'in progress' : 'paused'}` : `Sample research, ${esc(r.time)}`);
const part = (r) =>
  r.key === 'partial' && !live(r) ? '<p class="part">One page didn’t load. The draft uses the sources that did.</p>' : '';

/* New research form */
const fld = (id, label, opt, ph = '') =>
  `<div class="f f-${id}"><label for="f-${id}">${label}${opt ? ' <i>optional</i>' : ''}</label><input id="f-${id}" data-form="${id}" data-fk="f-${id}" value="${esc(S.form[id])}" placeholder="${ph}" autocomplete="off" ${S.err[id] ? `aria-invalid="true" aria-describedby="e-${id}"` : ''}>${S.err[id] ? `<p class="err" id="e-${id}">${S.err[id]}</p>` : ''}</div>`;
const offerF = (label = 'What you sell') =>
  `<div class="f f-offer"><label for="f-offer">${label}</label><textarea id="f-offer" data-form="offer" data-fk="f-offer" rows="2" placeholder="Say what your product does and who it helps" aria-describedby="h-offer" ${S.err.offer ? 'aria-invalid="true"' : ''}>${esc(S.form.offer)}</textarea>${S.err.offer ? `<p class="err">${S.err.offer}</p>` : ''}<p class="hint" id="h-offer">Preface uses a finding only if it connects to this.</p></div>`;
const goHint = () =>
  match(S.form)
    ? `Plays the recorded sample for ${esc(S.form.name.trim())}. No email is sent.`
    : 'Reads public pages. If a finding fits, it also writes a draft. No email is sent.';
const go = () =>
  `<div class="go"><button type="submit" class="b pri big" data-fk="go">Research prospect</button><p class="hint">${goHint()}</p></div>`;
const unk = () =>
  S.unk
    ? `<div class="warn" data-k="unk" role="alert"><p>Live research isn’t connected yet, so only the examples above can run. Your details are still here.</p></div>`
    : '';
const exs = () =>
  `<div class="exs"><span class="lab">Load an example</span>${EX.map(([id, n, t]) => b('load', `${n}<small>${t}</small>`, 'ex' + (storyOf(S.form) === id ? ' on' : ''), id, `aria-pressed="${storyOf(S.form) === id}"`)).join('')}</div>`;
/* Stage details, one per stage */
function detail(r, g) {
  const list = evs(r)
      .map((e, i) => ({ e, i }))
      .filter((x) => x.e.g === g),
    st = stageState(r, g);
  if (g === 8)
    return r.d
      ? `<p class="dh">Read the draft, check its source, then copy it. Nothing is sent from Preface.</p>`
      : `<p class="dh">No draft to review. ${esc(gist(r))}.</p>`;
  if (st === 'off') return `<p class="dh">Not reached. Research stopped at “${STAGES[stageNow(r)]}”.</p>`;
  if (!list.some((x) => x.i <= r.step)) return `<p class="dh">Not started yet.</p>`;
  return (
    list
      .filter((x) => x.i <= r.step)
      .map(({ e, i }) => {
        const on = i === r.step;
        const body = on
          ? `<p class="di">${esc(e.now)}</p>`
          : e.hits
            ? `<p class="do${e.bad ? ' bad' : ''}">${esc(e.out)}</p><ul class="hits">${e.hits.map((s) => `<li>${esc(SOURCES[s].title)}${e.dup.includes(s) ? ' <em>Repeat, grouped</em>' : ''}</li>`).join('')}</ul>`
            : e.list
              ? `<p class="do">${esc(e.out)}</p><ul class="hits">${e.list.map((q) => `<li>“${esc(q)}”</li>`).join('')}</ul>`
              : `<p class="do${e.bad ? ' bad' : ''}">${esc(e.out)}</p>`;
        return `<div class="de" data-k="de${i}"><p class="dw">${e.q ? '“' + esc(e.q) + '”' : esc(e.s ? SOURCES[e.s].title : e.what)}</p><p class="dy">${esc(e.why)}</p>${body}${e.s && !on ? open(e.s) : ''}</div>`;
      })
      .join('') +
    (g === 5 && oOn(r)
      ? `<ul class="cmpl">${known(r)
          .map((f) => `<li><p class="cn"><b>${esc(f.name)}</b> ${dec(r, f)}</p>${yn(r, f)}</li>`)
          .join('')}</ul>`
      : '')
  );
}
/* Everything known about one source */
function srcDetail(r, s) {
  const S_ = SOURCES[s],
    st = sst(r, s),
    via = evs(r).filter((e, i) => i < r.step && e.hits?.includes(s)),
    fs = known(r).filter((f) => f.s === s);
  return `<div class="sd" data-k="sd-${s}"><h3>${esc(S_.title)}</h3><p class="dy">${esc(S_.pub)}. ${esc(S_.long)}.</p>${via.length ? `<p class="dy">Found by ${via.map((e) => '“' + esc(e.q) + '”').join(' and ')}${via.length > 1 ? '. Counted once.' : '.'}</p>` : ''}${st === 'bad' ? '<p class="do bad">Page didn’t load.</p>' : st === 'reading' ? '<p class="di">Reading now</p>' : ''}
  ${fs.map((f) => `<div class="sf" data-k="sf-${f.id}"><p class="cn"><b>${esc(f.name)}</b> ${dec(r, f)}</p><p class="said">${esc(f.said)}</p><blockquote>${quote(f)}</blockquote>${oOn(r) && f.st === 'fits' ? reason(r, f) : yn(r, f) + (oOn(r) ? `<p class="why"><b>Our reasoning</b> ${esc(f.why)}</p>` : '')}${r.d && f.st === 'fits' && f.id !== r.used ? prop(r, f) : ''}</div>`).join('')}<div class="row">${open(s)}${b('src', 'Close source', 'txt', s)}</div></div>`;
}
const nowBlock = (r) => {
  const ev = evs(r),
    e = ev[r.step],
    last = ev[r.step - 1],
    bad = ev.slice(0, r.step).find((x) => x.bad),
    nx = ev.slice(r.step).find((x) => x.g > e.g);
  return {
    now: e.now,
    last: last ? (last.s ? SOURCES[last.s].short + '. ' : '') + last.out + (/\.$/.test(last.out) ? '' : '.') : 'Nothing finished yet.',
    next: nx ? STAGES[nx.g] : OUT[r.key] === 'review' ? STAGES[8] : 'Your decision',
    bad: bad ? 'One page didn’t load. Research is continuing without it.' : '',
  };
};
const nnl = (r) => {
  const n = nowBlock(r);
  return `<dl class="nnl" aria-live="off"><div class="n1"><dt>Now</dt><dd data-k="n${r.step}">${esc(n.now)}</dd></div><div><dt>Last result</dt><dd>${esc(n.last)}</dd></div><div><dt>Next</dt><dd>${n.next}</dd></div></dl>${n.bad ? `<p class="part">${n.bad}</p>` : ''}`;
};

/* Stops: what happened, and what the rep can do */
function stop(r) {
  const o = outc(r);
  if (o === 'confirm')
    return {
      h: 'Razorpay lists Khilan as Chief Product Officer. Use this title?',
      p: 'Drafting is paused until the title is settled.',
      x: `<dl class="ttl"><div><dt>You entered</dt><dd>${esc(r.p.title)}</dd><dd class="tb">Matches the 2025 announcement’s previous title. ${open('cpo')}</dd></div><div><dt>Razorpay lists</dt><dd>${CPO}</dd><dd class="tb">From the leadership page. ${open('lead')}</dd></div></dl>`,
      a: b('usecur', 'Use current title', 'pri') + b('editp', 'Edit prospect', 'sec', 'x'),
    };
  if (o === 'hold')
    return {
      h: 'Outreach on hold',
      p: 'The sources cover payment tools. We found no link to loading-dock scheduling.',
      x: '<p class="hint">No draft was written. Change the offer if something else you sell fits Khilan’s work.</p>',
      a: b('editoffer', 'Edit offer', 'pri', 'x') + b('new', 'Research someone else', 'sec', 'x'),
    };
  if (o === 'failed')
    return {
      h: 'Search timed out. Your details are still here.',
      p: 'No pages were read, so we can’t say whether a finding would fit.',
      x: '',
      a: b('retry', 'Retry search', 'pri') + b('editp', 'Edit prospect', 'sec', 'x'),
    };
  if (o === 'who')
    return {
      h: 'Which S. Kumar do you mean?',
      p: 'Razorpay’s leadership page lists Shashank Kumar, but an initial isn’t enough to confirm him.',
      x: `<form class="who" data-fid="who" novalidate><div class="f"><label for="w-title">Job title</label><input id="w-title" data-who="title" data-fk="w-title" value="${esc(S.who.title)}" autocomplete="off"></div><div class="f"><label for="w-domain">Company domain</label><input id="w-domain" data-who="domain" data-fk="w-domain" value="${esc(S.who.domain)}" autocomplete="off"></div>${S.whoErr ? `<p class="err" role="alert">${S.whoErr}</p>` : ''}<div class="row"><button class="b pri" data-fk="whogo">Check again</button>${b('editp', 'Edit prospect', 'sec', 'x')}</div></form>`,
      a: '',
    };
}
const stopBox = (r) => {
  const s = stop(r);
  return `<section class="stop" data-k="stop-${r.key}"><h2 tabindex="-1">${s.h}</h2><p>${s.p}</p>${s.x}${s.a ? `<div class="row">${s.a}</div>` : ''}</section>`;
};
const back = () => (run() ? `<p class="bk">${b('torun', `Back to ${esc(run().p.name)}’s research`, 'txt')}</p>` : '');
const histNote = () =>
  `<p class="hint">${S.extra.length || S.empty ? 'Runs you start here are sample research.' : 'Sample runs.'} Kept in this browser for up to 24 hours.</p>`;
const histEmpty = () =>
  `<div class="he"><h1 tabindex="-1">History</h1><p>Your research will appear here after your first run.</p>${b('new', 'New research', 'pri', 'e')}</div>`;

/* ---------- Render ---------- */
let last = '';
function render() {
  sync();
  const app = $('#app'),
    r = run(),
    kind = S.view === 'run' ? (live(r) ? 'running' : OUT[r.key] === 'review' ? 'review' : 'stop') : S.view;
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
let st = 0;
const save = () => {
  clearTimeout(st);
  st = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...S, play: 0, copy: '', savedAt: Date.now() }));
    } catch {}
  }, 150);
};

/* ---------- Sample playback ---------- */
let timer = 0;
function beat(r) {
  const e = evs(r)[r.step];
  return calm.matches ? 900 : { 0: 1100, 1: 1300, 2: 1200, 3: 1250, 4: 1700, 5: 2300, 6: 1700, 7: 1600 }[e.g];
}
function playOn() {
  clearTimeout(timer);
  const r = run();
  if (!S.play || S.view !== 'run' || !r || !live(r)) {
    if (!r || !live(r)) S.play = 0;
    return;
  }
  timer = setTimeout(() => {
    const r = run();
    if (!S.play || !r || !live(r)) return;
    stepOne(r);
    render();
    playOn();
  }, beat(r));
}
function stepOne(r) {
  r.step++;
  if (live(r)) say(evs(r)[r.step].now);
  else settle(r);
}
function settle(r) {
  finish(r);
  S.play = 0;
  S.stage = null;
  S.src = null;
  S.tab = OUT[r.key] === 'review' ? 'draft' : 'research';
  S.open = r.d ? r.used : null;
  say(status(r) + '. ' + gist(r));
}

/* ---------- Editing: links follow their sentence and drop when its wording changes ---------- */
function edit(r, n) {
  const d = r.d,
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
        if (!n.slice(c.s, c.e).trim()) c.gone = 1;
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
  if (r.rev) {
    r.rev = false;
    say('Review cleared because the draft changed.');
  } else if (was && !linked(r)) say('Edited. Check wording. This sentence no longer links to a source.');
  if (S.open === r.used && !linked(r)) S.open = null;
  S.copy = '';
}
/* Which recorded sample a form matches, if any. Anything else stays the user's own input and is never swapped for a sample. */
function match(f) {
  const n = f.name.trim().toLowerCase(),
    t = f.title.trim().toLowerCase(),
    d = f.domain
      .trim()
      .toLowerCase()
      .replace(/^(https?:\/\/)?(www\.)?/, '')
      .replace(/\/$/, ''),
    o = f.offer.trim();
  if (!/^razorpay( software)?$/.test(f.company.trim().toLowerCase()) || (d && d !== 'razorpay.com')) return null;
  if (n === 'khilan haria') {
    if (t === OLD.toLowerCase() && o === OFFER) return 'conflict';
    if (t && t !== 'chief product officer' && t !== 'cpo') return null;
    return o === OFFER ? 'khilan' : o === DOCK ? 'hold' : null;
  }
  if (n === 'shashank kumar' && o === OFFER && (!t || /founder|managing|^md\b/.test(t))) return 'shashank';
  return n === 's. kumar' && o === OFFER ? 'ambiguous' : null;
}
const storyOf = (f) => {
  const k = match(f);
  return EX.some((e) => e[0] === k) ? k : null;
};
const clear = () => Object.assign(S, { open: null, src: null, stage: null, editing: 0, note: '', copy: '', whoErr: '' });
function begin(key, p, step = 0) {
  const r = mkRun(key, p, step);
  S.extra.unshift(r);
  S.cur = r.id;
  S.view = 'run';
  S.tab = 'research';
  clear();
  S.empty = 0;
  S.play = 1;
  return r;
}
function show(r) {
  S.cur = r.id;
  S.view = 'run';
  clear();
  S.tab = OUT[r.key] === 'review' && !live(r) ? 'draft' : 'research';
  S.open = r.d && linked(r) ? r.used : null;
}
function goTo(k) {
  S.block = 0;
  S.play = 0;
  S.empty = 0;
  clear();
  const h = (key) => S.hist.find((r) => r.key === key && !live(r)) || S.extra.find((r) => r.key === key && !live(r));
  if (k === 'new') {
    S.view = 'new';
    S.form = blank();
    S.err = {};
    S.unk = 0;
    return;
  }
  if (k === 'history') {
    S.view = 'history';
    return;
  }
  if (k === 'empty') {
    S.view = 'history';
    S.empty = 1;
    S.extra = [];
    S.cur = null;
    return;
  }
  if (k === 'running') {
    begin('khilan', P('khilan'));
    return;
  }
  if (k === 'ambiguous' || k === 'partial') {
    let r = h(k);
    if (!r) {
      r = mkRun(
        k,
        k === 'partial' ? P('khilan') : { name: 'S. Kumar', company: 'Razorpay', title: '', domain: '', offer: OFFER },
        null,
        k === 'partial' ? '31 Dec 2026, 16:12' : '31 Dec 2026, 15:50',
      );
      S.hist.push(r);
    }
    show(r);
    return;
  }
  let r = h(k === 'copyfail' ? 'khilan' : k);
  if (!r) {
    r = mkRun(k, k === 'hold' ? { ...P('khilan'), offer: DOCK } : P(k === 'conflict' ? 'conflict' : 'khilan'), null, '31 Dec 2026, 16:31');
    S.hist.push(r);
  }
  show(r);
  if (k === 'copyfail') {
    S.block = 1;
    S.copy = 'fail';
    S.open = null;
  }
}

/* ---------- Actions ---------- */
let focusOn = null,
  flashOn = 0;
const ACT = {
  theme: () => {
    S.dark = !S.dark;
    say((S.dark ? 'Dark' : 'Light') + ' theme on.');
  },
  pause: () => {
    S.play = !S.play;
    say(S.play ? 'Playing.' : 'Paused.');
  },
  skip: () => {
    const r = run();
    if (!r || !live(r)) return;
    r.step = evs(r).length;
    settle(r);
  },
  new: () => {
    S.view = 'new';
    S.form = blank();
    S.err = {};
    S.unk = 0;
    S.play = 0;
    S.src = null;
  },
  history: () => {
    S.view = 'history';
    S.play = 0;
  },
  torun: () => {
    if (run()) S.view = 'run';
  },
  load: (v) => {
    S.form = P(v);
    S.err = {};
    S.unk = 0;
    say('Example loaded. Research has not started.');
  },
  heroplay: () => {
    S.src = null;
    animate(S.story ? 'flow' : 'intro');
  },
  editp: () => {
    S.form = { ...run().p };
    S.src = null;
    S.err = {};
    S.unk = 0;
    S.view = 'new';
    S.play = 0;
    focusOn = 'f-name';
  },
  editoffer: () => {
    ACT.editp();
    focusOn = 'f-offer';
  },
  usecur: () => {
    const r = run(),
      i = evs(r).length;
    begin('khilan', { ...r.p, title: CPO }, i);
    say('Title updated. Research continues.');
  },
  retry: () => {
    begin('khilan', run().p);
    say('Search restarted.');
  },
  again: () => {
    const r = run();
    begin(r.key, r.p);
    say('New research started. The earlier result stays in History.');
  },
  tab: (v) => {
    S.tab = v;
    S.src = null;
  },
  stage: (v) => {
    const g = +v;
    S.stage = S.stage === g ? null : g;
    S.src = null;
    if (S.play && S.stage !== null) {
      S.play = 0;
      say('Paused so you can read this step.');
    }
  },
  follow: () => {
    S.stage = null;
    S.src = null;
    if (run() && live(run())) S.play = 1;
  },
  src: (v) => {
    S.src = S.src === v ? null : v;
    S.stage = null;
    if (S.play && S.src) S.play = 0;
  },
  open: (v) => {
    S.open = S.open === v ? null : v;
  },
  ref: () => {
    const r = run();
    S.open = S.open === r.used ? null : r.used;
    S.src = null;
    if (S.open) {
      say('Passage open.');
    }
  },
  back: () => {
    flashOn = 1;
  },
  redraft: (v) => {
    const r = run();
    r.prev = { used: r.used, d: r.d, rev: r.rev };
    r.used = v;
    r.d = mkDraft(dkey(r, v));
    r.rev = false;
    Object.assign(S, {
      open: v,
      src: null,
      copy: '',
      editing: 0,
      tab: 'draft',
      note: 'Redrafted from the ' + low(fnd(r, v).name) + ' finding.',
    });
    focusOn = 'undo:';
    say(S.note);
  },
  undo: () => {
    const r = run();
    Object.assign(r, r.prev);
    r.prev = null;
    S.note = '';
    S.open = linked(r) ? r.used : null;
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
  rev: () => {
    run().rev = true;
    focusOn = 'unrev:';
    say('Marked as reviewed.');
  },
  unrev: () => {
    run().rev = false;
    focusOn = 'rev:';
    say('Review removed.');
  },
  restore: () => {
    const r = run(),
      c = fact(r);
    edit(r, r.d.body.slice(0, c.s) + c.x + r.d.body.slice(c.e));
    r.rev = false;
    S.open = r.used;
    say('Original sentence restored with its source.');
  },
  copy: async () => {
    const r = run();
    try {
      if (S.block) throw 0;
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
    S.block = 0;
    show([...S.extra, ...S.hist].find((r) => r.id === v));
  },
};
async function act(el) {
  await ACT[el.dataset.act]?.(el.dataset.v, el);
  if (el.dataset.act === 'seltext') return;
  render();
  if (['pause', 'replay', 'follow', 'usecur', 'retry', 'again', 'stage', 'src'].includes(el.dataset.act)) playOn();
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
    if (S.err[t.dataset.form]) delete S.err[t.dataset.form];
    S.unk = 0;
  } else if (t.dataset.who) {
    S.who[t.dataset.who] = t.value;
    S.whoErr = '';
  } else if (t.id === 'body') {
    const w = linked(r);
    edit(r, t.value);
    touched(r, w);
  } else if (t.id === 'subject') {
    r.d.subject = t.value;
    touched(r, 0);
  } else return;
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
  if (e.target.dataset.fid === 'who') {
    const w = S.who;
    if (!w.title.trim() && !w.domain.trim()) S.whoErr = 'Enter a job title or company domain.';
    else if (/founder|managing|^md\b/i.test(w.title.trim())) {
      begin('shashank', { ...P('shashank'), title: w.title.trim() }, 1);
      say('Shashank Kumar confirmed. Research continues.');
      render();
      playOn();
      return;
    } else S.whoErr = 'We still can’t confirm who this is. The sample covers “MD and Co-founder”.';
    return render();
  }
  const f = S.form;
  S.err = {};
  S.unk = 0;
  if (!f.name.trim()) S.err.name = 'Enter the prospect’s name.';
  if (!f.company.trim()) S.err.company = 'Enter the company name.';
  if (!f.offer.trim()) S.err.offer = 'Enter what you sell.';
  const bad = Object.keys(S.err)[0];
  if (bad) {
    render();
    $('#f-' + bad).focus();
    return;
  }
  const k = match(f);
  if (!k) {
    S.unk = 1;
    render();
    say('Live research isn’t connected yet. Your details are still here.');
    return;
  }
  begin(k, { ...f, title: f.title || (k === 'shashank' ? MD : k === 'ambiguous' ? '' : CPO) });
  say('Sample research started. ' + EVENTS[k][0].now);
  render();
  playOn();
});
document.addEventListener('keydown', (e) => {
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
