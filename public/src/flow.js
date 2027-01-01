/* ---------- The flow diagram on How it works, and the What's next page. Both use the same tilted sheets as the rest of Preface. ---------- */
/* title, who does it, what happens, what can go wrong here */
const STEPS = [
  ['You describe', 'You', 'Name the prospect and say what you sell. Targeting is optional.', ''],
  ['Plan searches', 'AI model', 'It plans up to three searches: the person, their recent work, and a link to your offer.', ''],
  ['Find and read', 'Web search', 'Up to five public pages are opened and split into exact passages.', 'Service down: a technical problem, never a verdict'],
  ['Check the person', 'AI model, then rules', 'A page must name this person at this company, and their title is compared with yours.', 'Title or employer differs: asks you first'],
  ['Check the company', 'Fixed rules', 'Each criterion is supported, contradicted or uncertain. Fixed rules turn that into a tier.', 'Exclusion confirmed: on hold'],
  ['Compare findings', 'AI model, then rules', 'A finding needs a link to the person and to your offer, each with a passage.', 'Nothing links both: on hold'],
  ['Write and check', 'AI model, twice', 'One call writes the email. Another compares every line with its source.', 'Goes past the source: narrowed or removed'],
  ['You review', 'You', 'You read, edit and copy it. Preface never sends anything.', ''],
];
const plate = (i) => {
  const d = (y, c = '') => `<g class="${c}"><path class="fs1" d="M8 ${y}v5l44 22v-5z"/><path class="fs2" d="M96 ${y}v5l-44 22v-5z"/><path class="ftp" d="M52 ${y - 22}l44 22-44 22-44-22z"/></g>`,
    ln = (y, hot) => `<path class="fln${hot ? ' hot' : ''}" d="M40 ${y - 6}l26 13M34 ${y - 1}l20 10"/>`,
    pin = (x, y, hot) => `<path class="fpn${hot ? ' hot' : ''}" d="M${x} ${y}V14"/><circle class="fpd${hot ? ' hot' : ''}" cx="${x}" cy="13" r="3.5"/>`;
  const art = [
    d(62) + pin(32, 60) + pin(72, 60),
    d(62) + ln(62) + '<circle class="frg" cx="62" cy="42" r="9"/><path class="frg" d="M69 49l7 7"/>',
    d(70) + d(56) + d(42) + ln(42),
    d(62) + ln(62) + pin(32, 60, 1),
    d(62) + '<path class="ftk" d="M36 60l12 8 22-14"/>',
    d(70) + d(50, 'hotp') + pin(32, 48, 1) + pin(72, 48, 1),
    d(62) + ln(62, 1),
    d(62) + ln(62) + '<path class="ftk" d="M40 34l9 9 17-19"/>',
  ][i];
  return `<svg viewBox="0 0 104 98" aria-hidden="true">${art}</svg>`;
};
const ENDS = { khilan: 7, conflict: 3, shashank: 7, dock: 5 };
function flow(k, { still, sel = null } = {}) {
  const end = ENDS[k], side = { shashank: [5, 'A colleague’s news: set aside, the next finding is used'] }[k];
  return `<div class="fl" data-k="fl-${k}"><ol>${STEPS.map(([t, who, what, risk], i) => {
    const hit = (i === end && end < 7) || side?.[0] === i, note = side?.[0] === i ? side[1] : risk;
    const face = `<span class="fpl">${plate(i)}</span><b>${t}</b><small>${who}</small>`;
    return `<li class="${i > end ? 'off' : hit && i === end ? 'halt' : ''}" style="--i:${i}">${still ? `<div class="fn">${face}</div>` : `<button type="button" class="fn" data-act="fstep" data-v="${i}" data-fk="fstep:${i}" aria-expanded="${sel === i}">${face}</button>`}<p class="fw">${what}</p>${note ? `<p class="fr${hit ? ' hit' : ''}">${note}</p>` : ''}</li>`;
  }).join('')}</ol></div>`;
}
/* ---------- What's next. Nothing here is connected yet, and every planned part says so. ---------- */
const PULL = [
  ['CSV or Excel list', 'Import prospects. Each one still gets their own checks.', 1],
  ['CRM records', 'HubSpot or Salesforce: accounts, owners and past contact.'],
  ['Shared targeting', 'One set of must-haves and exclusions for the whole team.'],
  ['Change alerts', 'A new role or launch suggests a fresh check.'],
];
const PUSH = [
  ['Gmail or Outlook', 'Save drafts to your mailbox. Today one button opens a draft in Gmail.'],
  ['CRM notes', 'Keep the finding, its source and the tier on the record.'],
  ['Slack or Teams', 'Ask a colleague to review before it goes out.'],
  ['Sales sequences', 'Only reviewed drafts can join one.'],
];
const ROAD = [
  ['First', 'Save time on a list', ['Larger lists, researched in the background', 'CRM lookup, to avoid contacting someone twice', 'Suggest the likely LinkedIn profile, for you to confirm', 'Save reviewed emails straight to your Gmail or Outlook drafts']],
  ['Then', 'Work as a team', ['Accounts, and history that lasts longer than a day', 'Shared targeting for each product', 'A second person can approve a draft']],
  ['Later', 'Learn what works', ['Measure replies against the finding used', 'Suggest targeting changes, for you to approve', 'Alerts when a prospect’s role or work changes']],
];
const wires = (dir) => `<svg class="wr ${dir}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[12.5, 37.5, 62.5, 87.5].map((y, i) => { const d = dir === 'in' ? `M0 ${y}C60 ${y} 40 50 100 50` : `M0 50C60 50 40 ${y} 100 ${y}`; return `<path class="w0" d="${d}"/><path class="w1" style="--i:${i}" pathLength="1" d="${d}"/>`; }).join('')}</svg>`;
const igCard = ([t, d, live_]) => (live_ ? `<li class="wp"><b>${t}</b><em>Working preview</em><p>${d}</p>${b('import', 'Try it', 'txt', 'n')}</li>` : `<li><b>${t}</b><em>Planned</em><p>${d}</p></li>`);
const nextView = () =>
  `<div class="nx"><div class="hwh"><div><h1 tabindex="-1">What’s next</h1><p class="ld">Preface works on its own today, for one prospect or a short list. This is how it could fit into the tools a sales team already uses.</p></div><div class="nk" role="group" aria-label="Show by status">${[['now', 'Working today', 'k1'], ['pre', 'Working preview', 'k3'], ['plan', 'Planned, not connected yet', 'k2']].map(([v, t, c]) => b('nf', t, 'nkb ' + c, v, `aria-pressed="${S.nf === v}"`)).join('')}${S.nf ? b('nf', 'Show all', 'txt', S.nf + ' ') : ''}</div></div>
  <div class="ig${S.nf ? ' only ' + S.nf : ''}"><section><h2>Bring in</h2><ul>${PULL.map(igCard).join('')}</ul></section>${wires('in')}<section class="hub"><h2>Preface today</h2>${iso(sample('khilan'), { hero: 1, tight: 1, gen: 1 })}<ol><li>Research</li><li>Evidence checks</li><li>Draft</li><li>Your review</li></ol><p>Every planned connection passes through the same checks and your review.</p></section>${wires('out')}<section><h2>Hand over</h2><ul>${PUSH.map(igCard).join('')}</ul></section>
  <div class="lp"><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path class="w0" d="M92 0V11H50V0M50 11V20"/><path class="w1" pathLength="1" d="M92 0V11H50V0"/></svg><p><b>Learn from results</b><em>Planned</em> Replies, edits and rejected drafts suggest better targeting. You approve each change.</p></div></div>
  <div class="rd3">${ROAD.map(([t, w, l]) => `<section><h2>${t}</h2><p class="cn">${w}</p><ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul></section>`).join('')}</div></div>`;
Object.assign(ACT, {
  fstep: (v) => { S.fs = S.fs === +v ? null : +v; },
  casego: (k) => { ACT.how(); ACT.case(k); },
  nf: (v) => { S.nf = S.nf === v.trim() ? '' : v.trim(); },
  next: () => { flush(); Object.assign(S, { view: 'next', menu: 0, msg: '' }); },
});
