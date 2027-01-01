/* ---------- The exploded drawing.  Sources are sheets. Two pins stand for the person and the offer. Only a sheet with both holes can sit on the draft. ---------- */
const iX = (x, y) => +((x - y) * 0.866).toFixed(1),
  iY = (x, y, z = 0) => +((x + y) * 0.5 - z).toFixed(1),
  pt = (x, y, z) => iX(x, y) + ' ' + iY(x, y, z);
const H = 82,
  PIN = 58,
  TH = 8;
/* soft shade on the ground: nested outlines, so it looks the same in every browser */
const shade = (x0, y0, x1, y1) =>
  [2, 7, 12, 17, 22]
    .map((g) => `<path d="M${pt(x0 - g, y0 - g)}L${pt(x1 + g, y0 - g)}L${pt(x1 + g, y1 + g)}L${pt(x0 - g, y1 + g)}Z"/>`)
    .join('');
const seg = (x1, x2, y, z = 0, cls = '', i = 0) =>
  `<path class="ln ${cls}" style="--i:${i}" pathLength="1" d="M${pt(x1, y, z)}L${pt(x2, y, z)}"/>`;
const face = `<path class="sd1" d="M${pt(-H, H)}L${pt(H, H)}L${pt(H, H, -TH)}L${pt(-H, H, -TH)}Z"/><path class="sd2" d="M${pt(H, H)}L${pt(H, -H)}L${pt(H, -H, -TH)}L${pt(H, H, -TH)}Z"/><path class="tp" d="M${pt(-H, -H)}L${pt(H, -H)}L${pt(H, H)}L${pt(-H, H)}Z"/>`;
const ROWS = [[90, 66, 84, 96, 58], [78, 92, 54, 88, 70], [70, 40, 88, 62, 80], [96, 84, 60, 92, 72]];
function iso(r, opt = {}) {
  const tight = opt.tight,
    list = srcList(r),
    off = tight ? 256 : 300,
    ch = chosen(r),
    cs = ch && fnd(r, ch).s,
    hp = opt.intro ?? 99,
    fp = opt.flow ?? 99,
    /* plain: an unresearched prospect. The drawing explains the idea but never shows a verdict */
    lit = fp >= 3 && !opt.plain,
    gen = opt.gen,
    seat = oOn(r) && hp >= 6,
    pO = pOn(r) && hp >= 5,
    oO = oOn(r) && hp >= 5,
    W = tight ? 406 : 480;
  const loc = (s) => {
    const p = fitsP(r, s),
      o = fitsO(r, s);
    return !seat ? 'mid' : s === cs ? 'seat' : p ? 'left' : o ? 'right' : 'far';
  };
  const cnt = { left: 0, right: 0 };
  const vy = opt.crop ? -222 : -322,
    vh = (tight ? 455 : 490) - (opt.crop ? 100 : 0),
    ph = seat ? 176 : 292;
  const at = (x, y) => `left:${(((x + W) / (2 * W)) * 100).toFixed(2)}%;top:${(((y - vy) / vh) * 100).toFixed(2)}%`;
  const pos = {};
  list.forEach((s, i) => {
    const l = loc(s),
      st = i >= hp ? 'none' : sst(r, s);
    let x = 0,
      z = 0;
    // The opening drawing keeps its stack below the two labels. Elsewhere each sheet needs room for its own name.
    if (l === 'mid') z = gen ? 52 + i * Math.min(60, 126 / Math.max(1, list.length - 1)) : 46 + i * 60;
    else if (l === 'seat') z = 24;
    else {
      const side = l === 'left' ? l : 'right';
      z = 30 + cnt[side] * 44;
      cnt[side]++;
      x = l === 'left' ? -off : off;
    }
    pos[s] = { l, st, x, y: -z - (st === 'none' ? 26 : 0), z };
  });
  const sheet = (s) => {
    const q = pos[s],
      p = fitsP(r, s),
      o = fitsO(r, s),
      rd = q.st === 'read' || q.st === 'reading';
    const hole = (x, y, on, yes, c) =>
      `<ellipse class="ho ${c} ${!on ? 'un' : yes ? 'y' : 'n'}" cx="${iX(x, y)}" cy="${iY(x, y)}" rx="12" ry="7"/>`;
    return `<g class="sh ${q.st} ${q.l}${S.src === s ? ' sel' : ''}${r.events.at(-1)?.dup?.includes(s) ? ' rep' : ''}" data-k="sh-${s}" ${q.st === 'none' || gen || hp < 9 || fp < 99 ? '' : `data-act="src" data-v="${s}"`} style="transform:translate(${q.x}px,${q.y}px)"><path class="hit" d="M${pt(-H, -H)}L${pt(H, -H)}L${pt(H, H)}L${pt(-H, H)}Z"/><path class="gh" d="M${pt(-H, -H)}L${pt(H, -H)}L${pt(H, H)}L${pt(-H, H)}Z"/><g class="up">${face}${seg(-50, -6, -46, 0, 'hd', 0)}${ROWS[list.indexOf(s)].map((w, i) => seg(-50, -50 + w, -26 + i * 18, 0, (i === 2 ? 'ps' : '') + (rd ? ' in' : ''), i)).join('')}${hole(-PIN, PIN, pO, p, 'hp')}${hole(PIN, -PIN, oO, o, 'hq')}</g></g>`;
  };
  const wrote = passed(r, 6) && hp >= 7 && fp >= 4 && !opt.plain,
    ok = passed(r, 7) && hp >= 8 && fp >= 4 && !opt.plain,
    none = seat && !ch,
    nm = gen ? 'the person' : nick(r);
  const shd = list
    .map((s) => {
      const q = pos[s];
      return `<g class="shd" data-k="sd-${s}" style="transform:translate(${q.x - 12}px,${q.l === 'seat' ? 4 : 10}px);opacity:${q.st === 'none' || q.st === 'found' || q.st === 'bad' ? 0 : q.l === 'seat' ? 1 : q.l === 'mid' ? (0.55 - q.z / 900).toFixed(2) : 0.8}">${shade(-H, -H, H, H)}</g>`;
    })
    .join('');
  const base = `<g class="bs${none ? ' no' : ''}${wrote ? ' wr' : ''}"><path class="sd1" d="M${pt(-H, 152)}L${pt(H, 152)}L${pt(H, 152, -TH)}L${pt(-H, 152, -TH)}Z"/><path class="sd2" d="M${pt(H, 152)}L${pt(H, -H)}L${pt(H, -H, -TH)}L${pt(H, 152, -TH)}Z"/><path class="tp" d="M${pt(-H, -H)}L${pt(H, -H)}L${pt(H, 152)}L${pt(-H, 152)}Z"/>${seg(-52, 40, 102, 0, 'op' + (wrote ? ' in' : ''), 0)}${seg(-52, 58, 120, 0, wrote ? 'in' : '', 1)}${seg(-52, 26, 136, 0, wrote ? 'in' : '', 2)}</g>`;
  const trace = `<path class="tr${ok ? ' in' : ''}" pathLength="1" d="M${pt(-50, 10, 24)}L${pt(-68, 10, 24)}L${pt(-68, H, 24)}L${pt(-68, H, 0)}L${pt(-68, 102, 0)}L${pt(-52, 102, 0)}"/>`;
  const pin = (x, y, c, on) =>
    `<g class="pin ${c}${on ? ' in' : ''}${seat ? ' lo' : ''}"><path d="M${pt(x, y, 0)}L${pt(x, y, 292)}" pathLength="1"/><ellipse class="pt" cx="${iX(x, y)}" cy="${iY(x, y, 292)}" rx="6" ry="3.5"/><ellipse cx="${iX(x, y)}" cy="${iY(x, y, 0)}" rx="6" ry="3.5"/></g>`;
  /* a colour pulse that runs down a pin while an example settles */
  const pulse = (x, y, c, on) =>
      `<path class="pk ${c}${on ? ' go' : ''}" pathLength="1" d="M${pt(x, y, seat ? 176 : 292)}L${pt(x, y, 0)}"/>`,
    stops = ['confirm', 'who'].includes(r.status);
  const who = gen ? opt.name || 'Your prospect' : tight ? nm : r.p.name;
  let grid = '';
  for (let i = -6; i <= 6; i++) {
    const v = i * 62;
    grid += `M${pt(v, -372, -6)}L${pt(v, 372, -6)}M${pt(-372, v, -6)}L${pt(372, v, -6)}`;
  }
  const lab = (s, sub) =>
    `<button type="button" class="cl-b${hp < 9 || fp < 99 ? ' off' : ''}${S.src === s ? ' on' : ''}" data-k="lb-${s}" data-act="src" data-v="${s}" data-fk="src:${s}" aria-pressed="${S.src === s}" title="${esc(r.sources[s].title || r.sources[s].label)}">${esc(tight ? r.sources[s].tiny || clip(r.sources[s].label, seat ? 18 : innerWidth < 340 ? 12 : 15) : clip(r.sources[s].label, r.id === 'example' ? 40 : 18))}${sub ? `<small>${sub}</small>` : ''}</button>`;
  const sub = (s) =>
    ({ found: rep(r, s) ? 'Found twice, counted once' : 'Found', reading: 'Reading now', read: 'Read', bad: 'Didn’t load' })[pos[s].st];
  /* One column per side. Both kinds of right-hand sheet can appear in one run, so they share a column and keep their own heading. */
  const set = (l, cap) => {
    const g = list.filter((s) => pos[s].l === l);
    return g.length ? `<span>${cap}</span>${gen ? '' : g.map((s) => lab(s, pos[s].st === 'bad' ? 'Didn’t load' : r.sources[s].date)).join('')}` : '';
  };
  const grp = (l, h) => (h ? `<div class="pile ${l}" data-k="pile-${l}" style="${at(l === 'left' ? -off : off, 104)}">${h}</div>` : '');
  const lg = (h, c) => `<div class="${c}">${h}</div>`;
  const legend = `<div class="lg3${seat ? '' : ' wait'}" data-k="lg3">${lg(set('left', `Fits ${esc(nm)} only`), '')}${lg(set('seat', 'Fits both'), 'hit' + (lit ? '' : ' wait'))}${lg(set('right', 'Fits your offer only') + set('far', 'Fits neither'), '')}</div>`;
  const live_ = list.filter((s) => pos[s].st !== 'none');
  return `<div class="iso${opt.hero ? ' hero' : ''}${opt.hero && S.dim ? ' dim' : ''}${hp === 0 ? ' cut' : ''}${lit ? ' lit' : ''}${tight ? ' tight' : ''}" data-k="iso"><svg viewBox="${-W} ${vy} ${2 * W} ${vh}" role="img" aria-label="${gen ? 'Pages about a prospect are checked against the person and what you sell. Only a page that fits both is used in the draft.' : ch ? `${esc(r.sources[cs].label)} connects to ${esc(r.p.name)} and to what you sell, so it is used in the draft` : 'Sources being checked against the person and what you sell'}"><defs><radialGradient id="gf"><stop offset=".35" stop-color="#fff"/><stop offset=".95" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="gm" maskUnits="userSpaceOnUse" x="-650" y="-420" width="1300" height="840"><ellipse cx="0" cy="-20" rx="${tight ? 400 : 470}" ry="250" fill="url(#gf)"/></mask></defs><path class="gr" mask="url(#gm)" d="${grid}"/>${none ? '' : `<g class="shd" style="transform:translate(-12px,10px)">${shade(-H, -H, H, 152)}</g>`}${base}<g>${shd}</g><g>${list.map(sheet).join('')}</g>${trace}${pin(-PIN, PIN, 'pp' + (stops && pO ? ' wn' : ''), r.step > 0)}${pin(PIN, -PIN, 'pq', r.step > 0)}${opt.hero ? pulse(-PIN, PIN, 'k1' + (stops ? ' wn' : ''), fp >= 1 && fp < 99) + pulse(PIN, -PIN, 'k2', fp >= 2 && fp < 99 && !stops) : ''}</svg>
  <div class="pl pl1" style="${at(iX(-PIN, PIN), -ph - (seat ? 12 : 19))}"><b data-k="who-${gen ? '' : esc(r.p.name)}" title="${esc(who)}">${esc(who)}</b></div><div class="pl pl2" style="${at(iX(PIN, -PIN), -ph - (seat ? 12 : 19))}"><b>What you sell</b></div>
  ${seat && tight ? '' : seat ? `${cs && lit ? `<div class="seatl" data-k="seatl" style="${at(tight ? 30 : 34, 92)}">${gen ? '<b class="fb">Fits both</b>' : lab(cs, 'Fits both')}</div>` : ''}${grp('left', set('left', `Fits ${esc(nm)} only`))}${grp('right', set('right', 'Fits your offer only') + set('far', 'Fits neither'))}` : gen ? '' : live_.map((s) => `<div class="sl" data-k="sl-${s}" style="${at(150, pos[s].y)}">${lab(s, opt.hero ? '' : sub(s))}</div>`).join('')}</div>${(seat || opt.hero) && tight ? legend : ''}`;
}
const stageList = (r) =>
  `<ol class="sts">${STAGES.map((n, g) => {
    const s = stageState(r, g);
    return `<li class="${s}${S.stage === g ? ' on' : ''}"><button type="button" data-act="stage" data-v="${g}" data-fk="stage:${g}" aria-expanded="${S.stage === g}"><i></i><span>${n}</span>${s === 'now' && live(r) ? '<em>Now</em>' : s === 'next' && g === stageNow(r) + 1 ? '<em>Next</em>' : s === 'stop' ? '<em>Stopped</em>' : ''}</button></li>`;
  }).join('')}</ol>`;
