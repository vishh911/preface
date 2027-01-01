/* ---------- Seller context: who the seller wants to reach. Sorted here, on this device, by plain rules. The rep sees and corrects the result before anything uses it. ---------- */
const KIND = { must: 'Must have', prefer: 'Preference', exclude: 'Exclude', note: 'About us', skip: 'Ignore' };
const NAMED = [
  ['must', /^(must|must[- ]have|required?|requirement|mandatory|essential)s?$/i],
  ['exclude', /^(exclude[ds]?|exclusion|avoid|disqualif\w+|not a fit)s?$/i],
  ['prefer', /^(prefer(red|ence)?|nice[- ]to[- ]have|ideal|optional)s?$/i],
  ['note', /^(about (us|you)|seller|our company)$/i],
];
const named = (t) => NAMED.find(([, re]) => re.test(t.trim()))?.[0];
function kindOf(t) {
  if (/^(no|not|never|avoid|exclud\w+|except|without)\b|\b(must not|mustn[’']t|do not|don[’']t|cannot|exclude)\b/i.test(t)) return 'exclude';
  if (/^(we|our|i|my)\b/i.test(t)) return 'note';
  if (/\b(must|required?|mandatory|essential|only|at least|minimum|needs? to)\b/i.test(t)) return 'must';
  return 'prefer';
}
/* One rule per line. A pasted spreadsheet row keeps its cells together, and a cell such as "Must have" sets the kind. */
function readLines(text, base) {
  const out = [];
  for (const raw of String(text || '').split(/\n|;/)) {
    let cells = raw.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').split('\t').map((c) => c.trim()).filter(Boolean);
    if (!cells.length) continue;
    if (cells.length > 1 && cells.every((c) => /^(criteria|criterion|rule|type|kind|category|field|value|priority|requirement|notes?|details?)$/i.test(c))) continue;
    let k = cells.length > 1 ? cells.map(named).find(Boolean) : null;
    if (k) cells = cells.filter((c) => !named(c));
    let t = cells.length > 1 ? cells[0] + ': ' + cells.slice(1).join(', ') : cells[0] || '';
    const lead = t.match(/^([^:]{3,20}):\s*(.+)$/);
    if (!k && lead && named(lead[1])) [k, t] = [named(lead[1]), lead[2]];
    t = t.replace(/\s+/g, ' ').trim().slice(0, 160);
    if ((t.match(/[\p{L}\p{N}]/gu) || []).length > 1) out.push({ k: k || (base && kindOf(t) === 'must' ? 'must' : kindOf(t)), t });
  }
  return out;
}
const kinds = (f) => { try { return JSON.parse(f.kinds || '{}'); } catch { return {}; } };
function rulesOf(f) {
  const own = kinds(f), seen = new Set();
  return [...readLines(f.ideal, 1), ...readLines(f.needs)].filter((r) => !seen.has(r.t.toLowerCase()) && seen.add(r.t.toLowerCase())).map((r) => ({ ...r, k: own[r.t] || r.k }));
}
/* The same thing asked for and ruled out. This changes the result, so it is the one question worth asking. */
const gistOf = (t) => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(must|have|has|not|exclude|excluding|excluded|avoid|never|only|required|require|prefer|preferred|the|and|are|with|based|companies|company|any|that|without|should|need|needs)$/.test(w));
function clash(rules) {
  const no = rules.filter((r) => r.k === 'exclude');
  for (const a of rules.filter((r) => r.k === 'must' || r.k === 'prefer')) for (const b_ of no) {
    const [x, y] = [gistOf(a.t), gistOf(b_.t)].sort((m, n) => m.length - n.length);
    if (x.length && x.length === y.length && x.every((w) => y.includes(w))) return [a, b_];
  }
  return null;
}
/* A saved run back into form fields, with the kinds the rep chose */
function formOf(p) {
  const f = { ...blank(), ...Object.fromEntries(Object.keys(blank()).map((k) => [k, typeof p[k] === 'string' ? p[k] : ''])) }, was = new Map((p.rules || []).map((r) => [r.t, r.k])), own = {};
  for (const r of [...readLines(f.ideal, 1), ...readLines(f.needs)]) { const k = was.get(r.t) || 'skip'; if (k !== r.k) own[r.t] = k; }
  f.kinds = Object.keys(own).length ? JSON.stringify(own) : '';
  return f;
}
/* Optional memory, on this device only, and only for the seller's own details. Never a prospect. */
const MINE = ['offer', 'ideal', 'roles', 'needs', 'kinds'], MEM = 'preface-seller';
const memory = () => { try { const m = JSON.parse(localStorage.getItem(MEM)); return m && Object.fromEntries(MINE.map((k) => [k, typeof m[k] === 'string' ? m[k] : ''])); } catch { return null; } };
const remember = (f) => { try { if (f) localStorage.setItem(MEM, JSON.stringify(Object.fromEntries(MINE.map((k) => [k, f[k]])))); else localStorage.removeItem(MEM); } catch {} };
const start0 = () => ({ ...blank(), ...(memory() || {}) });

