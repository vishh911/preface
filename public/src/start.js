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
const ROUTES = [
  'new',
  'running',
  'khilan',
  'shashank',
  'conflict',
  'ambiguous',
  'hold',
  'partial',
  'failed',
  'copyfail',
  'history',
  'empty',
];
function route() {
  const k = location.hash.slice(1);
  if (k === 'reset') S = fresh({ w: S.w, dark: S.dark });
  else if (ROUTES.includes(k)) goTo(k);
  else return;
  render();
  playOn();
}
function start() {
  let s = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  if (s && !(Date.now() - s.savedAt < 864e5)) s = null;
  const w = $('#app').clientWidth;
  S = s?.hist ? { ...fresh(), ...s, play: 0, intro: 99, flow: 99, story: undefined, w } : fresh({ w });
  uid = Math.max(0, ...[...S.extra, ...S.hist].map((r) => +r.id.slice(1)));
  if (S.view === 'run' && !run()) S.view = 'new';
  render();
  route();
  addEventListener('hashchange', route);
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