const goal = (p) => {
  const n = (k, a, z) => { const c = (p.rules || []).filter((r) => r.k === k).length; return c && `${c} ${c === 1 ? a : z}`; };
  return ([n('must', 'must-have', 'must-haves'), n('prefer', 'preference', 'preferences'), n('exclude', 'exclusion', 'exclusions'), p.roles && 'target roles'].filter(Boolean).join(', ') || 'Notes about you') + '.';
};
/* What has actually happened so far, newest first, with the real query or page */
const activity = (r) =>
  r.events.length < 3 ? '' : `<section class="av" aria-label="Activity so far"><h3>So far</h3><ol>${r.events.map((e, i) => ({ e, i })).slice(-8, -1).reverse().map(({ e, i }) => `<li data-k="av${i}"><p><b>${e.q ? 'Searched “' + esc(e.q) + '”' : e.s ? esc(clip(r.sources[e.s].title, 90)) : esc(e.what)}</b></p><p class="dy${e.bad ? ' bad' : ''}">${esc(sentence(e.out))}${e.s ? ' ' + open(r, e.s) : ''}</p></li>`).join('')}</ol></section>`;
const summary = (r, tabs) =>
  switcher(r) + `<section class="sum"><div><h1 tabindex="-1">${esc(r.p.name)}</h1><p>${r.p.title ? esc(r.p.title) + ', ' : ''}${esc(r.p.company)} ${b('editp', 'Edit prospect', 'txt', 's')}</p></div><div class="so"><span class="lab">What you sell</span><p>${esc(r.p.offer)} ${b('editoffer', 'Edit offer', 'txt', 's')}</p>${r.p.rules?.length || r.p.roles ? `<p class="hint">${goal(r.p)} ${b('editicp', 'Edit targeting', 'txt', 's')}</p>` : ''}</div><div class="sr2">${tabs ? `<div class="seg2" role="group" aria-label="View">${b('tab', 'Draft', 'seg', 'draft', `aria-pressed="${S.tab === 'draft'}"`)}${b('tab', 'Research', 'seg', 'research', `aria-pressed="${S.tab === 'research'}"`)}</div>` : ''}<p class="hint">${when(r)}${live(r) ? ` <span class="ctl">${b('halt', S.work === r.id ? 'Stopping' : 'Stop research', 'txt')}</span>` : ' ' + b('again', S.send ? 'Starting research' : 'Research again', 'txt')}</p></div></section>`;