const refine = () => {
  const f = S.form, l = rulesOf(f), c = clash(l), n = l.filter((r) => !['note', 'skip'].includes(r.k)).length, mem = S.mem;
  const area = (id, label, hint, ph, rows) => `<div class="f f-${id}"><label for="f-${id}">${label} <i>optional</i></label><textarea id="f-${id}" data-form="${id}" data-fk="f-${id}" rows="${rows}" maxlength="${{ needs: 1500, roles: 200 }[id] || 400}" placeholder="${ph}" aria-describedby="h-${id}${S.err[id] ? ` e-${id}` : ''}">${esc(f[id])}</textarea>${hint ? `<p class="hint" id="h-${id}">${hint}</p>` : ''}${S.err[id] ? `<p class="err" id="e-${id}">${esc(S.err[id])}</p>` : ''}</div>`;
  return `<section class="rf" data-k="rf"><button type="button" class="b rft" data-act="refine" data-fk="refine" aria-expanded="${!!S.ref}"><svg class="cv" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5 8 6 4 9.5"/></svg><span>Refine targeting</span><small>${n ? `${n} ${n === 1 ? 'rule' : 'rules'} set` : 'Optional'}</small></button>${
    S.ref
      ? `<div class="rfb">${area('ideal', 'Ideal customers', '', 'Such as online shops in Europe', 2)}${area('roles', 'Target roles', '', 'Such as heads of support', 2)}${area('needs', 'Requirements or exclusions', 'One per line, or paste rows from a spreadsheet.', 'Must sell online\nExclude agencies', 3)}${
          l.length
            ? `<fieldset class="rl"><legend>How Preface will use this</legend><ul>${l.map((r, i) => `<li data-k="rl-${esc(r.t)}" class="${r.k}"><span id="rl${i}">${esc(r.t)}</span><select data-kind="${esc(r.t)}" data-fk="kind:${esc(r.t)}" aria-labelledby="rl${i}">${Object.entries(KIND).map(([k, t]) => `<option value="${k}"${k === r.k ? ' selected' : ''}>${t}</option>`).join('')}</select></li>`).join('')}</ul><p class="hint">A must-have that fails, or an exclusion that applies, stops the draft. Missing information never does.${n > 8 ? ` Only the first 8 rules are checked, must-haves first.` : ''}</p></fieldset>`
            : ''
        }${c ? `<p class="warn" role="status">“${esc(c[0].t)}” and “${esc(c[1].t)}” ask for opposite things. Change one before you start.</p>` : ''}<label class="mem"><input type="checkbox" data-mem data-fk="mem"${mem ? ' checked' : ''}> <span>Remember what I sell and my targeting on this device. Prospects are never saved this way.</span></label></div>`
      : ''
  }</section>`;
};
const memLine = () =>
  memory() ? `<p class="bk mm">Using your saved seller details. ${b('memedit', 'Edit', 'txt')} ${b('memclear', 'Clear saved details', 'txt')}</p>` : '';

