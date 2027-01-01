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