function inspector(r) {
  if (S.src)
    return `<div class="insp" data-k="i-src"><div class="ih"><h2>Source</h2>${live(r) ? b('follow', 'Return to current step', 'txt') : ''}</div>${srcDetail(r, S.src)}</div>`;
  if (S.stage !== null)
    return `<div class="insp" data-k="i-st${S.stage}"><div class="ih"><h2>${STAGES[S.stage]}</h2>${live(r) ? b('follow', 'Return to current step', 'txt') : b('stage', 'Close', 'txt', S.stage)}</div>${detail(r, S.stage)}</div>`;
  if (live(r))
    return `<div class="insp" data-k="i-now">${nnl(r)}${activity(r)}<p class="hint tip">Select a step or a source to read its details.</p></div>`;
  if (!r.draft) return `<div class="insp" data-k="i-stop">${stopBox(r)}</div>`;
  const f = fnd(r, r.used);
  return `<div class="insp" data-k="i-done"><div class="ih"><h2>Why the ${esc(r.sources[f.s].label)} was used</h2></div>${part(r)}<p class="cn">${esc(f.fact)}</p>${reason(r, f)}<p class="why"><b>Why this one</b> ${esc(f.best)}</p>${why3(r, f)}<p class="hint tip">${counts(r)}. Select a step or a source to read its details.</p></div>`;
}
function draft(r) {
  const f = fnd(r, r.used),
    al = alts(r),
    n = narrow();
  const left = `<div class="dl">${part(r)}<article class="fi" data-k="fi-${f.id}"><p class="lab">Finding used in the draft</p><h2 id="fact">${esc(f.fact)}</h2>${S.open === f.id && !n ? psg(r, f) : n ? '' : b('open', 'View passage', 'txt', f.id)}${reason(r, f)}</article>${why3(r, f)}${al.length ? `<div class="alt">${al.map((x) => `<div data-k="al-${x.id}"><p class="lab">Also fits</p><p class="cn">${esc(x.fact)}</p>${S.open === x.id ? psg(r, x) + reason(r, x) + prop(r, x) : b('open', 'View passage and reasoning', 'txt', x.id)}</div>`).join('')}</div>` : ''}<div class="mini">${iso(r, { tight: 1, crop: 1, flow: S.flow })}</div>${S.src ? `<div class="insp">${srcDetail(r, S.src)}</div>` : ''}</div>`;
  const right = `<div class="dr"><div class="bar"><h2>Email</h2>${stat(r)}${acts(r)}</div>${empty(r)}${copyfail(r)}${notice(r)}${subj(r)}${n && !S.editing ? reader(r, { under: () => (S.open === r.used ? psg(r, f) : '') }) + b('edit', 'Edit email', 'sec ee') : editor(r) + (n ? b('done', 'Finish editing', 'sec ee') : '')}${flag(r)}${!n && !edited(r) ? '<p class="hint tip">Click the subject or the email to edit it.</p>' : ''}${ready_(r)}</div>`;
  return `<div class="split" id="split"><svg class="lead" aria-hidden="true"><path data-own data-k="lp"/><circle r="3.5" data-own data-k="lc"/></svg>${n ? right + left : left + right}</div>`;
}
/* Opening drawing. With no example loaded it explains the rule and names nobody. With one loaded it shows that person's sample. */
const BEAT = [
  'Reading public pages',
  'Reading public pages',
  'Reading public pages',
  'Reading public pages',
  'Reading public pages',
  'Checking each page against both pins',
  'Setting aside pages that fit only one',
  'Starting the email from the finding that connects both',
  'Starting the email from the finding that connects both',
];
function hero() {
  const k = S.story,
    run_ = sample(k || 'khilan'),
    typed = !k && filled();
  const off = k === 'dock';
  const done = S.intro === 99 && S.flow === 99,
    pick = done && k && S.src && ofSrc(run_, S.src)[0],
    stops = k === 'conflict',
    nm = nick(run_);
  const cap =
    S.intro < 99
      ? `<p class="hb2" data-k="hc-${BEAT[S.intro]}">${BEAT[S.intro]}</p>`
      : S.flow < 99
        ? `<p class="hb2" data-k="hc-${k}">${stops ? `Checking ${nm}’s title` : off ? 'Looking for a page that connects to warehouses' : `Finding the page that fits ${nm} and what you sell`}</p>`
        : pick
          ? `<div class="hy" data-k="hy-${S.src}"><p class="cn"><b>${esc(run_.sources[pick.s].label)}</b> ${stops ? 'Title check' : dec(run_, pick)}</p>${stops ? `<p class="dy">${esc(pick.p[1])}</p>` : yn(run_, pick)}</div>`
          : off
            ? `<p class="os" data-k="os-d"><b>In this example, outreach is on hold</b> The pages are about ${nm}, but none connects to loading docks.</p>`
            : stops
            ? `<p class="os" data-k="os-c"><b>In this example, research stops here</b> Razorpay lists a different title, so Preface asks you first.</p>`
            : k
              ? `<p class="os" data-k="os-${k}"><b>Example opening, recorded 31 December 2026</b> ${esc(SAMPLE[k].say)}</p>`
              : typed
                ? `<p class="os" data-k="os-t"><b>Nothing checked yet</b> Research looks for a finding that connects their work to what you sell.</p>`
                : `<p class="os" data-k="os-g"><b>How it works</b> Look for a finding that connects the prospect’s work to what you sell.</p>`;
  const foot = done
    ? `${k ? `<span class="hint">Select a page to see ${stops ? 'what it says' : 'why it was kept or set aside'}.</span>` : ''}`
    : '';
  return (
    iso(run_, { hero: 1, tight: S.w < 1366, intro: S.intro, flow: S.flow, gen: !k, plain: typed, name: S.form.name.trim() }) +
    (idle(1) ? `<button type="button" class="b pzi" data-act="pause" data-fk="pause:" aria-label="${S.paused ? 'Play' : 'Pause'} animation"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="${S.paused ? 'M3 1.5v9L10 6z' : 'M3 2h2v8H3zM7 2h2v8H7z'}"/></svg></button>` : '') +
    `<div class="oc" data-k="oc">${cap}<div class="hr">${foot}</div></div>`
  );
}
const view = (r, k) => {
  const todo = S.runs.filter(needs).length;
  const top = `<header class="top">${logo()}<nav id="nav" aria-label="Main" class="${S.menu ? 'open' : ''}">${b('new', 'New research', 'nv', 'n', S.view === 'new' ? 'aria-current="page"' : '')}${b('needs', `Needs review${todo ? ` <span class="ct">${todo}</span>` : ''}`, 'nv', '', S.view === 'history' && S.ho === 'needs' ? 'aria-current="page"' : '')}${b('history', `All research${S.runs.some(live) || S.queue.some((q) => q.st !== 'no') ? '<i class="on_"></i><span class="sr">, research in progress</span>' : ''}`, 'nv', '', S.view === 'run' || (S.view === 'history' && S.ho !== 'needs') ? `aria-current="${S.view === 'run' ? 'true' : 'page'}"` : '')}${b('how', 'How it works', 'nv', '', S.view === 'how' ? 'aria-current="page"' : '')}${b('next', 'What’s next', 'nv', '', S.view === 'next' || S.view === 'import' ? 'aria-current="page"' : '')}</nav><button type="button" class="b sec askb" id="askb" data-act="talk" data-fk="askb" aria-expanded="${!!S.panel}"><span class="asi" aria-hidden="true"></span>Ask</button><button type="button" class="b txt mn" data-act="menu" data-fk="menu" aria-expanded="${!!S.menu}" aria-controls="nav">${S.menu ? 'Close' : `Menu${todo ? ` <span class="ct" aria-label="${todo} to review">${todo}</span>` : ''}`}</button>${themeBtn()}</header>`;
  let m = '';
  if (k === 'new') {
    m = `<div class="op"><form class="of" data-fid="new" novalidate>${back()}<h1 tabindex="-1">Find one real reason to write to someone</h1><p class="ld">Preface reads public pages, finds something that connects your prospect’s work to what you sell, and drafts an email you can check.</p>${exs()}${formBar()}${memLine()}<div class="fg">${fld('name', 'Prospect name')}${fld('company', 'Company')}${fld('title', 'Job title', 1)}${fld('domain', 'Company domain', 1, 'company.com')}${offerF()}</div>${refine()}${unk()}${S.ready ? '' : '<p class="warn" data-k="off">Live research isn’t available right now. You can still open saved research and see how it works.</p>'}${go()}</form><section class="ov" aria-label="How a finding is chosen">${hero()}</section></div>`;
  } else if (k === 'history') {
    m = S.runs.length || S.queue.length ? histView() : histEmpty();
  } else if (k === 'how') {
    m = how();
  } else if (k === 'import') {
    m = importView();
  } else if (k === 'next') {
    m = nextView();
  } else if (k === 'review' && S.tab === 'draft') m = summary(r, 1) + draft(r);
  else
    m =
      summary(r, k === 'review') +
      `<div class="rs${S.wide ? ' wide' : ''}">${stageList(r)}<div class="rv">${iso(r, { tight: S.w < 1366, flow: live(r) ? 99 : S.flow })}</div>${inspector(r).replace('>', `>${b('wide', S.wide ? 'Narrower panel' : 'Wider panel', 'txt wd', '', `aria-pressed="${!!S.wide}"`)}`)}</div>`;
  return top + `<div class="bd${docked() ? ' dock' : ''}"><main class="scr">${m}</main>${helper()}</div>`;
};
/* leader line from the open passage to the sentence it supports */
const leader = (app) => {
  const p = $('.lead path', app);
  if (!p) return;
  const c = $('.lead circle', app),
    q = $('.fi .psg mark', app),
    cl = $('.dr .cl.fact', app);
  if (!q || !cl?.classList.contains('on') || narrow()) {
    p.setAttribute('d', '');
    c.setAttribute('visibility', 'hidden');
    return;
  }
  const o = $('#split', app).getBoundingClientRect(),
    a = q.getClientRects()[0],
    z = cl.getBoundingClientRect(),
    lh = Math.min(z.height, 27);
  const x1 = a.right - o.left + 7,
    y1 = a.top + a.height / 2 - o.top,
    x2 = z.left - o.left - 40,
    y2 = z.top + lh / 2 - o.top,
    m = Math.round((x1 + x2) / 2) + 0.5;
  p.setAttribute('d', `M${x1} ${y1}H${m}V${y2}H${x2}`);
  c.setAttribute('cx', x1);
  c.setAttribute('cy', y1);
  c.removeAttribute('visibility');
};
