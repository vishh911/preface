/* ---------- Talking to the server. Every answer carries its run's id and is stored under that id, so a slow reply can't land on another prospect. ---------- */
async function api(method, path, body, more = {}) {
  try {
    const res = await fetch('/api/runs' + path, { method, credentials: 'same-origin', ...(method === 'GET' || method === 'DELETE' ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }), ...more });
    const type = res.headers.get('content-type') || '';
    if (!type.includes('json')) return { error: { code: 'error', message: 'Preface didn’t respond properly. Try again.' } };
    return await res.json();
  } catch {
    return { error: { code: 'offline', message: 'We couldn’t reach Preface. Check your connection and try again.' } };
  }
}
/* Keeps newer data, and never replaces words the user is still typing */
function merge(n, force) {
  const i = S.runs.findIndex((r) => r.id === n.id),
    o = S.runs[i];
  if (o && !force && n.ver < o.ver) return o;
  ready(n);
  if (o && !force && o.dirty && o.draft) Object.assign(n, { draft: o.draft, reviewed: o.reviewed, dirty: 1 });
  if (i < 0) S.runs.unshift(n);
  else S.runs[i] = n;
  return n;
}
let pause = (ms) => new Promise((r) => setTimeout(r, ms));
/* Asks the server for one stage at a time until the run stops. The server decides what happens; this only follows. */
const driving = new Set();
async function drive(id) {
  if (driving.has(id)) return;
  driving.add(id);
  let misses = 0;
  try {
    while (S.runs.find((r) => r.id === id && live(r))) {
      // Stop is waiting for the current stage, so don't begin another
      if (S.work === id) { await pause(200); continue; }
      const x = await api('POST', `/${id}/advance`);
      const was = S.runs.find((r) => r.id === id);
      if (!was) return;
      if (x.error) {
        if (x.error.code === 'gone') {
          S.runs = S.runs.filter((r) => r.id !== id);
          if (S.cur === id) Object.assign(S, { cur: null, view: S.view === 'run' ? 'history' : S.view });
          render();
          return;
        }
        // Offline waits for the connection. A failing server is tried a few times, further apart, then left alone.
        S.lost = x.error.code === 'offline' ? 1 : ++misses > 5 ? 3 : 2;
        render();
        if (S.lost === 3) return;
        await pause(S.lost === 1 ? 4000 : Math.min(30000, 2000 * 2 ** misses));
        continue;
      }
      S.lost = misses = 0;
      if (x.run.status === 'running' && !live(was)) return;
      const r = merge(x.run);
      r.hang = x.wait > 2;
      const here = S.view === 'run' && S.cur === id;
      if (live(r)) {
        if (here && r.step !== was.step) say(r.pending.now);
      } else {
        if (here) {
          Object.assign(S, { stage: null, src: null, tab: r.status === 'review' ? 'draft' : 'research', open: r.draft ? r.used : null });
          S.who = { title: r.p.title, domain: r.p.domain };
        }
        say(`${r.p.name}. ${status(r)}. ${gist(r)}`);
      }
      render();
      if (x.wait) await pause(x.wait * 1000);
    }
  } finally {
    driving.delete(id);
  }
}
/* A change to a stopped or running run: stop, retry, or accept the current title */
async function ask(verb, done) {
  const r = run();
  if (S.work || !r) return;
  S.work = r.id;
  S.msg = '';
  render();
  let x;
  // A stage may be finishing. Wait for it, then apply the change.
  for (let i = 0; i < 80; i++) {
    x = await api('POST', `/${r.id}/${verb}`);
    if (!x.wait || x.error) break;
    await pause(500);
  }
  S.work = null;
  if (x.error) S.msg = x.error.message;
  else {
    const n = merge(x.run);
    if (S.cur === n.id) Object.assign(S, { stage: null, src: null, tab: n.status === 'review' ? 'draft' : 'research' });
    // The last stage can finish before a stop reaches it
    say(verb === 'stop' && n.status !== 'stopped' ? 'Research had already finished.' : done);
    drive(n.id);
  }
  render();
}
async function start_(p, from) {
  if (S.send) return;
  // Something is already running, so this one waits its turn. New targeting or a new offer on saved pages starts when asked again.
  if (S.runs.some(live) || S.queue.some((q) => q.st !== 'no')) {
    if (S.view === 'new') Object.assign(S, { form: start0(), before: null, ex: null, from: null });
    ACT.history();
    enqueue([p]);
    say(`${p.name} added. Research starts when the current one finishes.`);
    return render();
  }
  S.send = 1;
  // The same submission keeps its key, so a retry after a lost reply can't start a second run
  S.key ||= crypto.randomUUID();
  const own = S.view === 'new';
  render();
  const x = await api('POST', '', { p, from, key: S.key });
  S.send = 0;
  if (x.error) {
    if (!own) S.msg = S.whoErr = x.error.message;
    else if (x.error.fields) {
      S.err = x.error.fields;
      if (S.view === 'new' && toErr()) return;
    } else S.fail = { message: x.error.message, id: x.error.id };
    if (x.error.code !== 'offline') S.key = null;
    return render();
  }
  S.key = null;
  if (S.left) S.left--;
  if (own) Object.assign(S, { form: start0(), before: null, ex: null, from: null });
  const r = merge(x.run);
  show(r);
  render();
  say('Research started. ' + (r.pending?.now || ''));
  drive(r.id);
}
/* Edits save shortly after typing stops, one at a time, and before anything that depends on them */
let hold_ = 0,
  saving = Promise.resolve();
function later(r) {
  r.dirty = (r.dirty || 0) + 1;
  clearTimeout(hold_);
  hold_ = setTimeout(flush, 700);
}
const put = (r, more, extra) => api('PUT', `/${r.id}/draft`, { draft: r.draft, reviewed: r.reviewed, ...more }, extra);
function flush() {
  clearTimeout(hold_);
  saving = saving.then(async () => {
    for (const r of S.runs.filter((x) => x.dirty)) {
      const n = r.dirty,
        x = await put(r);
      if (x.run) {
        r.ver = x.run.ver;
        if (r.dirty === n) r.dirty = 0;
        if (S.unsaved) {
          S.unsaved = 0;
          render();
        }
      } else {
        S.unsaved = 1;
        render();
      }
    }
  });
  return saving;
}
addEventListener('pagehide', () => {
  keep();
  for (const r of S.runs.filter((x) => x.dirty)) put(r, {}, { keepalive: true });
});
addEventListener('online', () => {
  flush();
  if (S.load === 'fail') boot();
});
/* Loads this browser's runs. Anything still running carries on from its last saved stage. */
async function boot() {
  S.load = 'wait';
  render();
  const x = await api('GET', '');
  if (x.error) S.load = 'fail';
  else {
    S.load = 'ok';
    S.ready = x.ready !== false;
    S.left = x.left ?? null;
    try {
      S.queue = (JSON.parse(sessionStorage.getItem(QK)) || []).map((q) => (q.st === 'start' ? { ...q, st: 'wait' } : q));
    } catch {}
    for (const r of [...x.runs].reverse()) merge(r);
    S.runs.sort((a, b) => b.created - a.created);
    if (S.view === 'run' && !run()) S.view = S.runs.length ? 'history' : 'new';
    else if (S.view === 'run' && run()) {
      const t = S.tab;
      show(run());
      if (run().draft) S.tab = t;
    }
    for (const r of S.runs.filter(live)) drive(r.id);
    pump();
  }
  render();
}
