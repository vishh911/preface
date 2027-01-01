// Layout and contrast on every screen, with real run shapes and very long text. The two detectors are the original ones, unchanged.
//   node tests/layout.mjs <shard> <of>   |   node tests/layout.mjs contrast
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [a, of] = process.argv.slice(2), U = 'http://127.0.0.1:8790/', runs = JSON.parse(readFileSync('private/fixtures.json'));
let passed = 0, failed = 0;
const ok = (good, what) => { if (good) passed++; else { failed++; console.log('FAIL', what); } };
const b = await chromium.launch(), page = await (await b.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })).newPage();
await page.route('**/api/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ready":true,"runs":[]}' }));
await page.goto(U);
await page.waitForFunction(() => S.load === 'ok');
await page.evaluate((l) => { window.FIX = l; }, runs);
const VIEWS = ['new', 'new+khilan', 'new+shashank', 'new+conflict', 'new+khilan+rize', 'new+typed', 'new+errors', 'new+quota', 'new+dock', 'new+list', 'new+target', 'how', 'how+dock2', 'next', 'next+panel', 'new+panel', 'import', 'import+file', 'history+queue', 'history+panel', 'history+needs', 'review+why', 'hold+why', 'long+why', 'review+talk', 'hold+talk', 'long+talk', ...runs.map((r) => r.tag), 'review+research', 'review+alt', 'review+flag', 'review+gone', 'review+copyfail', 'review+blank', 'long+research', 'long+stage5', 'long+src', 'history', 'history+ask', 'empty', 'offline'];
const set = async (view) => {
  const [name, ...more] = view.split('+');
  await page.evaluate(([name, more]) => {
    const t = (k) => structuredClone(FIX.find((r) => r.tag === k));
    clear();
    Object.assign(S, { ho: '', hq: '', ht: '', ref: 0, panel: 0, queue: [], im: null, fs: null, exs: 0, exp: {}, how: 'conflict', form: blank(), before: null, talk: {}, ex: null, err: {}, fail: null, load: 'ok', runs: [], cur: null, view: 'new', work: null, tab: 'research' });
    if (['history', 'empty', 'offline'].includes(name)) { S.view = 'history'; if (name === 'history') S.runs = FIX.map((r) => ready(structuredClone(r))); if (name === 'offline') S.load = 'fail'; }
    else if (['how', 'next', 'import'].includes(name)) S.view = name;
    else if (name !== 'new') { const r = ready(t(name)); S.runs = [r]; show(r); }
    render();
    for (const m of more) {
      const r = run();
      if (m === 'panel') { ACT.talk(); ACT.fq('techno'); }
      else if (m === 'queue') S.queue = [{ key: 'a', p: { name: 'Bartholomew Featherstonehaugh-Cholmondeley', company: 'Donaudampfschifffahrtsgesellschaft' }, st: 'start' }, { key: 'b', p: { name: 'Ana Silva', company: 'Acme' }, st: 'wait' }, { key: 'c', p: { name: 'Li Wei', company: 'Acme' }, st: 'no', msg: 'You’ve reached today’s limit for new research. You can still open and edit saved runs.' }];
      else if (m === 'file') { S.im = { name: 'a-rather-long-file-name-for-a-list-of-prospects-2027.xlsx', ...mapRows([['First name', 'Last name', 'Company', 'Title', 'Website'], ['Bartholomew', 'Featherstonehaugh-Cholmondeley', 'Donaudampfschifffahrtsgesellschaft', 'Chief Product Officer', 'example.com'], ['', '', 'Acme', '', ''], ['Ana', 'Silva', 'Acme', '', 'not a site']]) }; recheck(S.im); }
      else if (m === 'list') S.exs = 1;
      else if (m === 'target') { S.ref = 1; Object.assign(S.form, { ideal: 'Online shops in Europe with Donaudampfschifffahrtsgesellschaft sized names', needs: 'Must sell online and hold stock in at least four different countries at once\nExclude agencies\nRegion\tEurope\tMust have' }); }
      else if (m === 'dock2') S.how = 'dock';
      else if (m === 'needs') S.ho = 'needs';
      else if (m === 'why') S.exp = { co: 1, pe: 1, no: 1, ot: 1 };
      else if (m === 'talk') { ACT.talk(); for (const [k] of chips(r)) ACT.tq(k); ACT.tq('unknown'); if (r.draft) ACT.tq('shorter'); talk(r).err = 'Type a question first.'; }
      else if (m === 'typed') S.form = { name: 'Bartholomew Featherstonehaugh-Cholmondeley', company: 'Acme', title: '', domain: '', offer: 'Payroll' };
      else if (m === 'errors') S.err = { name: 'Enter the prospect’s name.', company: 'Enter the company name.', domain: 'Enter a website like company.com.', offer: 'Enter what you sell.' };
      else if (m === 'quota') S.fail = { message: 'Preface has reached its free daily limit for new research. You can still open and edit saved runs.' };
      else if (m === 'research') S.tab = 'research';
      else if (m === 'alt') S.open = alts(r)[0].id;
      else if (m === 'flag') { edit(r, r.draft.body.replace('can ask', 'cannot ask')); S.open = null; }
      else if (m === 'gone') { edit(r, r.draft.body.replace(fact(r).x, '')); S.open = null; }
      else if (m === 'copyfail') { S.copy = 'fail'; S.open = null; }
      else if (m === 'blank') { r.draft.subject = ''; S.msg = 'Add a subject first.'; }
      else if (m === 'stage5') { S.tab = 'research'; S.stage = 5; }
      else if (m === 'src') { S.tab = 'research'; S.src = srcOf(r, fnd(r, r.used)).id; }
      else if (m === 'ask') S.ask = 1;
      else if (m === 'rize') S.src = 'rize';
      else S.form = P(m);
      render();
    }
  }, [name, more]);
  await page.waitForTimeout(20);
};
if (a !== 'contrast') {
  const SIZES = [[320, 568], [360, 800], [375, 812], [390, 844], [412, 915], [430, 932], [519, 800], [520, 800], [600, 900], [640, 400], [641, 900], [768, 1024], [820, 1180], [844, 390], [859, 900], [860, 900], [1024, 768], [1179, 800], [1180, 800], [1280, 720], [1280, 800], [1365, 768], [1366, 768], [1440, 900], [1536, 960], [1920, 1080], [2560, 1440]];
  for (const [w, h] of SIZES.filter((_, i) => i % of === +a)) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForFunction((w) => S.aw === w || S.aw === document.querySelector('#app').clientWidth, w); // the page has reacted to the new size
    await page.waitForTimeout(150);
    for (const v of VIEWS) {
      await set(v);
    const faults = await page.evaluate(() => {
      const out = [],
        R = (e) => e.getBoundingClientRect(),
        app = document.querySelector('#app'),
        scr = document.querySelector('.scr');
      const seen = (e) => {
        const s = getComputedStyle(e);
        return e.offsetWidth && s.clipPath === 'none' && s.visibility !== 'hidden' && !e.closest('.sr');
      };
      if (scr.scrollWidth > scr.clientWidth + 1) out.push('sideways scroll');
      // Scrolled out of its own list, or behind the assistant where it covers the page on purpose
      const over = app.querySelector('.bd:not(.dock) > .as'), hid = (e) => {
        if (over && e.closest('.scr')) return true;
        const box = e.closest('.asb'), r = R(e), c = box && R(box);
        return c && (r.bottom > c.bottom + 1 || r.top < c.top - 1);
      };
      for (const e of app.querySelectorAll('button,a,input,textarea,h1,h2,h3,p,dd,dt,small')) {
        if (!seen(e) || e.closest('.ref')) continue;
        const r = R(e);
        if (r.right > innerWidth + 1.5 || r.left < -1.5) out.push('off screen ' + (e.dataset.fk || e.tagName));
        if (e.matches('button:not(.txt):not(.q),h1,h2') && e.scrollWidth > e.clientWidth + 2)
          out.push('clipped ' + (e.dataset.fk || e.tagName));
      }
      const boxes = [...app.querySelectorAll('.b:not(.txt),.cl-b,.pl b,.pile>span,.fb,.oc>*:not(.hr),.psg,.rsn,.warn,.stop')].filter(
        (e) => seen(e) && e.innerText.trim() && !hid(e),
      );
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = R(boxes[i]),
            b = R(boxes[j]);
          if (boxes[i].contains(boxes[j]) || boxes[i].closest('.cf') || boxes[j].closest('.cf') || boxes[i].closest('.exl') || boxes[j].closest('.exl')) continue;
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)
            out.push('overlap ' + boxes[i].className + ' / ' + boxes[j].className);
        }
      return [...new Set(out)].slice(0, 4);
    });
      ok(!faults.length, `${w} ${v}: ${faults.join(', ')}`);
    }
    if (w === 1366 || (w === 1280 && h === 800)) for (const v of ['new', 'new+khilan']) { await set(v); ok(await page.$eval('#app [type=submit]', (e) => e.getBoundingClientRect().bottom <= innerHeight), `${w} ${v}: main button visible without scrolling`); }
  }
} else
  for (const [w, h] of [[1440, 1000], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const dark of [false, true]) for (const v of VIEWS) {
      await set(v);
      await page.evaluate((d) => { S.dark = d; render(); }, dark);
      await page.waitForTimeout(25);
      const low = await page.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }),
          px = (l) => {
            c.fillStyle = '#fff';
            c.fillRect(0, 0, 1, 1);
            for (const x of l) {
              c.fillStyle = x;
              c.fillRect(0, 0, 1, 1);
            }
            return [...c.getImageData(0, 0, 1, 1).data];
          };
        const L = (d) => {
          const f = [0, 1, 2].map((i) => {
            const v = d[i] / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
        };
        const bad = new Set(),
          walk = document.createTreeWalker(document.querySelector('#app'), 4);
        while (walk.nextNode()) {
          const t = walk.currentNode,
            e = t.parentElement;
          if (!t.data.trim() || !e.getClientRects().length || e.closest('.mir,.sr,textarea')) continue;
          const s = getComputedStyle(e);
          if (s.clipPath !== 'none' || s.visibility === 'hidden') continue;
          const back = [];
          for (let x = e; x && x !== document.body; x = x.parentElement) {
            const k = getComputedStyle(x),
              g = k.backgroundImage.match(/gradient\((rgb[^)]*\))/);
            back.unshift(...[k.backgroundColor, g && k.backgroundSize.startsWith('100% 100%') ? g[1] : null].filter(Boolean));
          }
          const B = L(px(back)),
            F = L(px([...back, s.color])),
            k = (Math.max(B, F) + 0.05) / (Math.min(B, F) + 0.05);
          if (k < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) bad.add(t.data.trim().slice(0, 24) + ' ' + k.toFixed(2));
          if (parseFloat(s.fontSize) < 13) bad.add('small ' + t.data.trim().slice(0, 20));
        }
        return [...bad].slice(0, 5);
      });
      ok(!low.length, `contrast ${w} ${dark ? 'dark' : 'light'} ${v}: ${low.join(', ')}`);
    }
  }
console.log(`layout ${a}: ${passed} passed, ${failed} failed`);
await b.close();
process.exit(failed ? 1 : 0);
