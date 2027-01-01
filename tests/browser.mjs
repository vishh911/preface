// Behaviour in a real browser against the local Worker and stand-in services.
//   node tests/browser.mjs <part> [chromium|firefox|webkit]
import { chromium, firefox, webkit } from 'playwright';
const [part, engine = 'chromium'] = process.argv.slice(2), U = 'http://127.0.0.1:8790/';
const OFFER = 'We test how AI assistants handle ambiguous requests before release.', DOCK = 'We schedule warehouse loading docks for carriers.';
const tag = Math.random().toString(36).slice(2, 6), END = process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End';
let passed = 0, failed = 0;
const ok = (good, what) => { if (good) passed++; else { failed++; console.log('FAIL', `[${part} ${engine}]`, what); } };
const browser = await { chromium, firefox, webkit }[engine].launch();
async function open(w = 1440, h = 900, o = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', colorScheme: 'light', ...(engine === 'chromium' ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}), ...o });
  const p = await c.newPage();
  p.bad = [];
  p.setDefaultTimeout(7000);
  p.on('pageerror', (e) => p.bad.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/status of (4|5)|ERR_INTERNET|ERR_FAILED|Load failed|NetworkError|access control/.test(m.text()) && !(p.cut && /internal error/.test(m.text())) && p.bad.push(m.text()));
  p.on('request', (r) => !r.url().startsWith(U) && !/^(data|blob|about)/.test(r.url()) && p.bad.push('outside ' + r.url()));
  await p.goto(U);
  await p.waitForFunction(() => S.load === 'ok');
  p.text = (s = '#app') => p.$eval(s, (e) => e.innerText);
  p.hit = async (k) => { await p.click(`#app [data-fk="${k}"]`); await p.waitForTimeout(30); };
  p.has = async (s) => !!(await p.$('#app ' + s));
  p.fillin = async (co, more = {}) => { for (const [k, v] of Object.entries({ name: 'Dana Reyes', company: `${co} ${tag}${w}${engine[0]}`, offer: OFFER, ...more })) await p.fill('#f-' + k, v); };
  p.done = (st = 'review') => p.waitForFunction((s) => S.view === 'run' && run()?.status === s, st, { timeout: 15000 }).then(() => p.waitForTimeout(40));
  p.go = async (co, more, st) => { await p.click('#app .nv[data-act=new]'); await p.fillin(co, more); await p.hit('go'); await p.done(st); };
  p.body = () => p.evaluate(() => run().draft.body);
  p.editor = async () => { if (!(await p.$('#body'))) await p.hit('edit:'); await p.focus('#body'); };
  p.pick = (a, z) => p.$eval('#body', (e, [a, z]) => { const i = e.value.indexOf(a), j = z ? e.value.indexOf(z) + z.length : i + a.length; e.setSelectionRange(i, j); }, [a, z]);
  return p;
}
const end = async (p, at = '') => { ok(!p.bad.length, at + 'no page errors: ' + p.bad.slice(0, 3)); await p.context().close(); };
const PARTS = {
  async form() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`;
      ok(!/Khilan|Shashank|RAY|Rize|Razorpay/.test(await p.text('.ov')) && /Your prospect/.test(await p.text('.pl1')) && /What you sell/.test(await p.text('.pl2')), at('opens neutral'));
      ok((await p.$$('#app .ex')).length === 3 && !(await p.$$('#app .ex[aria-pressed=true]')).length, at('one example picker, none chosen'));
      for (const k of ['name', 'company', 'title', 'domain', 'offer']) ok((await p.inputValue('#f-' + k)) === '', at(k + ' starts empty'));
      await p.hit('go');
      ok(/Enter the prospect’s name/.test(await p.text()) && (await p.evaluate(() => document.activeElement.id)) === 'f-name', at('errors, focus on first'));
      await p.fill('#f-name', 'Priya Nair');
      ok(/Priya Nair/.test(await p.text('.pl1')) && !/Fits both/.test(await p.text('.ov')) && /Nothing checked yet/.test(await p.text('.ov')), at('typed name shows no verdict'));
      await p.fill('#f-offer', 'Payroll software for shops');
      await p.hit('load:shashank');
      ok((await p.inputValue('#f-name')) === 'Shashank Kumar' && (await p.$$('#app .ex[aria-pressed=true]')).length === 1 && /Shashank/.test(await p.text('.pl1')) && /Rize/.test(await p.text('.ov')), at('example fills form and drawing'));
      await p.hit('load:khilan');
      ok(/Khilan/.test(await p.text('.pl1')) && !/Shashank/.test(await p.text('.pl1')), at('switching examples updates both'));
      await p.hit('unload:');
      ok((await p.inputValue('#f-name')) === 'Priya Nair' && (await p.inputValue('#f-offer')) === 'Payroll software for shops', at('undo brings back my details'));
      await p.hit('load:khilan');
      await p.fill('#f-offer', DOCK);
      ok(!/RAY|Fits both/.test(await p.text('.ov')) && !(await p.$$('#app .ex[aria-pressed=true]')).length, at('changing the offer removes the match at once'));
      await p.hit('load:khilan');
      await p.fill('#f-name', 'New Person');
      await p.fill('#f-company', 'Other Co');
      await p.focus('#f-offer');
      await p.waitForTimeout(40);
      ok((await p.inputValue('#f-title')) === '' && (await p.inputValue('#f-domain')) === '', at('a new person drops the sample role and domain'));
      await p.hit('load:khilan');
      await p.fill('#f-title', 'My own title');
      await p.fill('#f-name', 'New Person');
      await p.focus('#f-offer');
      await p.waitForTimeout(40);
      ok((await p.inputValue('#f-title')) === 'My own title', at('a title I typed is kept'));
      await p.hit('load:conflict');
      ok(/research stops here/.test(await p.text('.ov')) && !/Fits both/.test(await p.text('.ov')), at('outdated title example'));
      await p.hit('wipe:');
      await p.fill('#f-name', 'Half Finished');
      await p.click('#app [data-act=history]');
      await p.hit('theme');
      await p.click('#app .nv[data-act=new]');
      ok((await p.inputValue('#f-name')) === 'Half Finished', at('History and theme keep unfinished work'));
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok');
      ok((await p.inputValue('#f-name')) === 'Half Finished' && (await p.evaluate(() => S.dark)), at('refresh keeps the form and theme'));
      await p.fill('#f-domain', 'not a site');
      await p.fill('#f-company', 'X1');
      await p.fill('#f-offer', OFFER);
      await p.hit('go');
      await p.waitForTimeout(200);
      ok(/website like company.com/.test(await p.text()) && (await p.evaluate(() => S.runs.length)) === 0, at('bad domain explained'));
      await end(p, at(''));
    }
  },
  async draft() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`;
      await p.fillin('Twofit');
      await p.hit('go');
      await p.waitForFunction(() => S.view === 'run');
      ok(/Now/.test(await p.text()) && /Next/.test(await p.text()) && !/Fits both/.test(await p.text('.iso')), at('live run shows no verdict early'));
      await p.done();
      const orig = await p.body();
      if (!(await p.has('.psg'))) await p.click('#app .ref');
      ok((await p.has('.psg')) && (await p.has('.cl.fact.on')) && /Why it matters to Dana/.test(await p.text()), at('sentence and passage linked'));
      ok(await p.$eval('#app .psg .lnk', (e) => /^https:/.test(e.href) && e.rel.includes('noopener')), at('original source link'));
      if (w > 860) ok(await p.$eval('#app .lead path', (e) => e.getAttribute('d').startsWith('M')), at('leader line drawn'));
      await p.focus('#app .ref');
      await p.keyboard.press('Escape');
      ok(!(await p.has('.psg')) && (await p.evaluate(() => document.activeElement.classList.contains('ref'))), at('Escape closes, focus stays'));
      await p.keyboard.press('Enter');
      ok(await p.has('.psg'), at('Enter opens'));
      await p.click('#app .q');
      ok(await p.has('.cl.fl'), at('passage points to its sentence'));
      if (engine === 'chromium') {
        await p.hit('copy:');
        await p.waitForTimeout(60);
        ok((await p.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '') === (await p.evaluate(() => run().draft.subject)) + '\n\n' + orig, at('copies only subject and body'));
      }
      await p.hit('rev:');
      await p.waitForFunction(() => run().reviewed);
      ok(/Reviewed by you/.test(await p.text()), at('reviewed'));
      await p.editor();
      await p.keyboard.press(END);
      await p.keyboard.type('\n\nAnna, Juno tester');
      ok(!(await p.evaluate(() => run().reviewed)) && (await p.has('.ref:not(.bad)')) && (await p.evaluate(() => document.activeElement.id)) === 'body', at('editing clears review, keeps link and focus'));
      await p.pick('can ask Juno');
      await p.keyboard.type('cannot ask Juno');
      ok((await p.has('.ref.bad')) && /Check wording/.test(await p.text()), at('changed claim loses its source'));
      await p.hit('restore:');
      ok((await p.body()) === orig + '\n\nAnna, Juno tester' && (await p.has('.ref:not(.bad)')), at('restore touches only the sentence'));
      // a note above, then a deleted claim
      await p.editor();
      await p.$eval('#body', (e) => e.setSelectionRange(0, 0));
      await p.keyboard.type('NOTE\n\n');
      ok(await p.has('.ref:not(.bad)'), at('a note above keeps the link'));
      await p.pick('I saw that customers can ask Juno to cancel an order.');
      await p.keyboard.press('Backspace');
      ok(/Source removed/.test(await p.text()), at('deleted claim is explained'));
      const cut = await p.body();
      await p.hit('putback:');
      const back = await p.body();
      ok(back.replace('\n\nI saw that customers can ask Juno to cancel an order.', '') === cut && (await p.has('.ref:not(.bad)')), at('add back leaves all other text alone'));
      // pasted over several paragraphs: never overwritten
      await p.editor();
      await p.pick('I saw that', 'Anna, Juno tester');
      await p.evaluate(() => document.execCommand('insertText', false, 'My own line one.\n\nMy own line two.'));
      await p.waitForTimeout(40);
      if (await p.has('[data-fk="restore:"]')) ok(false, at('unclear place must not offer a replace'));
      await p.hit('putback:');
      ok((await p.body()).includes('My own line one.\n\nMy own line two.') && (await p.has('.ref:not(.bad)')), at('pasted text survives'));
      // blank drafts
      await p.fill('#subject', '   ');
      await p.hit('rev:');
      ok(/Add a subject/.test(await p.text()) && !(await p.evaluate(() => run().reviewed)), at('blank subject can’t be reviewed'));
      await p.hit('copy:');
      ok(!/Email copied/.test(await p.text()), at('blank subject can’t be copied'));
      const long = 'A very long subject line that keeps going well past the edge of a small phone screen so it has to wrap';
      await p.fill('#subject', long);
      await p.waitForTimeout(60);
      ok(await p.$eval('#subject', (e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 2), at('long subject is fully visible'));
      // switch finding and undo
      const mine = await p.body(), other = await p.evaluate(() => run().findings.find((f) => f.st === 'fits' && f.id !== run().used).id), n = await p.evaluate(() => run().use.searches);
      await p.hit('open:' + other);
      await p.hit('redraft:' + other);
      await p.waitForFunction((id) => run().used === id && !S.work, other);
      ok(/When Juno should act/.test(await p.evaluate(() => run().draft.subject)) && (await p.evaluate(() => run().use.searches)) === n, at('rewrite moves everything, no search'));
      await p.hit('undo:');
      await p.waitForFunction((id) => run().used !== id && !S.work, other);
      ok((await p.body()) === mine && (await p.evaluate(() => run().draft.subject)) === long, at('undo restores my edits'));
      await p.waitForTimeout(900);
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok' && S.view === 'run');
      ok((await p.body()) === mine, at('edits survive refresh'));
      await p.hit('tab:research');
      await p.hit('stage:2');
      ok(/Repeat, grouped/.test(await p.text()), at('repeats shown'));
      await p.hit('stage:5');
      ok(/credits Omar Quill, not Dana/.test(await p.text()), at('why a finding was set aside'));
      await p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject() } }); });
      await p.hit('tab:draft');
      await p.hit('copy:');
      await p.waitForSelector('#manual');
      await p.hit('seltext:');
      ok(await p.evaluate(() => document.activeElement.id === 'manual' && document.activeElement.selectionEnd === document.activeElement.value.length) && !/Email copied/.test(await p.text()), at('blocked clipboard offers the text'));
      await end(p, at(''));
    }
  },
  async stops() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`;
      await p.go('Changed', { title: 'Head of Payments' }, 'confirm');
      ok(/lists Dana as Chief Product Officer/.test(await p.text()) && /Head of Payments/.test(await p.text('.ttl')) && (await p.$$('#app .ttl .lnk')).length === 2 && !(await p.has('#subject')), at('title conflict shows both sources'));
      await p.hit('usecur:');
      await p.done();
      ok(/Chief Product Officer/.test(await p.text('.sum')), at('accepted title continues'));
      await p.go('Docks', { offer: DOCK }, 'hold');
      ok(/Outreach on hold/.test(await p.text()) && /loading docks/.test(await p.text('section.stop')) && !(await p.has('[data-fk="copy:"]')) && !/Fits both/.test(await p.text('.iso')), at('hold explains the gap, no draft'));
      await p.hit('editoffer:x');
      ok(await p.evaluate(() => document.activeElement.id === 'f-offer' && document.activeElement.value.includes('docks')), at('edit offer'));
      await p.click('#app [data-act=torun]');
      ok(/Outreach on hold/.test(await p.text()), at('back to the run'));
      await p.hit('editoffer:x');
      await p.fill('#f-offer', OFFER);
      await p.hit('go');
      await p.done();
      ok((await p.evaluate(() => run().use.searches)) === 1, at('new offer reuses saved pages'));
      await p.go('Mystery', { name: 'D. Nobody' }, 'who');
      ok(/couldn’t confirm D\. Nobody/.test(await p.text()), at('identity unclear'));
      await p.hit('whogo');
      ok(/Enter a job title or company domain/.test(await p.text()), at('asks for a detail'));
      await p.fill('#w-title', 'Designer');
      await p.hit('whogo');
      await p.waitForFunction(() => run().p.title === 'Designer' && run().status === 'who');
      ok((await p.evaluate(() => S.runs.filter((r) => r.status === 'who').length)) === 2, at('checking again keeps the earlier run'));
      await p.go('Outage', {}, 'failed');
      ok(/Search didn’t finish/.test(await p.text('section.stop')) && !/hold|fits/i.test((await p.text('section.stop')).replace('whether a finding would fit', '')), at('failure is not a verdict'));
      await p.hit('retry:');
      await p.done();
      ok(true, at('retry after outage'));
      await p.go('Onepage');
      ok(/One page didn’t load/.test(await p.text()), at('missing page disclosed'));
      await p.click('#app [data-act=history]');
      const rows = await p.$$eval('#app tbody tr', (l) => l.map((e) => e.innerText));
      ok(rows.length === 7 && rows.some((r) => /On hold/.test(r)) && rows.some((r) => /Needs confirmation/.test(r)) && rows.some((r) => /Ready for review/.test(r)), at('History lists every outcome: ' + rows.length));
      const ids = await p.evaluate(() => [S.runs.find((r) => r.status === 'hold').id, S.runs.find((r) => r.status === 'review').id]);
      await p.evaluate(([a, b]) => { document.querySelector(`[data-fk="openrun:${a}"]`).click(); document.querySelector('[data-act=history]').click(); document.querySelector(`[data-fk="openrun:${b}"]`)?.click(); }, ids);
      await p.waitForTimeout(80);
      ok(await p.evaluate((b) => S.cur === b && document.querySelector('.sum h1').innerText === run().p.name && (document.querySelector('#body')?.value || document.querySelector('.rd').innerText).includes('Hi Dana'), ids[1]), at('fast row switching matches'));
      await p.click('#app [data-act=history]');
      await p.hit('clearask:');
      await p.hit('clearno:');
      ok((await p.evaluate(() => S.runs.length)) === 7, at('clear asks first'));
      await p.hit('clearask:');
      await p.hit('clearyes:');
      await p.waitForFunction(() => !S.runs.length);
      ok(/appear here after your first run/.test(await p.text()), at('history cleared'));
      await end(p, at(''));
    }
  },
  async recover() {
    const p = await open();
    await p.fillin('Refresh');
    await p.evaluate(() => { const b = document.querySelector('[data-fk=go]'); b.click(); b.click(); });
    await p.waitForFunction(() => S.view === 'run' && run().events.length > 2);
    ok((await p.evaluate(() => S.runs.length)) === 1, 'double click starts one run');
    await p.reload();
    await p.waitForFunction(() => S.load === 'ok');
    await p.done();
    ok((await p.evaluate(() => run().use.searches)) === 3 && (await p.evaluate(() => run().use.credits)) <= 4, 'refresh resumes without repeating searches');
    // leave while running, open another run, no crossover
    const first = await p.evaluate(() => S.cur);
    await p.click('#app .nv[data-act=new]');
    await p.fillin('Crossing', { name: 'Dana Reyes' });
    await p.hit('go');
    await p.waitForFunction((f) => S.cur !== f && S.view === 'run', first);
    await p.click('#app [data-act=history]');
    await p.hit('openrun:' + first);
    await p.waitForFunction(() => S.runs.every((r) => r.status === 'review'), null, { timeout: 15000 });
    ok((await p.evaluate(() => S.cur)) === first && /Refresh/.test(await p.text('.sum')), 'a background run never takes over the screen');
    await p.click('#app .nv[data-act=new]');
    await p.fillin('Halted');
    await p.hit('go');
    await p.waitForFunction(() => S.view === 'run' && run().p.company.startsWith('Halted'));
    await p.hit('halt:');
    await p.done('stopped');
    ok(/You stopped this research/.test(await p.text()), 'stop');
    await p.hit('retry:');
    await p.done();
    ok(true, 'continue after stop');
    p.cut = 1; // WebKit words a dropped connection differently
    await p.context().setOffline(true);
    await p.click('#app .nv[data-act=new]');
    await p.fillin('Offline');
    await p.hit('go');
    await p.waitForFunction(() => S.fail);
    ok(/couldn’t reach Preface/.test(await p.text()) && (await p.inputValue('#f-name')) === 'Dana Reyes', 'offline submit keeps details');
    await p.click('#app [data-act=history]');
    await p.hit('openrun:' + first);
    ok(/Refresh/.test(await p.text('.sum')), 'history still opens offline');
    await p.context().setOffline(false);
    const q = await open();
    ok((await q.evaluate(() => S.runs.length)) === 0, 'another visitor sees nothing');
    await end(q);
    await end(p);
  },
  async motion() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h, { reducedMotion: 'no-preference' }), at = (s) => `${w}: ${s}`, see = () => p.$eval('#app .iso.hero', (e) => e.scrollIntoView({ block: 'center' }));
      if (w < 860) { await p.waitForTimeout(800); ok((await p.evaluate(() => S.intro)) === 0, at('waits until on screen')); await see(); }
      const t = Date.now();
      await p.waitForFunction(() => S.intro === 99, null, { timeout: 9000 });
      ok(Date.now() - t < 5000, at('intro under 5 seconds'));
      await p.hit('load:khilan');
      if (w < 860) await see();
      await p.waitForTimeout(100);
      ok(await p.evaluate(() => S.intro === 99 && S.flow < 99), at('example settles'));
      const f = Date.now();
      await p.waitForFunction(() => S.flow === 99);
      ok(Date.now() - f < 2300, at('settles quickly'));
      await p.evaluate(() => { for (const k of ['shashank', 'khilan', 'shashank']) document.querySelector(`[data-fk="load:${k}"]`).click(); });
      await p.waitForTimeout(2600);
      ok(/experts review Rize/.test(await p.text('.ov')), at('fast switching ends on the last choice'));
      await p.hit('wipe:').catch(() => {});
      await p.$eval('#app [data-fk="heroplay:"]', (e) => e.click());
      await p.waitForTimeout(120);
      ok((await p.evaluate(() => S.intro)) < 99, at('replay'));
      await p.fill('#f-name', 'P');
      ok((await p.evaluate(() => S.intro)) === 99, at('typing ends the animation'));
      await end(p, at(''));
    }
  },
};
await PARTS[part]();
console.log(`${part} ${engine}: ${passed} passed, ${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