/* ---------- The three decisions, each with its own evidence ---------- */
const TIERS = ['Unknown', 'Tier 1 · Strong fit', 'Tier 2 · Potential fit', 'Tier 3 · Weak fit'];
const STATE = { supported: 'Supported', uncertain: 'Uncertain', contradicted: 'Contradicted', not_applicable: 'Not applicable' };
const tierOf = (r) => (r.account ? r.account.tier : -1);
const ago = (day) => {
  const d = Math.floor((Date.now() - Date.parse(day)) / 864e5);
  return d < 1 ? 'today' : d < 14 ? `${d} ${d === 1 ? 'day' : 'days'} ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : d < 700 ? `${Math.round(d / 30.4)} months ago` : 'about two years ago';
};
const sentence = (t) => (!t ? '' : /[.!?…]$/.test(t) ? t : t + '.');
const crits = (r) =>
  `<ul class="cr">${r.account.list.map((c) => `<li class="${c.state}" data-k="cr-${c.id}"><p><b>${c.k === 'exclude' && c.state === 'contradicted' ? 'Exclusion applies' : STATE[c.state]}</b> ${esc(c.t)} <i>${c.k === 'assumed' ? 'Assumed' : KIND[c.k]}</i></p><p class="dy">${esc(sentence(c.note))}</p>${c.s && r.sources[c.s] ? `<blockquote>${esc(c.quote)}</blockquote><p class="dy">${esc(r.sources[c.s].pub)}. ${esc(r.sources[c.s].long)}. ${open(r, c.s)}</p>` : ''}</li>`).join('')}</ul>`;
function why3(r, f) {
  if (!r.account) return '';
  const a = r.account, p = r.persona, s = f && r.sources[f.s], gap = a.list.filter((c) => c.state === 'uncertain' && c.k !== 'assumed').map((c) => c.t);
  const row = (id, q, head, sub, more) => `<div class="wy" data-k="wy-${id}"><h3>${q}</h3><p class="wh"><b>${head}</b> ${sub}</p>${more ? `<button type="button" class="b txt" data-act="exp" data-v="${id}" data-fk="exp:${id}" aria-expanded="${!!S.exp[id]}">${S.exp[id] ? 'Hide details' : 'Show details'}<span class="sr"> for ${q}</span></button>${S.exp[id] ? `<div class="wm">${more}</div>` : ''}` : ''}</div>`;
  const fit = { target: r.p.roles ? 'Matches your target roles.' : f ? 'Their work covers this subject.' : 'Role confirmed.', related: 'Likely to be involved, not confirmed.', other: 'Works in a different area.', unclear: 'Not confirmed yet.' }[p.fit];
  const others = f || r.status === 'hold' ? known(r).filter((x) => x.st === 'aside') : [];
  const SIG = { launch: 'A launch', partnership: 'A partnership', hiring: 'Hiring', expansion: 'An expansion', 'leadership change': 'A leadership change', statement: 'A public statement', 'technical work': 'Technical work', other: 'A public update' };
  return `<section class="w3" aria-label="Why this was chosen">${row('co', 'Why this company?', TIERS[a.tier] + (a.prov && a.tier ? ', provisional' : '') + '.', esc(sentence(a.why)), a.list.length ? (a.prov ? '<p class="hint">You gave no targeting, so these are assumptions from your offer. They never block a draft.</p>' : '') + (gap.length ? `<p class="dy"><b>Still unknown.</b> ${esc(gap.join('. '))}.</p>` : '') + crits(r) : '')}${row('pe', 'Why this person?', fit, esc(sentence(p.known)), [p.known && `<p class="dy"><b>Confirmed.</b> ${esc(sentence(p.known))}</p>`, p.guess && `<p class="dy"><b>Inferred.</b> ${esc(sentence(p.guess))}</p>`, f && `<p class="dy"><b>Link to this finding.</b> ${esc(sentence(f.p[1]))}</p>`, r.p.roles && `<p class="dy"><b>Your target roles.</b> ${esc(r.p.roles)}</p>`].filter(Boolean).join(''))}${
    f
      ? row('no', 'Why now?', s.day ? `${SIG[f.sig] || 'A public update'}, ${ago(s.day)}.` : 'Date unknown.', s.day ? `Published ${esc(s.long)}.` : 'The page gives no publication date, so check it is still current.', `<p class="dy"><b>Published.</b> ${esc(s.long)}</p>${s.got ? `<p class="dy"><b>Read by Preface.</b> ${new Date(s.got).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>` : ''}<p class="dy">A recent event is a reason to write. It doesn’t show that they plan to buy.</p>`)
      : ''
  }${others.length ? row('ot', f ? 'What else was considered?' : 'What was considered?', `${others.length} ${others.length === 1 ? 'finding' : 'findings'} set aside.`, '', `<ul class="cmpl">${others.map((x) => `<li><p class="cn"><b>${esc(x.name)}</b></p><p class="dy">${esc(sentence(x.fact))}</p>${yn(r, x)}<p class="dy">${esc(r.sources[x.s].pub)}. ${esc(r.sources[x.s].long)}. ${open(r, x.s)}</p></li>`).join('')}</ul>`) : ''}</section>`;
}

/* ---------- History: one list, filtered. Needs review is the same list with a filter on. ---------- */
const needs = (r) => (r.status === 'review' && !r.reviewed) || ['confirm', 'who'].includes(r.status);
const OUT = {
  '': ['All outcomes', () => 1], needs: ['Needs review', needs], ready: ['Ready for review', (r) => r.status === 'review' && !r.reviewed], confirm: ['Needs confirmation', (r) => ['confirm', 'who'].includes(r.status)],
  hold: ['On hold', (r) => r.status === 'hold'], part: ['Research incomplete', (r) => ['failed', 'stopped', 'running'].includes(r.status)], done: ['Reviewed', (r) => r.reviewed],
};
const found = () => {
  const q = S.hq.trim().toLowerCase();
  return S.runs.filter((r) => OUT[S.ho][1](r) && (S.ht === '' || tierOf(r) === +S.ht) && (!q || `${r.p.name} ${r.p.company}`.toLowerCase().includes(q)));
};
const tally = (l) => {
  const u = (f) => new Set(l.map(f).filter(Boolean)).size, n = (x, a, z) => `${x} ${x === 1 ? a : z}`, sites = u((r) => r.site);
  return [n(l.length, 'run', 'runs'), n(u((r) => `${r.p.name}|${r.site || r.p.company}`.toLowerCase()), 'prospect', 'prospects'), sites && n(sites, 'confirmed company', 'confirmed companies')].filter(Boolean).join(', ');
};
const nextDo = (r) => ({ review: r.reviewed ? 'Open draft' : 'Review draft', confirm: r.stop?.moved ? 'Check employer' : 'Confirm title', who: 'Confirm identity', hold: 'See why', failed: 'Continue', stopped: 'Continue', running: 'Watch' })[r.status];
const pickr = (id, label, val, opts) => `<label class="hs"><span>${label}</span><select data-hist="${id}" data-fk="h-${id}">${opts.map(([v, t]) => `<option value="${v}"${String(val) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
function histView() {
  const l = found(), all = S.runs, inbox = S.ho === 'needs', none = inbox && !S.hq && S.ht === '' ? 'Nothing needs your review right now.' : 'No research matches these filters.';
  return `<div class="hi"><div class="hih"><h1 tabindex="-1">${inbox ? 'Needs review' : 'All research'}</h1><div class="row">${b('import', 'Import a list', 'sec')}${all.length ? b('export', 'Download as CSV', 'sec') : ''}</div></div>${histNote()}${queueBox()}<div class="hb0" role="search"><label class="hs hq"><span>Find a person or company</span><input type="search" data-hist="hq" data-fk="h-hq" value="${esc(S.hq)}" autocomplete="off" maxlength="100"></label>${pickr('ho', 'Outcome', S.ho, Object.entries(OUT).map(([k, [t]]) => [k, t]))}${pickr('ht', 'Company fit', S.ht, [['', 'All tiers'], ['1', TIERS[1]], ['2', TIERS[2]], ['3', TIERS[3]], ['0', 'Unknown']])}<p class="hint" role="status">${l.length === all.length ? tally(l) : `${l.length} of ${tally(all)}`}</p></div>${
    l.length
      ? `<table><thead><tr><th>Prospect</th><th>Reason</th><th>Company fit</th><th>Status</th><th>Researched</th></tr></thead><tbody>${l
          .map((x) => `<tr data-k="${x.id}"><td>${b('openrun', `${esc(x.p.name)}<small>${esc(x.p.company)}</small>`, 'hb', x.id)}</td><td>${esc(gist(x))}${x.draft ? `<small>${esc(fnd(x, x.used).fact)}</small>` : ''}${x.events.some((e) => e.bad && (e.g === 2 || e.g === 3)) && x.status === 'review' ? '<small>Some sources didn’t load</small>' : ''}</td><td>${x.account ? TIERS[x.account.tier] + (x.account.prov && x.account.tier ? '<small>Provisional</small>' : '') : '<small>Not checked</small>'}</td><td>${status(x)}${b('opennext', nextDo(x) + `<span class="sr"> for ${esc(x.p.name)}</span>`, 'txt', x.id)}</td><td>${esc(live(x) ? 'In progress' : x.time)}${live(x) ? '' : b('rerun', `Research again<span class="sr"> for ${esc(x.p.name)}</span>`, 'txt', x.id)}</td></tr>`)
          .join('')}</tbody></table>`
      : `<div class="he2"><p>${none}</p>${b('hclear', 'Show all research', 'sec')}</div>`
  }</div>`;
}

/* ---------- How it works: the same drawing, step by step, using the recorded examples ---------- */
const HOW = [
  ['Who is this, and where do they work now?', 'The company’s own pages and recent announcements.', 'If a page gives a different title or employer, Preface stops and asks you.'],
  ['Is this company one you want?', 'Your must-haves, preferences and exclusions, each checked against a page.', 'A tier with its reason. Missing information is shown as unknown, never as a poor fit.'],
  ['Is there a real reason to write to this person?', 'Launches, statements and projects, with the exact words and who said them.', 'Only a finding that connects their work to what you sell is kept. Otherwise outreach is on hold.'],
  ['Does the email say only what the source says?', 'Each factual line is checked against its passage.', 'You read, edit and copy it. Preface never sends anything.'],
];
const CASES = [
  ['khilan', 'Draft written', 'One finding links the person and the offer, so it becomes the opening of the email.'],
  ['conflict', 'Title changed', 'You enter an old title. The company’s page lists a new one, so drafting pauses until you choose.'],
  ['shashank', 'Someone else’s news', 'A launch fits your offer but quotes a colleague. It is set aside, and a finding that quotes this person is used.'],
  ['dock', 'No link to the offer', 'The company is real and the person is right, but no page relates to what you sell. Outreach is on hold.'],
];
/* One real pair, so the whole idea can be seen at a glance */
const proof = () => {
  const r = sample('khilan'), f = fnd(r, r.used), src = r.sources[f.s];
  return `<figure class="pf"><figcaption>From a public page to one honest sentence</figcaption><div><span>${esc(src.pub || src.label)} says</span><blockquote>${esc(f.quote)}</blockquote></div><div><span>So the email can open with</span><p>${esc(SAMPLE.khilan.say)}</p></div></figure>`;
};
/* The empty list shows what a decision looks like. Recorded examples, labelled, never mixed with real results. */
const egList = () => `<section class="eg" aria-label="Examples"><h2>Three decisions you might see</h2><p class="hint">Recorded examples, not your research.</p><ul>${[['khilan', 'Khilan Haria', 'Ready for review', 'A launch connects their work to your offer, so there is a draft to check.'], ['conflict', 'Khilan Haria, old title', 'Needs confirmation', 'The company lists a newer title. You choose which is right.'], ['dock', 'Khilan Haria, different offer', 'On hold', 'Nothing connects to loading docks, so no email is written.']].map(([k, n, st, why]) => `<li><b>${n}</b><strong>${st}</strong><p>${why}</p>${b('casego', `See how<span class="sr"> for ${n}</span>`, 'txt', k)}</li>`).join('')}</ul></section>`;
const how = () => {
  const k = S.how, one = S.fs === null ? null : STEPS[S.fs];
  return `<div class="hw"><div class="hwh"><div><h1 tabindex="-1">How it works</h1><p class="ld">Choose an outcome to see the path it takes. Preface stops at the first question it can’t answer with evidence.</p></div><div class="cs" role="group" aria-label="Outcomes">${CASES.map(([id, t]) => b('case', t, 'seg', id, `aria-pressed="${k === id}"`)).join('')}</div></div>${flow(k, { sel: S.fs })}<div class="fx" aria-live="polite">${one ? `<p><b>${one[0]}.</b> ${one[2]}${one[3] ? ` <span>${one[3]}.</span>` : ''}</p>` : `<p><b>${CASES.find((c) => c[0] === k)[1]}.</b> ${CASES.find((c) => c[0] === k)[2]}</p>`}</div><div class="hwt"><h2>Four questions, in order</h2><ol class="qs">${HOW.map(([q, e, o]) => `<li><h3>${q}</h3><p><b>Evidence</b> ${e}</p><p><b>Outcome</b> ${o}</p></li>`).join('')}</ol>${proof()}</div><div class="hwd"><h2>The same outcome, as Preface draws it</h2>${iso(sample(k), { hero: 1, tight: 1, still: 1, crop: k !== 'conflict' })}<p class="hint">Illustration, recorded from public Razorpay pages on 31 December 2026. Your research always reads live pages.</p><div class="row">${b('tryit', 'Load this example', 'sec', k)}<a class="lnk" href="/how-it-works" target="_blank" rel="noopener">Evidence rules, limits and privacy</a></div></div></div>`;
};
