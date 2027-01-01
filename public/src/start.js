/* ---------- Opening drawing ----------
   intro: no example loaded. Shows how a page is chosen. Repeats with a rest while the form is empty.
   flow:  an example is loaded. Settles on that person, runs down both pins, then lights the page that fits both.
   Each phase is one number in S, so the drawing can always be redrawn from state. 99 means finished. */
const TIMES = { intro: [350, 260, 260, 260, 650, 750, 850, 350, 900], flow: [140, 330, 360, 300, 560] };
const REST = 4200, FADE = 380;
let clock = 0,
  waiting = null;
/* The neutral drawing repeats only while nobody is using the form. ctl: whether to offer the pause control, which stays while paused. */
function idle(ctl) {
  return S.view === 'new' && !S.story && !filled() && !calm.matches && (ctl || !S.paused);
}
const place = () => S.view + '|' + (S.view === 'run' ? S.cur + S.tab : '');
let from_ = '';
function animate(kind) {
  clearTimeout(clock);
  waiting = null;
  S.intro = S.flow = 99;
  S.dim = 0;
  if (!kind || calm.matches || !['new', 'run'].includes(S.view) || (kind === 'intro' && !idle())) return;
  from_ = place();
  S[kind] = 0;
  waiting = kind;
  setTimeout(whenSeen, 30);
}
/* On a phone the drawing sits below the form, so it waits until it is on screen */
function whenSeen() {
  const el = $('#app .iso');
  if (!waiting || !el || document.hidden) return;
  const q = el.getBoundingClientRect();
  if (q.top + q.height * 0.4 > innerHeight || q.bottom < 80) {
    // A saved run never waits: its result must be readable straight away
    if (waiting === 'flow' && S.view === 'run') { animate(null); render(); }
    return;
  }
  const kind = waiting;
  waiting = null;
  tick(kind);
}
function tick(kind) {
  clock = setTimeout(() => {
    if (place() !== from_) return animate(null);
    S[kind]++;
    if (S[kind] >= TIMES[kind].length) S[kind] = 99;
    render();
    if (S[kind] < 99) tick(kind);
    else if (kind === 'intro') rest();
  }, TIMES[kind][S[kind]]);
}
/* Hold the finished drawing, fade it, then begin again */
function rest() {
  clock = setTimeout(() => {
    if (!idle()) return;
    S.dim = 1;
    render();
    clock = setTimeout(() => {
      if (!idle()) { S.dim = 0; return render(); }
      animate('intro');
      render();
    }, FADE);
  }, REST);
}
/* The form is the only source of truth. The drawing, the selected example and the hint are all worked out from it. */
let calmForm = null;
function sync() {
  if (S.view !== 'new') {
    S.story = undefined;
    calmForm = null;
    if (S.intro < 99 || (S.flow < 99 && place() !== from_)) animate(null);
    return;
  }
  const k = storyOf(S.form), arrived = S.story === undefined, was = S.story;
  S.story = k;
  const now = !k && !filled();
  if (k !== was || now !== calmForm) {
    if (k !== was) S.src = null;
    calmForm = now;
    animate(k ? (arrived ? null : k === was ? null : 'flow') : now ? 'intro' : null);
  }
}
document.addEventListener('scroll', whenSeen, true);
addEventListener('resize', whenSeen);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) whenSeen();
});

/* ---------- Back and Forward ----------
   Each screen has its own address after the #, which never leaves the browser. A run's address only opens in the browser that made it. */
let routed = 0;
const spot = () => (S.view === 'run' && S.cur ? '#run-' + S.cur : S.view === 'history' ? (S.ho === 'needs' ? '#needs-review' : '#history') : S.view === 'how' ? '#how-it-works' : S.view === 'next' ? '#whats-next' : S.view === 'import' ? '#import' : '');
const TITLE = document.title;
function route() {
  const r = S.view === 'run' && run();
  document.title = r ? `${r.p.name} | Preface` : S.view === 'history' ? (S.ho === 'needs' ? 'Needs review | Preface' : 'All research | Preface') : S.view === 'how' ? 'How it works | Preface' : S.view === 'next' ? 'What’s next | Preface' : S.view === 'import' ? 'Import a list | Preface' : TITLE;
  if (!routed) return;
  const to = spot();
  if (to === location.hash) return;
  history[routed === 1 ? 'replaceState' : 'pushState'](null, '', to || location.pathname);
  routed = 2;
}
function visit() {
  const h = location.hash, id = h.match(/^#run-([0-9a-f]{20})$/)?.[1];
  if (id) {
    const r = S.runs.find((x) => x.id === id);
    if (r) show(r);
    else ACT.history();
  } else if (h === '#history') ACT.history();
  else if (h === '#needs-review') ACT.needs();
  else if (h === '#how-it-works') ACT.how();
  else if (h === '#import') ACT.import();
  else if (h === '#whats-next') ACT.next();
  else ACT.new();
}
addEventListener('popstate', () => {
  // An address that no longer exists is corrected in place, so Back can't get stuck on it
  routed = 1;
  visit();
  render();
  routed = 2;
});

/* ---------- Start ---------- */
function start() {
  let s = {};
  try {
    s = JSON.parse(sessionStorage.getItem(KEY)) || {};
    const t = localStorage.getItem(KEY + '-theme');
    if (t) s.dark = t === 'dark';
  } catch {}
  S = fresh({ ...s, form: s.form ? { ...blank(), ...s.form } : start0(), w: $('#app').clientWidth });
  // A saved run is shown once it has loaded from the server
  const view = S.view;
  if (view === 'run') S.view = 'history';
  render();
  S.view = view === 'run' && S.cur ? 'run' : S.view;
  boot().then(() => {
    if (location.hash) visit();
    routed = 1;
    render();
    routed = 2;
  });
  document.fonts?.ready.then(() => kick(300));
}
new ResizeObserver((e) => {
  const w = Math.round(e[0].contentRect.width);
  if (S && w !== S.aw) {
    S.aw = w;
    render();
  }
}).observe($('#app'));
start();
