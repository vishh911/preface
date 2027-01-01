/* ---------- The assistant: one panel on every screen. It knows the screen, the result that is open, and how Preface works. Suggested and common questions are answered here with no model call. Only an unusual typed question goes to the server, which uses the smaller model. ---------- */
const about = () => { const r = S.view === 'run' && run(); return r && !live(r) ? r : null; };
const talk = (r) => (S.talk[r?.id || 'site'] ||= { q: '', log: [], busy: 0 });
const from = (r, s) => (s && r.sources[s] ? `<p class="dy">${esc(r.sources[s].pub)}. ${esc(r.sources[s].long)}. ${open(r, s)}</p>` : '');
const P_ = (t) => `<p>${esc(sentence(t))}</p>`;
const QUOTE_ = (r, s, q) => (q ? `<blockquote>${esc(q)}</blockquote>${from(r, s)}` : '');
const firstWords = (t, n = 2) => t.slice(0, n);
/* A shorter email keeps the greeting, the sourced sentence and the offer, and drops the example. Nothing is reworded, so the source still holds. */
function shorter(r) {
  const c = r.draft.cl.find((x) => x.t === 'idea');
  if (!c?.ok || c.gone || !linked(r)) return null;
  const a = r.draft.body.slice(0, c.s).trimEnd(), z = r.draft.body.slice(c.e).trimStart();
  return z ? a + '\n\n' + z : null;
}
const count_ = (t) => t.trim().split(/\s+/).length;
const LOCAL = {
  tier: ['Why this company tier?', /\b(tier|score|qualif\w*|(company|account)('s)? (fit|rating)|good (fit|company|account))\b/i, (r) => {
    if (!r.account) return P_('The company wasn’t checked in this run');
    const l = r.account.list, key = firstWords([...l.filter((c) => c.state === 'contradicted'), ...l.filter((c) => c.state === 'supported')]);
    return P_(`${TIERS[r.account.tier]}${r.account.prov && r.account.tier ? ', provisional' : ''}. ${r.account.why}`) + key.map((c) => `<p><b>${c.k === 'exclude' && c.state === 'contradicted' ? 'Exclusion applies' : STATE[c.state]}.</b> ${esc(c.t)}</p>${QUOTE_(r, c.s, c.quote)}`).join('') + (r.account.prov ? P_('You gave no targeting, so these criteria are assumptions from your offer') : '');
  }],
  hold: ['Why is there no draft?', /\b(hold|held|no draft|not draft\w*|stopped|paused)\b/i, (r) => P_(stopText(r)), (r) => !r.draft],
  person: ['Why this person?', /\b(person|prospect|role|persona|relevant|title|responsib\w*)\b/i, (r) => (r.persona ? (r.persona.known ? `<p><b>Confirmed.</b> ${esc(sentence(r.persona.known))}</p>` : '') + (r.persona.guess ? `<p><b>Inferred.</b> ${esc(sentence(r.persona.guess))}</p>` : '') + (r.used ? `<p><b>Link to the finding.</b> ${esc(sentence(fnd(r, r.used).p[1]))}</p>${from(r, fnd(r, r.used).s)}` : '') : P_('This run didn’t confirm the person'))],
  finding: ['Why this finding?', /\b(chosen|choose|chose|selected|picked|this finding|this one|why now|timing|recent)\b/i, (r) => { const f = fnd(r, r.used), s = srcOf(r, f); return P_(f.best) + P_(s.day ? `It was published on ${s.long}` : 'The page gives no publication date, so check it is still current') + QUOTE_(r, f.s, f.quote); }, (r) => !!r.draft],
  opening: ['What supports the opening?', /\b(opening|first (line|sentence)|evidence|support(s|ed)?|proof|source|passage)\b/i, (r) => { const f = fnd(r, r.used); return (linked(r) ? P_('This passage supports the opening') : P_('The opening has been edited and no longer links to a source. It was based on this passage')) + QUOTE_(r, f.s, f.quote); }, (r) => !!r.draft],
  rejected: ['What was rejected, and why?', /\b(reject\w*|set aside|discard\w*|other findings?|alternatives?|not used|instead)\b/i, (r) => { const l = known(r).filter((f) => f.st === 'aside'), a = alts(r); return (l.length ? l.map((f) => `<p><b>${esc(f.name)}.</b> ${esc(sentence(f.why))}</p>${from(r, f.s)}`).join('') : P_('No finding was set aside')) + (a.length ? P_(`${a.length === 1 ? 'One other finding' : `${a.length} other findings`} also fit, and can be used instead`) : ''); }],
  unknown: ['What is still unknown?', /\b(unknown|missing|uncertain|don[’']t know|not (known|confirmed)|gaps?|unsure)\b/i, (r) => { const l = (r.account?.list || []).filter((c) => c.state === 'uncertain').map((c) => c.t), f = r.used && fnd(r, r.used); return (l.length ? `<p>No page we read settles these:</p><ul>${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : P_('Every company criterion was settled by a page')) + (f && !srcOf(r, f).day ? P_('The date of the finding is also unknown') : '') + P_('The research doesn’t show whether they plan to buy, or who controls the budget'); }],
  stronger: ['What would strengthen this?', /\b(strength\w*|stronger|improve|better|increase|more confident)\b/i, (r) => { const l = (r.account?.list || []).filter((c) => c.state === 'uncertain').map((c) => c.t), t = []; if (r.account?.prov) t.push('Add your own must-haves and exclusions. This run used assumptions.'); if (l.length) t.push(`Confirm this yourself or on another page: ${l[0]}.`); if (r.persona?.fit !== 'target') t.push('Check that this subject is part of their job.'); if (r.used && !srcOf(r, fnd(r, r.used)).day) t.push('Check that the finding is still current.'); return t.length ? `<ul>${t.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : P_('Nothing stands out. A quick read of the original source is still worthwhile'); }],
  connect: ['How does it connect to my offer?', /\b(connect\w*|my (offer\w*|product|service)|what (i|we) sell|our (offer\w*|product|service))\b/i, (r) => { const f = fnd(r, r.used); return P_(f.c) + P_('This is our inference. The source doesn’t say it'); }, (r) => !!r.draft],
  shorter: ['Make the email shorter', /\b(short\w*|trim|concise|cut|too long)\b/i, null, (r) => !!r.draft],
};
const stopText = (r) => ({ hold: r.stop?.kind === 'excluded' ? r.account.why : r.stop?.gap, confirm: r.stop?.moved ? `A page says they now work at ${r.stop.moved}` : `A page lists a different title, ${r.stop?.current}. Choose which one is right to continue`, who: r.stop?.note, failed: 'Research didn’t finish because of a technical problem. That says nothing about the prospect', stopped: 'You stopped this research' })[r.status] || '';
const chips = (r) => Object.entries(LOCAL).filter(([, v]) => !v[3] || v[3](r));
function reply(r, k) {
  if (k !== 'shorter') return { q: LOCAL[k][0], h: LOCAL[k][2](r) };
  const t = shorter(r);
  if (!t) return { q: LOCAL[k][0], h: P_(r.draft.cl.some((c) => c.t === 'idea' && c.gone) ? 'The example is already gone, so there is nothing safe left to cut. Edit the email directly' : 'You’ve edited the parts this would cut. Edit the email directly') };
  return { q: LOCAL[k][0], short: t };
}
/* The questions overlap in everyday words, so the more specific ones are tried first */
const ORDER = ['shorter', 'rejected', 'unknown', 'stronger', 'hold', 'tier', 'opening', 'connect', 'finding', 'person'];
/* A question naming something outside these topics must not get a canned answer */
const intent = (r, q) => (q.trim().split(/\s+/).length > 12 ? null : ORDER.find((k) => (!LOCAL[k][3] || LOCAL[k][3](r)) && LOCAL[k][1].test(q) && /^(why|what|how|which|can|could|make|show|explain|is|was|were|are|shorten|trim|tell)\b/i.test(q.trim()) && !/\b(who else|competitor\w*|revenue|phone|email address|customers?|employees?|price|pricing|when did|how many|how much)\b/i.test(q)));
function said(r, x, i) {
  if (x.short) {
    const now = r.draft?.body, used = now === x.short, was = x.was;
    return `<div class="tp">${esc(x.short).replace(/\n\n/g, '<br><br>')}</div><p class="dy">${count_(x.short)} words. Drops the example and keeps the sourced opening.</p>${used ? `<div class="row"><span class="ok">In use</span>${was ? b('tback', 'Bring back the longer version', 'txt', i) : ''}</div>` : was ? '<p class="dy">The email has changed since.</p>' : `<div class="row">${b('tuse', 'Use this version', 'sec', i)}</div><p class="dy">${r.reviewed ? 'This clears your review. ' : ''}You can bring the longer version back.</p>`}`;
  }
  return x.h;
}
const faqHtml = (f) => `<p>${esc(f[2])}</p><p class="dy"><a class="lnk" href="/how-it-works#faq-${f[0]}" target="_blank" rel="noopener">From How Preface works</a></p>`;
const faqFor = () => { const v = S.view === 'run' ? 'history' : S.view, l = FAQ.filter((f) => f[4].split(' ').includes(v)); return about() ? l.slice(0, 3) : [...l, ...FAQ.filter((f) => !l.includes(f))].slice(0, 7); };
const PLACE = { new: 'New research', history: 'All research', how: 'How it works', next: 'What’s next', import: 'Import a list', run: 'Research in progress' };
function helper() {
  if (!S.panel) return '';
  const r = about(), t = talk(r);
  return `<aside class="as" data-k="as" aria-labelledby="as-h"><div class="ash"><span class="asi" aria-hidden="true"></span><div><h2 id="as-h" data-fk="as-h" tabindex="-1">Assistant</h2><p>${r ? `Looking at ${esc(r.p.name)}, ${esc(r.p.company)}` : `On ${PLACE[S.view]}`}</p></div>${b('talk', 'Close', 'txt', 'x')}</div><div class="asb">${
    t.log.length ? `<div class="tkl">${t.log.map((x, i) => `<article data-k="tk${x.n}"><h4>${esc(x.q)}</h4>${said(r, x, i)}</article>`).join('')}</div>` : ''
  }${r ? `<h3>About this research</h3><div class="tkc" role="group" aria-label="Questions about this research">${chips(r).map(([k, v]) => b('tq', v[0], 'chip', k)).join('')}</div>` : ''}<h3>About Preface</h3><div class="tkc fq" role="group" aria-label="Questions about Preface">${faqFor().map((f) => b('fq', f[1], 'chip', f[0])).join('')}</div></div><form class="tkf" data-fid="talk" novalidate><label for="t-q">Ask a question</label><div><input id="t-q" data-talk data-fk="t-q" value="${esc(t.q)}" maxlength="300" autocomplete="off"${t.err ? ' aria-invalid="true" aria-describedby="t-e"' : ''}><button class="b pri" data-fk="t-go"${t.busy ? ' disabled' : ''}>${t.busy ? 'Checking' : 'Ask'}</button></div>${t.err ? `<p class="err" id="t-e" role="alert">${esc(t.err)}</p>` : ''}<p class="hint">${r ? 'Answers use this research and how Preface works.' : 'Answers use how Preface works and your saved research.'} Asking never starts a search.</p></form></aside>`;
}
/* Under the email: what to look at before using it. Worked out from the run, so it changes with edits. */
function ready_(r) {
  const f = fnd(r, r.used), s = srcOf(r, f), un = (r.account?.list || []).filter((c) => c.state === 'uncertain').length, days = s.day ? (Date.now() - new Date(s.day)) / 864e5 : null, body = r.draft.body;
  const l = [
    linked(r) ? [1, 'The opening links to its source', `From ${s.pub}.`] : [0, 'The opening no longer links to a source', 'You changed its wording. Check it yourself, or restore it.'],
    days === null ? [0, 'The finding has no date', 'Open the source to check it is still current.'] : days > 365 ? [0, 'The finding is over a year old', `Published ${s.long}.`] : [1, 'The finding is dated', `Published ${s.long}.`],
    r.persona?.fit === 'unclear' ? [0, 'Their role isn’t confirmed', 'Check that this is part of their job.'] : [1, 'A page confirms the person', r.persona?.known || ''],
    un ? [0, `${un} company ${un === 1 ? 'criterion is' : 'criteria are'} still unknown`, 'Missing information never counts against them.'] : [1, 'Every company criterion was settled', r.account?.prov ? 'These were assumptions from your offer.' : ''],
  ];
  return `<section class="bf" data-k="bf"><h3>Before you use it</h3><ul>${l.map(([ok, t, d]) => `<li class="${ok ? 'y' : 'n'}"><b><span class="sr">${ok ? 'Done. ' : 'To check. '}</span>${esc(t)}</b>${d ? `<span>${esc(sentence(d))}</span>` : ''}</li>`).join('')}</ul><div class="row">${b('talk', 'Ask about this research', 'sec', 'r')}${b('tshort', 'Make the email shorter', 'sec')}<a class="lnk" data-fk="li" href="https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${r.p.name} ${r.p.company}`)}" target="_blank" rel="noopener noreferrer">Find on LinkedIn<span class="sr"> for ${esc(r.p.name)}, in a new tab</span></a><span class="hint">${count_(body)} words</span></div></section>`;
}
/* Newest first, six at most. Asking the same thing again moves it up instead of repeating it. */
let told = 0;
function tell(r, x) {
  const t = talk(r);
  t.log = [{ ...x, n: ++told }, ...t.log.filter((y) => y.q !== x.q || y.was)].slice(0, 6);
  say((x.q + '. ' + (x.short ? 'A shorter version is ready to preview.' : x.h.replace(/<[^>]+>/g, ' '))).replace(/\s+/g, ' ').slice(0, 400));
}
Object.assign(ACT, {
  talk: () => {
    S.panel = S.panel ? 0 : 1;
    S.menu = 0;
    focusOn = S.panel ? 'as-h' : 'askb';
  },
  tshort: () => { S.panel = 1; ACT.tq('shorter'); focusOn = 'as-h'; },
  fq: (k) => { const r = about(), f = FAQ.find((x) => x[0] === k); talk(r).err = ''; tell(r, { q: f[1], h: faqHtml(f) }); },
  tq: (k) => { const r = run(); talk(r).err = ''; tell(r, reply(r, k)); },
  tuse: (i) => {
    const r = run(), x = talk(r).log[+i];
    // Worked out again, in case the email was edited after the preview
    const t = shorter(r);
    if (!t) { tell(r, reply(r, 'shorter')); return; }
    Object.assign(x, { short: t, was: r.draft.body });
    edit(r, t);
    touched(r, 1);
    say('Shorter version in use. Your review was cleared if you had marked one.');
  },
  tback: (i) => {
    const r = run(), x = talk(r).log[+i];
    if (r.draft.body !== x.short || !x.was) return;
    edit(r, x.was);
    touched(r, 1);
    x.was = null;
    say('Longer version restored.');
  },
});
async function typed() {
  const r = about(), t = talk(r), q = t.q.trim();
  if (t.busy) return;
  t.err = (q.match(/\p{L}/gu) || []).length < 3 ? 'Type a question first.' : '';
  if (t.err) return render();
  const k = r && intent(r, q), f = !k && q.split(/\s+/).length <= 12 && FAQ.find((x) => x[3].test(q) && (!r || !/\b(they|their|them|he|she|his|her|this (company|person|prospect))\b/i.test(q)));
  if (k) { t.q = ''; tell(r, { ...reply(r, k), q }); return render(); }
  if (f) { t.q = ''; tell(r, { q, h: faqHtml(f) }); return render(); }
  t.busy = 1;
  render();
  const x = await api('POST', r ? `/${r.id}/ask` : '/ask', { q });
  t.busy = 0;
  if (x.error) t.err = x.error.message;
  else {
    t.q = '';
    tell(r, { q, h: x.answer.ok ? P_(x.answer.text) + x.answer.refs.map((z) => (r ? QUOTE_(r, z.s, z.quote) : '')).join('') : r ? `<p>The saved research doesn’t answer this. Finding out would need new research, which uses part of today’s free allowance.</p>${b('editp', 'Edit and research again', 'txt', 'q')}` : '<p>I don’t have an answer to that. I can explain how Preface works and what is in your saved research. Open a result to ask about it in detail.</p>' });
  }
  render();
}
document.addEventListener('input', (e) => { if ('talk' in e.target.dataset) { const t = talk(about()); t.q = e.target.value; t.err = ''; render(); } });
document.addEventListener('submit', (e) => { if (e.target.dataset.fid === 'talk') typed(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.panel && e.target.closest?.('.as')) act($('#askb')); });
