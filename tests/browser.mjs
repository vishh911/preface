// Behaviour in a real browser against the local Worker and stand-in services.
//   node tests/browser.mjs <part> [chromium|firefox|webkit]
import { chromium, firefox, webkit } from 'playwright';
import { deflateRawSync } from 'node:zlib';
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
  p.nav = async (k) => { if (!(await p.isVisible(`#app .nv[data-act=${k}]`))) await p.click('#app .mn'); await p.click(`#app .nv[data-act=${k}]`); await p.waitForTimeout(30); };
  p.hit = async (k) => { if (k.startsWith('load:') && !(await p.$('#app .exl'))) await p.click('#app .exb'); await p.click(`#app [data-fk="${k}"]`); await p.waitForTimeout(30); };
  p.has = async (s) => !!(await p.$('#app ' + s));
  p.fillin = async (co, more = {}) => { for (const [k, v] of Object.entries({ name: 'Dana Reyes', company: `${co} ${tag}${w}${engine[0]}`, offer: OFFER, ...more })) await p.fill('#f-' + k, v); };
  p.done = (st = 'review') => p.waitForFunction((s) => S.view === 'run' && run()?.status === s, st, { timeout: 15000 }).then(() => p.waitForTimeout(40));
  p.go = async (co, more, st) => { await p.nav('new'); await p.fillin(co, more); await p.hit('go'); await p.done(st); };
  p.body = () => p.evaluate(() => run().draft.body);
  p.editor = async () => { if (!(await p.$('#body'))) await p.hit('edit:'); await p.focus('#body'); };
  p.pick = (a, z) => p.$eval('#body', (e, [a, z]) => { const i = e.value.indexOf(a), j = z ? e.value.indexOf(z) + z.length : i + a.length; e.setSelectionRange(i, j); }, [a, z]);
  return p;
}
const end = async (p, at = '') => { ok(!p.bad.length, at + 'no page errors: ' + p.bad.slice(0, 3)); await p.context().close(); };
/* A small .xlsx, written the way Excel does: shared strings, a skipped cell, and a zip with a central directory */
function xlsx(rows) {
  const ss = [...new Set(rows.flat().filter(Boolean))], files = {
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leads" sheetId="1" r:id="rId7"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId7" Target="worksheets/sheet3.xml"/></Relationships>',
    'xl/sharedStrings.xml': `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${ss.map((t) => `<si><r><t>${t.slice(0, 2)}</t></r><r><t>${t.slice(2)}</t></r></si>`).join('')}</sst>`,
    'xl/worksheets/sheet3.xml': `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((t, x) => (t ? `<c r="${'ABCDEF'[x]}${y + 1}" t="s"><v>${ss.indexOf(t)}</v></c>` : '')).join('')}</row>`).join('')}</sheetData></worksheet>`,
  };
  const parts = [], dir = []; let at = 0;
  for (const [n, t] of Object.entries(files)) {
    const raw = Buffer.from(t), z = deflateRawSync(raw), nb = Buffer.from(n), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nb.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, nb, z); dir.push(c, nb); at += 30 + nb.length + z.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(4, 8); e.writeUInt16LE(4, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
const PARTS = {
  async many() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`, file = (name, buffer) => p.setInputFiles('#im-file', { name, mimeType: 'text/csv', buffer: Buffer.from(buffer) }).then(() => p.waitForFunction(() => S.im && !S.im.busy)).then(() => p.waitForTimeout(30)), co = (x) => `${x} ${tag}${w}${engine[0]}`;
      await p.nav('next');
      ok((await p.$$('#app .ig em')).length === 9 && (await p.$$eval('#app .ig em', (l) => l.filter((e) => e.textContent === 'Planned').length)) === 8 && /not connected yet/.test(await p.text('.nk')), at('every unbuilt connection says Planned'));
      for (const [v, n] of [['pre', 1], ['now', 1], ['plan', 8]]) { await p.hit('nf:' + v); await p.waitForTimeout(450); ok((await p.$$eval('#app .ig :is(section > ul > li, .hub, .lp p)', (l) => l.filter((e) => e.checkVisibility() && getComputedStyle(e).opacity === '1').length)) === n && (await p.getAttribute(`[data-fk="nf:${v}"]`, 'aria-pressed')) === 'true', at('status button shows only its boxes: ' + v)); }
      await p.hit('nf:plan');
      await p.hit('import:n');
      ok(/Working preview/.test(await p.text('.im')) && /#import$/.test(p.url()), at('import opens from What’s next'));
      await file('bad.pdf', 'x');
      ok(/Use a CSV or \.xlsx file/.test(await p.text('.im')), at('wrong file type explained'));
      await file('broken.xlsx', 'not a zip');
      ok(/couldn’t read this file/.test(await p.text('.im')), at('damaged Excel file explained'));
      await file('empty.csv', 'Name,Company\n');
      ok(/no rows/.test(await p.text('.im')), at('empty file explained'));
      await file('odd.csv', 'Who;Where\nDana Reyes;Acme\n');
      ok(/couldn’t tell which columns/.test(await p.text('.im')) && !(await p.evaluate(() => S.im.list.some((x) => x.on))), at('unknown columns are asked about'));
      await p.selectOption('#app [data-map=name]', '0'); await p.selectOption('#app [data-map=company]', '1');
      ok(/1 of 1 rows can be used/.test(await p.text('.im')), at('choosing columns fixes it'));
      await file('list.csv', '\uFEFFFirst Name,Last Name,Company Name,Job Title,Website\r\n' + [`Dana,Reyes,"${co('Listone')}",,`, `,,Nobody Ltd,,`, `Dana,Reyes,${co('Listtwo')},Head of Payments,`, `dana,reyes,${co('LISTTWO')},,`, `Dana,Reyes,"Quote ""Q"", Inc",,https://www.site.com/about`, `Dana,Reyes,NoSite,,not a site`, '<img src=x onerror=alert(1)>,X,Evil,,', ...[1, 2, 3].map((i) => `Dana,Reyes,Extra${i},,`)].join('\r\n'));
      const l = await p.evaluate(() => S.im.list.map((x) => [x.p.name, x.p.company, x.p.domain, x.bad, x.on]));
      ok(l.length === 10 && l[1][3] === 'No name' && l[3][3] === 'Repeated in the file' && l[4][1] === 'Quote "Q", Inc' && l[4][2] === 'site.com' && /Website/.test(l[5][3]), at('rows read and checked'));
      ok(l.filter((x) => x[4]).length === 5 && (await p.$$('#app [data-row]:not([disabled])')).length === 5 && !(await p.has('.im img')), at('five at most, and a cell is never treated as HTML'));
      for (const i of [4, 6, 7]) await p.click(`#app [data-fk="row-${i}"]`);
      await p.hit('imgo:');
      ok(/Enter what you sell/.test(await p.text('.im')) && !(await p.evaluate(() => S.runs.length)), at('needs an offer first'));
      await p.fill('#f-offer', OFFER);
      await p.hit('imgo:');
      ok((await p.evaluate(() => S.view)) === 'history' && (await p.has('.qu')), at('list shows who is waiting'));
      await p.waitForFunction(() => S.runs.length === 2 && !S.queue.length && S.runs.every((r) => !live(r)), null, { timeout: 25000 });
      ok((await p.evaluate(() => S.runs.map((r) => r.status).sort().join())) === 'confirm,review' || (await p.evaluate(() => S.runs.map((r) => r.status).join())) === 'review,review', at('each prospect gets their own outcome: ' + (await p.evaluate(() => S.runs.map((r) => r.status).join()))));
      await p.evaluate(() => ACT.import()); await p.evaluate(() => render());
      await p.setInputFiles('#im-file', { name: 'Leads.xlsx', mimeType: 'application/octet-stream', buffer: xlsx([['Company', 'Notes', 'Contact Name', 'Role'], [co('Listone'), '', 'Dana Reyes', ''], [co('Listthree'), 'note', 'Dana Reyes', ''], [co('Listfour'), '', 'Dana Reyes', '']]) });
      await p.waitForFunction(() => S.im && !S.im.busy); await p.waitForTimeout(30);
      const x = await p.evaluate(() => S.im.list?.map((x) => [x.p.name, x.p.company, x.note, x.on]));
      ok(x?.length === 3 && x[1][0] === 'Dana Reyes' && x[1][1].startsWith('Listthree') && /Already/.test(x[0][2]) && !x[0][3] && x[2][3], at('Excel file read, earlier prospects left unticked: ' + JSON.stringify(x)));
      await p.fill('#f-offer', OFFER);
      await p.hit('imgo:');
      await p.click('#app [data-act=qdrop]');
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok' && S.runs.length === 3 && !S.queue.length && S.runs.every((r) => !live(r)), null, { timeout: 25000 });
      ok(await p.evaluate(() => !S.runs.some((r) => r.p.company.startsWith('Listfour'))), at('a removed prospect never runs, and a refresh keeps the rest going'));
      // Moving between results
      await p.nav('history');
      await p.click('#app tbody .hb');
      const one = await p.evaluate(() => S.cur);
      await p.hit('sw-n');
      const two = await p.evaluate(() => S.cur);
      ok(two !== one && /2 of 3/.test(await p.text('.sw')) && (await p.evaluate(() => document.querySelector('.sum p').innerText.includes(run().p.company))), at('Next opens the next result'));
      await p.selectOption('#app [data-go]', one);
      await p.waitForTimeout(40);
      ok((await p.evaluate(() => S.cur)) === one, at('the switcher opens the chosen result'));
      const [d] = await Promise.all([p.waitForEvent('download'), p.hit('backlist:').then(() => p.hit('export:'))]), text = await (await import('node:fs/promises')).readFile(await d.path(), 'utf8');
      ok(text.split('\r\n').length >= 4 && /Order cancellations/.test(text) && text.includes('https://'), at('results download as CSV'));
      ok((await p.evaluate(() => csv([['=1+1', '+a', 'ok "q"']]))) === ["'=1+1", "'+a", 'ok ""q""'].map((c) => '"' + c + '"').join(','), at('a formula in the download stays text'));
      // A second search started while one runs waits its turn
      await p.nav('new'); await p.fillin('Firstup'); await p.hit('go'); await p.waitForFunction(() => S.view === 'run');
      await p.nav('new'); await p.fillin('Secondup'); await p.hit('go');
      await p.waitForFunction(() => S.runs.length === 5 && S.runs.every((r) => !live(r)), null, { timeout: 25000 });
      ok(true, at('new research during a run waits, then runs'));
      // The path reported in review: research again, skip to the result, stop, continue, leave and return
      await p.click('#app tbody .hb');
      await p.hit('again:');
      await p.waitForFunction(() => S.view === 'run' && live(run()));
      if (await p.has('[data-act=skip]')) await p.click('#app [data-act=skip]');
      const mine = await p.evaluate(() => S.cur);
      await p.click('#app [data-act=halt]');
      await p.waitForFunction(() => !live(run()) && !S.work);
      const st = await p.evaluate(() => run().status);
      if (st === 'stopped') { ok(/You stopped this research/.test(await p.text()), at('stopped')); await p.hit('retry:'); }
      await p.nav('how');
      await p.nav('history');
      await p.hit('openrun:' + mine);
      await p.done();
      ok((await p.evaluate(() => S.cur)) === mine && /Hi Dana/.test(await p.evaluate(() => run().draft.body)) && (await p.$$('#app .bf li')).length === 4, at('again, stop, continue, leave and return ends on the same result'));
      await end(p, at(''));
    }
  },
  async helper() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`, sent = [];
      p.on('request', (r) => /\/ask$/.test(r.url()) && sent.push(r.url()));
      const type = async (q) => { await p.fill('#t-q', q); await p.hit('t-go'); await p.waitForFunction(() => !talk(about()).busy); await p.waitForTimeout(30); };
      for (const v of ['new', 'how', 'next', 'history']) { await p.nav(v); if (!(await p.has('.as'))) await p.hit('askb'); ok((await p.$$('#app .fq button')).length === 7 && !/About this research/.test(await p.text('.as')), at('opens on ' + v)); }
      ok(await p.evaluate(() => document.querySelector('.scr').scrollWidth <= document.querySelector('.scr').clientWidth), at('the page still fits beside it'));
      await type('what is technographic fit?');
      ok(/technology a company uses/.test(await p.text('.tkl article')) && !sent.length, at('technographic fit is answered with no call'));
      await type('does it link up with hubspot');
      ok(/Not yet/.test(await p.text('.tkl article')) && !sent.length, at('planned connections are not claimed'));
      await type('Juno please');
      ok(sent.length === 1 && /Juno|don’t have an answer/.test(await p.text('.tkl article')), at('an unusual question goes to the server once'));
      await type('tell me about the weather');
      ok(/don’t have an answer/.test(await p.text('.tkl article')), at('says when it doesn’t know'));
      await p.focus('#t-q'); await p.keyboard.press('Escape'); await p.waitForTimeout(40);
      ok(!(await p.has('.as')) && (await p.evaluate(() => document.activeElement.id)) === 'askb', at('Escape closes it and returns focus'));
      await end(p, at(''));
    }
  },
  async target() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`, rules = () => p.$$eval('#app .rl li', (l) => l.map((e) => `${e.querySelector('select').value}:${e.querySelector('span').innerText}`));
      ok(!(await p.has('#f-needs')), at('targeting starts closed'));
      await p.fillin('Banned');
      await p.hit('refine');
      await p.fill('#f-ideal', 'Online shops');
      await p.fill('#f-roles', 'Heads of finance');
      await p.fill('#f-needs', 'Must sell online\n- Exclude anyone with a returns desk\nType\tValue\nRegion\tEurope\tMust have\nWe are Acme Labs');
      ok((await rules()).join('|') === 'prefer:Online shops|must:Must sell online|exclude:Exclude anyone with a returns desk|must:Region: Europe|note:We are Acme Labs', at('rules sorted: ' + (await rules()).join('|')));
      await p.selectOption('#app [data-kind="Region: Europe"]', 'prefer');
      ok((await rules()).includes('prefer:Region: Europe'), at('a wrong guess can be corrected'));
      await p.fill('#f-needs', (await p.inputValue('#f-needs')) + '\nExclude online shops');
      await p.hit('go');
      ok(/opposite things/.test(await p.text('#e-needs')) && (await p.evaluate(() => S.runs.length)) === 0, at('contradicting rules are asked about first'));
      await p.fill('#f-needs', 'Must sell online\nExclude anyone with a returns desk\nRegion\tEurope\tMust have\nWe are Acme Labs');
      await p.check('#app [data-mem]');
      await p.hit('go');
      await p.done('hold');
      ok(/exclusion applies/i.test(await p.text('section.stop')) && /Edit targeting/.test(await p.text('section.stop')) && !(await p.has('#subject')), at('an exclusion stops the draft'));
      ok(/Tier 3/.test(await p.text('.w3')) && /Works in a different area/.test(await p.text('.w3')), at('company and person are judged separately'));
      await p.hit('exp:co');
      ok(/Exclusion applies/.test(await p.text('.w3')) && /Supported/.test(await p.text('.w3')) && /Uncertain/.test(await p.text('.w3')) && (await p.$$('#app .cr .lnk')).length > 1, at('each rule shows its evidence'));
      const kept = await p.evaluate(() => localStorage.getItem('preface-seller'));
      ok(/Acme Labs/.test(kept) && !/Dana|Banned/.test(kept), at('only seller details are remembered'));
      await p.hit('editicp:x');
      ok((await rules()).includes('prefer:Region: Europe') && (await p.inputValue('#f-name')) === 'Dana Reyes', at('editing brings the rules back as corrected'));
      await p.selectOption('#app [data-kind^="Exclude anyone"]', 'skip');
      await p.hit('go');
      await p.done();
      ok(/Tier 2|Tier 1/.test(await p.text('.w3')) && (await p.evaluate(() => run().use.searches)) === 1, at('new targeting gives a new verdict from saved pages'));
      ok(/Why this company\?/.test(await p.text('.w3')) && /Why this person\?/.test(await p.text('.w3')) && /Why now\?/.test(await p.text('.w3')) && /weeks ago|days ago/.test(await p.text('.w3')), at('three questions answered'));
      await p.hit('exp:ot');
      ok(/credits Omar Quill, not Dana/.test(await p.text('.w3')), at('rejected findings are beside the decision'));
      await p.nav('new');
      ok((await p.inputValue('#f-offer')) === OFFER && (await p.inputValue('#f-name')) === '' && /saved seller details/.test(await p.text('.of')), at('remembered offer, blank prospect'));
      await p.hit('load:shashank');
      ok((await p.inputValue('#f-offer')).includes('confirmations'), at('example loaded'));
      await p.hit('wipe:');
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok');
      ok(/Acme Labs/.test(await p.evaluate(() => localStorage.getItem('preface-seller'))), at('an example never overwrites saved details'));
      await p.hit('memclear:');
      ok((await p.evaluate(() => localStorage.getItem('preface-seller'))) === null, at('saved details can be cleared'));
      await p.go('Changed', { title: 'Head of Payments' }, 'confirm');
      await p.nav('needs');
      const t = await p.text('.hi');
      ok(/Review draft/.test(t) && /Confirm title/.test(t) && !/On hold/.test(await p.text('tbody')) && (await p.$$('#app tbody tr')).length === 2, at('Needs review separates drafts from confirmations'));
      await p.nav('history');
      await p.fill('#app [data-hist=hq]', 'changed');
      ok((await p.$$('#app tbody tr')).length === 1 && /1 of 3 runs/.test(await p.text('.hb0')) && (await p.evaluate(() => document.activeElement.dataset.hist)) === 'hq', at('search filters and keeps focus'));
      await p.fill('#app [data-hist=hq]', '');
      await p.selectOption('#app [data-hist=ht]', '3');
      ok((await p.$$('#app tbody tr')).length === 1 && /Tier 3/.test(await p.text('tbody')), at('tier filter'));
      await p.selectOption('#app [data-hist=ho]', 'done');
      ok(/No research matches/.test(await p.text('.hi')), at('empty result explained'));
      await p.hit('hclear:');
      ok((await p.$$('#app tbody tr')).length === 3 && /3 runs, 2 prospects/.test(await p.text('.hb0')), at('counts come from saved runs: ' + (await p.text('.hb0 .hint'))));
      await p.nav('how');
      for (const [k, re] of [['conflict', /drafting pauses/], ['shashank', /quotes a colleague/], ['dock', /on hold/]]) { await p.hit('case:' + k); ok(re.test(await p.text('.fx')) && /Illustration/.test(await p.text('.hwd')) && (await p.$$('#app .fl .hit')).length === 1, at('how it works: ' + k)); }
      await p.hit('fstep:2');
      ok(/five public pages/.test(await p.text('.fx')), at('a step explains itself'));
      await p.hit('tryit:dock');
      ok(/warehouse/.test(await p.inputValue('#f-offer')) && /outreach is on hold/.test(await p.text('.ov')), at('try an example from How it works'));
      await end(p, at(''));
    }
  },
  async form() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`;
      ok(!/Khilan|Shashank|RAY|Rize|Razorpay/.test(await p.text('.ov')) && /Your prospect/.test(await p.text('.pl1')) && /What you sell/.test(await p.text('.pl2')), at('opens neutral'));
      ok((await p.$$('#app .exb')).length === 1 && !(await p.has('.ex')), at('one example picker, closed'));
      await p.hit('exs');
      ok((await p.$$('#app .ex')).length === 4 && !(await p.$$('#app .ex[aria-pressed=true]')).length, at('four examples, none chosen'));
      await p.keyboard.press('Escape');
      ok(!(await p.has('.ex')) && (await p.evaluate(() => document.activeElement.dataset.fk)) === 'exs', at('Escape closes the picker'));
      for (const k of ['name', 'company', 'title', 'domain', 'offer']) ok((await p.inputValue('#f-' + k)) === '', at(k + ' starts empty'));
      await p.hit('go');
      ok(/Enter the prospect’s name/.test(await p.text()) && (await p.evaluate(() => document.activeElement.id)) === 'f-name', at('errors, focus on first'));
      await p.fill('#f-name', 'Priya Nair');
      ok(/Priya Nair/.test(await p.text('.pl1')) && !/Fits both/.test(await p.text('.ov')) && /Nothing checked yet/.test(await p.text('.ov')), at('typed name shows no verdict'));
      await p.fill('#f-offer', 'Payroll software for shops');
      await p.hit('load:shashank');
      ok((await p.inputValue('#f-name')) === 'Shashank Kumar' && /Example: Shashank/.test(await p.text('.exb')) && /Shashank/.test(await p.text('.pl1')) && /Rize/.test(await p.text('.ov')), at('example fills form and drawing'));
      await p.hit('load:khilan');
      ok(/Khilan/.test(await p.text('.pl1')) && !/Shashank/.test(await p.text('.pl1')), at('switching examples updates both'));
      await p.hit('unload:');
      ok((await p.inputValue('#f-name')) === 'Priya Nair' && (await p.inputValue('#f-offer')) === 'Payroll software for shops', at('undo brings back my details'));
      await p.hit('load:khilan');
      await p.fill('#f-offer', DOCK);
      ok(!/RAY|Fits both/.test(await p.text('.ov')) && /Try an example/.test(await p.text('.exb')), at('changing the offer removes the match at once'));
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
      await p.nav('history');
      await p.hit('theme');
      await p.nav('new');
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
        await p.evaluate(() => { window.__o = []; window.open = (...a) => { window.__o.push(a); return null; }; });
        await p.hit('gmail:');
        const gm = await p.evaluate(() => { const u = new URL(window.__o[0][0]), d = run().draft; return { host: u.hostname, to: u.searchParams.get('to'), su: u.searchParams.get('su') === d.subject.trim(), body: u.searchParams.get('body').replace(/\r\n/g, '\n') === d.body.trim(), safe: /noopener/.test(window.__o[0][2]) }; });
        ok(gm.host === 'mail.google.com' && gm.to === null && gm.su && gm.body && gm.safe, 'Gmail opens with the current subject and body, and no address');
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
      await p.nav('history');
      await p.click('#app tbody .hb');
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
      await p.nav('history');
      const rows = await p.$$eval('#app tbody tr', (l) => l.map((e) => e.innerText));
      ok(rows.length === 7 && rows.some((r) => /On hold/.test(r)) && rows.some((r) => /Needs confirmation/.test(r)) && rows.some((r) => /Ready for review/.test(r)), at('History lists every outcome: ' + rows.length));
      const ids = await p.evaluate(() => [S.runs.find((r) => r.status === 'hold').id, S.runs.find((r) => r.status === 'review').id]);
      await p.evaluate(([a, b]) => { document.querySelector(`[data-fk="openrun:${a}"]`).click(); document.querySelector('[data-act=history]').click(); document.querySelector(`[data-fk="openrun:${b}"]`)?.click(); }, ids);
      await p.waitForTimeout(80);
      ok(await p.evaluate((b) => S.cur === b && document.querySelector('.sum h1').innerText === run().p.name && (document.querySelector('#body')?.value || document.querySelector('.rd').innerText).includes('Hi Dana'), ids[1]), at('fast row switching matches'));
      await p.nav('history');
      await p.hit('clearask:');
      await p.hit('clearno:');
      ok((await p.evaluate(() => S.runs.length)) === 7, at('clear asks first'));
      await p.hit('clearask:');
      await p.hit('clearyes:');
      await p.waitForFunction(() => !S.runs.length);
      ok(/Everyone you research appears here/.test(await p.text()), at('history cleared'));
      for (const [v, t, say] of [['needs', 'Needs review', /Nothing needs your review/], ['history', 'All research', /Everyone you research appears here/]]) {
        await p.nav(v);
        ok((await p.text('h1')).trim() === t && say.test(await p.text('main')) && (await p.$$eval('#app .nv[aria-current]', (l) => l.map((e) => e.dataset.act).join())) === v, at('empty tab has its own page: ' + t));
      }
      await end(p, at(''));
    }
  },
  async ask() {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(w, h), at = (s) => `${w}: ${s}`, log = () => p.text('.tkl'), sent = [];
      p.on('request', (r) => /\/ask$/.test(r.url()) && sent.push(r.url()));
      const type = async (q) => { await p.fill('#t-q', q); await p.hit('t-go'); await p.waitForFunction(() => !talk(run()).busy && (talk(run()).err || !talk(run()).q)); await p.waitForTimeout(30); };
      await p.go('Talky');
      ok(!(await p.has('#t-q')), at('closed until asked for'));
      await p.hit('askb');
      const asked = await p.$$eval('#app .tkc:not(.fq) button', (l) => l.map((e) => e.innerText));
      ok(asked.length === 9 && !asked.includes('Why is there no draft?'), at('questions fit the outcome: ' + asked.length));
      for (const q of asked) { await p.click(`#app .tkc button:text-is("${q}")`); ok((await p.text('.tkl article h4')) === q && (await p.text('.tkl article')).length > q.length + 25, at('answers ' + q)); }
      ok((await p.$$('#app .tkl article')).length === 6 && !sent.length, at('suggested questions make no call, six kept'));
      await p.click('#app .tkc button:text-is("What supports the opening?")');
      ok(/Juno will do it straight away/.test(await p.text('.tkl article')) && /^https:/.test(await p.getAttribute('#app .tkl article a', 'href')), at('opening answer quotes and links the page'));
      await type('why was the other finding rejected?');
      ok(/credits Omar Quill, not Dana/.test(await p.text('.tkl article')) && !sent.length, at('a typed common question is answered here'));
      await type('What does Juno do with cancellations?');
      ok(sent.length === 1 && /cancel an order/.test(await p.text('.tkl article')) && (await p.$('#app .tkl article blockquote')) !== null, at('an unusual question is answered with a passage'));
      await type('What is the weather there?');
      ok(/doesn’t answer this/.test(await p.text('.tkl article')) && /new research/.test(await p.text('.tkl article')), at('says it doesn’t know, and searches nothing'));
      await type('are they busy');
      ok(/wasn’t answered/.test(await p.text('.tkf')) && (await p.inputValue('#t-q')) === 'are they busy', at('service fault keeps the question'));
      await p.fill('#t-q', '');
      await p.hit('t-go');
      ok(/Type a question first/.test(await p.text('.tkf')), at('empty question'));
      const before = await p.body();
      await p.click('#app .tkc button:text-is("Make the email shorter")');
      ok((await p.body()) === before && /words/.test(await p.text('.tkl article')), at('shorter version is only a preview'));
      await p.hit('rev:').catch(() => {});
      await p.click('#app [data-act=tuse]');
      const now = await p.body();
      ok(now.length < before.length && now.includes('cancel an order') && (await p.evaluate(() => linked(run()) && !run().reviewed)), at('used: source still linked, review cleared'));
      await p.click('#app [data-act=tback]');
      ok((await p.body()) === before && (await p.evaluate(() => !!linked(run()))), at('longer version comes back exactly'));
      await p.click('#app .tkc button:text-is("Make the email shorter")');
      if (w < 860) await p.hit('askb'); // it covers the email on a phone
      await p.editor();
      await p.pick('One pair');
      await p.keyboard.type('Two pairs');
      const mine = await p.body();
      if (w < 860) await p.hit('askb');
      await p.click('#app [data-act=tuse]');
      ok((await p.body()) === mine, at('my own edit is never overwritten by an old preview'));
      const first = await p.evaluate(() => S.cur);
      await p.go('Silent', { offer: DOCK }, 'hold');
      if (!(await p.has('.as'))) await p.hit('askb');
      ok(!(await p.has('.tkl')) && /Why is there no draft/.test(await p.text('.tkc')) && !/Make the email/.test(await p.text('.tkc')), at('another run starts empty'));
      await p.click('#app .tkc button:text-is("Why is there no draft?")');
      ok(/loading docks/.test(await log()) && !/cancel an order/.test(await log()), at('no answer crosses between runs'));
      // Back and Forward
      const second = await p.evaluate(() => S.cur), cur = () => p.evaluate(() => S.view + ':' + (S.view === 'run' ? S.cur : ''));
      await p.nav('history');
      await p.goBack();
      ok((await cur()) === 'run:' + second, at('Back returns to the run'));
      await p.goBack();
      ok((await cur()) === 'new:', at('Back again returns to the form'));
      await p.goBack();
      ok((await cur()) === 'run:' + first, at('and to the earlier run'));
      await p.goForward(); await p.goForward();
      ok((await cur()) === 'run:' + second && /Dana Reyes \| Preface/.test(await p.title()), at('Forward works, and the tab names the run'));
      ok(!/Dana|Talky|Silent/i.test(p.url()), at('no prospect details in the address'));
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok' && S.view === 'run');
      ok((await cur()) === 'run:' + second, at('refresh keeps the screen'));
      await p.goto(U + '#run-00000000000000000000');
      await p.reload();
      await p.waitForFunction(() => S.load === 'ok' && S.view === 'history');
      ok(true, at('an unknown run address opens All research'));
      await end(p, at(''));
    }
    // The server fails while research is running
    const p = await open();
    let down = 1, tries = 0;
    await p.route('**/advance', (r) => (down ? (tries++, r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":{"code":"error","message":"x"}}' })) : r.continue()));
    await p.evaluate(() => { pause = () => new Promise((r) => setTimeout(r, 20)); });
    await p.fillin('Serverdown');
    await p.hit('go');
    await p.waitForFunction(() => S.lost === 3);
    ok(tries === 6 && /isn’t responding/.test(await p.text()) && !/back online/.test(await p.text()), 'server fault: named correctly, stops after a few tries: ' + tries);
    down = 0;
    await p.hit('resume:');
    await p.done();
    ok(true, 'and continues when asked');
    await end(p);
    const q = await open();
    await q.route('**/api/runs', (r) => r.fulfill({ contentType: 'application/json', body: '{"ready":false,"runs":[]}' }));
    await q.reload();
    await q.waitForFunction(() => S.load === 'ok');
    ok(/isn’t available right now/.test(await q.text('form')), 'missing setup is shown before anyone fills the form');
    await end(q);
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
    await p.nav('new');
    await p.fillin('Crossing', { name: 'Dana Reyes' });
    await p.hit('go');
    await p.waitForFunction((f) => S.cur !== f && S.view === 'run', first);
    await p.nav('history');
    await p.hit('openrun:' + first);
    await p.waitForFunction(() => S.runs.every((r) => r.status === 'review'), null, { timeout: 15000 });
    ok((await p.evaluate(() => S.cur)) === first && /Refresh/.test(await p.text('.sum')), 'a background run never takes over the screen');
    await p.nav('new');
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
    await p.nav('new');
    await p.fillin('Offline');
    await p.hit('go');
    await p.waitForFunction(() => S.fail);
    ok(/couldn’t reach Preface/.test(await p.text()) && (await p.inputValue('#f-name')) === 'Dana Reyes', 'offline submit keeps details');
    await p.nav('history');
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
      await p.evaluate(() => { for (const k of ['shashank', 'khilan', 'shashank']) { S.exs = 1; render(); document.querySelector(`[data-fk="load:${k}"]`).click(); } });
      await p.waitForTimeout(2600);
      ok(/experts review Rize/.test(await p.text('.ov')), at('fast switching ends on the last choice'));
      await p.hit('wipe:').catch(() => {});
      if (w < 860) await see();
      await p.waitForFunction(() => S.intro === 99, null, { timeout: 9000 });
      await p.mouse.move(5, 5);
      await p.waitForFunction(() => S.intro < 99, null, { timeout: 9000 });
      ok(!/Pause animation/.test(await p.text()), at('the home drawing loops by itself, with no text button'));
      await p.hit('pause:');
      await p.waitForTimeout(3200);
      ok((await p.evaluate(() => S.intro === 99 && !S.dim)) && (await p.getAttribute('.pzi', 'aria-label')) === 'Play animation', at('the small icon holds it still'));
      await p.hit('pause:');
      for (const v of ['how', 'next']) {
        await p.nav(v);
        await p.waitForTimeout(5000);
        ok((await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)) === 0 && !/Pause animation/.test(await p.text()), at(v + ': every animation ends within five seconds'));
      }
      await p.nav('new');
      if (w < 860) await see();
      await p.waitForFunction(() => S.intro < 99);
      await p.fill('#f-name', 'P');
      ok((await p.evaluate(() => S.intro)) === 99, at('typing ends the animation'));
      const beats = await p.evaluate(async () => { let n = 0; const old = tick; tick = (...a) => { n++; return old(...a); }; for (const c of ['Pr', 'Pri', 'Priy']) { const e = document.querySelector('#f-name'); e.value = c; e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 120)); } return n; });
      ok(beats === 0, at('keystrokes never restart it'));
      await p.nav('history');
      ok(await p.evaluate(() => S.intro === 99 && S.flow === 99), at('leaving stops it'));
      const calls_ = [];
      p.on('request', (r) => r.url().includes('/api/') && calls_.push(r.url()));
      await p.go('Moving');
      await p.nav('history');
      calls_.length = 0;
      await p.click('#app [data-fk^="openrun:"]');
      if (w > 860) ok(await p.evaluate(() => S.flow < 99), at('a saved run settles into its outcome'));
      await p.waitForFunction(() => S.flow === 99);
      ok(!calls_.length && /Hi Dana/.test(await p.evaluate(() => run().draft.body)), at('reopening makes no call'));
      await end(p, at(''));
    }
  },
};
await PARTS[part]();
console.log(`${part} ${engine}: ${passed} passed, ${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
