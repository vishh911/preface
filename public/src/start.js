/* ---------- Opening drawing ----------
   intro: no example loaded. Shows how a page is chosen. Plays once per visit, then rests.
   flow:  an example is loaded. Settles on that person, runs down both pins, then lights the page that fits both.
   Each phase is one number in S, so the drawing can always be redrawn from state. 99 means finished. */
const TIMES = { intro: [350, 260, 260, 260, 650, 750, 850, 350, 900], flow: [140, 330, 360, 300, 560] };
let clock = 0,
  waiting = null,
  introSeen = false;
function animate(kind) {
  clearTimeout(clock);
  waiting = null;
  S.intro = S.flow = 99;
  if (kind === 'intro') introSeen = true;
  if (!kind || S.view !== 'new' || calm.matches) return;
  S[kind] = 0;
  waiting = kind;
  setTimeout(whenSeen, 30);
}
/* On a phone the drawing sits below the form, so it waits until it is on screen */
function whenSeen() {
  const el = $('#app .iso.hero');
  if (!waiting || !el) return;
  const q = el.getBoundingClientRect();
  if (q.top + q.height * 0.4 > innerHeight || q.bottom < 80) return;
  const kind = waiting;
  waiting = null;
  tick(kind);
}
function tick(kind) {
  clock = setTimeout(() => {
    if (S.view !== 'new') {
      S[kind] = 99;
      return;
    }
    S[kind]++;
    if (S[kind] >= TIMES[kind].length) S[kind] = 99;
    render();
    if (S[kind] < 99) tick(kind);
  }, TIMES[kind][S[kind]]);
}
/* The form is the only source of truth. The drawing, the selected example and the hint are all worked out from it. */
function sync() {
  if (S.view !== 'new') {
    S.story = undefined;
    if (S.intro < 99 || S.flow < 99) animate(null);
    return;
  }
  const k = storyOf(S.form);
  if (k === S.story) return;
  const arrived = S.story === undefined;
  S.story = k;
  S.src = null;
  animate(k ? (arrived ? null : 'flow') : arrived && !introSeen ? 'intro' : null);
}
document.addEventListener('scroll', whenSeen, true);
addEventListener('resize', whenSeen);

/* ---------- Start ---------- */
function start() {
  let s = {};
  try {
    s = JSON.parse(sessionStorage.getItem(KEY)) || {};
    const t = localStorage.getItem(KEY + '-theme');
    if (t) s.dark = t === 'dark';
  } catch {}
  S = fresh({ ...s, form: { ...blank(), ...s.form }, w: $('#app').clientWidth });
  // A saved run is shown once it has loaded from the server
  const view = S.view;
  if (view === 'run') S.view = 'history';
  render();
  S.view = view === 'run' && S.cur ? 'run' : S.view;
  boot();
  document.fonts?.ready.then(() => kick(300));
}
new ResizeObserver((e) => {
  const w = Math.round(e[0].contentRect.width);
  if (S && w !== S.w) {
    S.w = w;
    render();
  }
}).observe($('#app'));
start();
