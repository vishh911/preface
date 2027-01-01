/* ---------- Many prospects: reading a spreadsheet, the waiting list, moving between results, and taking results out ---------- */
const MAX_ROWS = 200, BATCH = 5, MAX_FILE = 2e6;
/* ---- Files. Everything is read in the browser; the file itself is never uploaded. ---- */
function readCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const head = text.split(/\r?\n/, 1)[0], sep = [',', ';', '\t'].map((s) => [head.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = [];
  let row = [], cell = '', q = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = 0;
      else cell += c;
    } else if (c === '"' && !cell) q = 1;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
      if (rows.length > MAX_ROWS + 1) break;
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/* An .xlsx file is a zip of XML. Only the first sheet and its text are opened. */
async function unzip(buf, want) {
  const v = new DataView(buf), u = new Uint8Array(buf), out = {};
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('zip');
  let at = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n-- && v.getUint32(at, true) === 0x02014b50; ) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), full = v.getUint32(at + 24, true), nl = v.getUint16(at + 28, true), name = new TextDecoder().decode(u.subarray(at + 46, at + 46 + nl)), loc = v.getUint32(at + 42, true);
    at += 46 + nl + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (!want.test(name)) continue;
    if (full > 2e7) throw Error('big');
    const from = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true), part = new Blob([u.subarray(from, from + size)]);
    if (how !== 0 && how !== 8) throw Error('zip');
    // Stops a small file that unpacks into a huge one, whatever size it claims
    const rd = (how ? part.stream().pipeThrough(new DecompressionStream('deflate-raw')) : part.stream()).getReader(), td = new TextDecoder();
    let text = '', got = 0;
    for (let x; !(x = await rd.read()).done; ) { got += x.value.length; if (got > 2e7) { rd.cancel(); throw Error('big'); } text += td.decode(x.value, { stream: true }); }
    out[name] = text;
  }
  return out;
}
async function readXlsx(buf) {
  const f = await unzip(buf, /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/), xml = (n) => new DOMParser().parseFromString(f[n] || '<x/>', 'application/xml'), all = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const sheet = all(xml('xl/workbook.xml'), 'sheet')[0], rid = sheet?.getAttribute('r:id'), rel = all(xml('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
  const path = rel ? (rel[0] === '/' ? rel.slice(1) : 'xl/' + rel) : 'xl/worksheets/sheet1.xml', say_ = (e) => all(e, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const shared = all(xml('xl/sharedStrings.xml'), 'si').map(say_);
  if (!f[path]) throw Error('sheet');
  return all(xml(path), 'row').slice(0, MAX_ROWS + 2).map((r) => {
    const out = [];
    for (const c of all(r, 'c')) {
      const col = [...(c.getAttribute('r') || '').replace(/\d/g, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), val = all(c, 'v')[0]?.textContent ?? '';
      if (col >= 0 && col < 200) out[col] = t === 's' ? shared[+val] || '' : t === 'inlineStr' ? say_(c) : val;
    }
    return Array.from(out, (x) => x ?? '');
  });
}
/* ---- Columns ---- */
const COLS = {
  name: ['Prospect name', /^(full ?name|name|prospect( name)?|contact( name)?|person|lead( name)?)$/i],
  first: ['First name', /^(first|given) ?name$/i],
  last: ['Last name', /^(last|family|sur) ?name$/i],
  company: ['Company', /^(company( name)?|organi[sz]ation( name)?|account( name)?|employer|business)$/i],
  title: ['Job title', /^(job ?)?(title|role|position)$/i],
  domain: ['Company domain', /^(company )?(domain|website|web ?site|url|site)( name| url)?$/i],
};
const cellOf = (row, i) => (i === undefined || i < 0 ? '' : String(row[i] ?? '').replace(/\s+/g, ' ').trim());
function mapRows(rows) {
  rows = rows.filter((r) => r.some((c) => String(c ?? '').trim()));
  const head = (rows[0] || []).map((h) => String(h).replace(/[_-]+/g, ' ').trim()), map = {};
  for (const [k, [, re]] of Object.entries(COLS)) { const i = head.findIndex((h) => re.test(h)); if (i >= 0) map[k] = i; }
  return { head, map, rows: rows.slice(1, MAX_ROWS + 1), more: rows.length - 1 > MAX_ROWS };
}
const hostOf = (s) => s.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '');
/* Checks each row, and says plainly why one can't be used */
function checkRows(m) {
  const seen = new Set(), had = new Set(S.runs.map((r) => `${r.p.name}|${r.p.company}`.toLowerCase()));
  return m.rows.map((row) => {
    const g = (k) => cellOf(row, m.map[k]), p = { name: g('name') || `${g('first')} ${g('last')}`.trim(), company: g('company'), title: g('title'), domain: hostOf(g('domain')) };
    const id = `${p.name}|${p.company}`.toLowerCase();
    const bad = (p.name.match(/\p{L}/gu) || []).length < 2 ? 'No name' : !p.company ? 'No company' : p.name.length > 100 || p.company.length > 100 || p.title.length > 150 ? 'Too long' : p.domain && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(p.domain) ? 'Website not recognised' : seen.has(id) ? 'Repeated in the file' : '';
    if (!bad) seen.add(id);
    return { p, bad, note: !bad && had.has(id) ? 'Already researched today' : '' };
  });
}
const canRun = () => Math.max(0, Math.min(BATCH, S.left ?? BATCH) - S.queue.filter((q) => q.st === 'wait').length);
async function takeFile(file) {
  const im = (S.im = { name: file.name, busy: 1 });
  render();
  try {
    if (file.size > MAX_FILE) throw Error('big');
    const rows = /\.(csv|tsv|txt)$/i.test(file.name) ? readCsv(await file.text()) : /\.xlsx$/i.test(file.name) ? await readXlsx(await file.arrayBuffer()) : null;
    if (!rows) throw Error('type');
    const m = mapRows(rows);
    if (!m.rows.length) throw Error('empty');
    Object.assign(im, m);
    recheck(im);
    say(`${im.list.length} rows read from ${file.name}.`);
  } catch (e) {
    im.err = { big: 'This file is too large. Use one under 2 MB.', type: 'Use a CSV or .xlsx file. An older .xls file can be saved as .xlsx first.', empty: 'We found no rows under the headings. The first row should name the columns.' }[e.message] || 'We couldn’t read this file. Save it as CSV and try again.';
  }
  im.busy = 0;
  if (S.im === im) render();
}
/* Ticks as many usable rows as today's allowance and the batch limit permit */
function recheck(im) {
  im.list = checkRows(im);
  let n = canRun();
  for (const x of im.list) x.on = !x.bad && !x.note && n-- > 0 ? 1 : 0;
}
/* ---- Waiting list. One run at a time: two at once would only wait on the free model's per-minute limit. ---- */
const QK = 'preface-1-queue';
function keepQueue() { try { sessionStorage.setItem(QK, JSON.stringify(S.queue)); } catch {} }
function enqueue(ps) {
  S.queue.push(...ps.map((p) => ({ key: crypto.randomUUID(), p, st: 'wait' })));
  keepQueue();
  pump();
}
let pumping = 0;
async function pump() {
  if (pumping) return;
  pumping = 1;
  try {
    for (let q; (q = S.queue.find((x) => x.st === 'wait')); ) {
      const on = S.runs.find(live);
      if (on) { if (S.lost === 3) break; drive(on.id); await pause(400); continue; }
      if (S.send) { await pause(300); continue; }
      q.st = 'start';
      render();
      const x = await api('POST', '', { p: q.p, from: null, key: q.key });
      if (x.run) {
        S.queue = S.queue.filter((y) => y !== q);
        keepQueue();
        if (S.left) S.left--;
        merge(x.run);
        render();
        await drive(x.run.id);
      } else if (x.error.code === 'active' || x.error.code === 'offline') { q.st = 'wait'; render(); await pause(4000); }
      else {
        q.st = 'no';
        q.msg = x.error.fields ? Object.values(x.error.fields)[0] : x.error.message;
        // A limit or missing setup applies to everything still waiting
        if (!x.error.fields) for (const y of S.queue) if (y.st === 'wait') Object.assign(y, { st: 'no', msg: q.msg });
        keepQueue();
        render();
      }
    }
  } finally { pumping = 0; }
}
const queueBox = () => {
  const l = S.queue, n = l.filter((q) => q.st !== 'no').length;
  return l.length ? `<section class="qu" data-k="qu" aria-label="Waiting"><div class="ih"><h2>${n ? `${n} waiting` : 'Not started'}</h2>${b('qclear', n ? 'Cancel all waiting' : 'Clear', 'txt')}</div><p class="hint">${n ? 'Prospects are researched one after another, to stay inside the free model’s limit. You can keep working, but leave this tab open.' : ''}</p><ul>${l.map((q) => `<li data-k="q-${q.key}"><span><b>${esc(q.p.name)}</b> ${esc(q.p.company)}</span><span class="dy">${q.st === 'no' ? esc(q.msg) : q.st === 'start' ? 'Starting' : 'Waiting'}</span>${q.st === 'start' ? '' : b('qdrop', `Remove<span class="sr"> ${esc(q.p.name)}</span>`, 'txt', q.key)}</li>`).join('')}</ul></section>` : '';
};
/* ---- Import screen ---- */
function importView() {
  const im = S.im, l = im?.list, on = l ? l.filter((x) => x.on).length : 0, ok = l ? l.filter((x) => !x.bad).length : 0, can = canRun(), rules = rulesOf(S.form).filter((r) => r.k !== 'skip').length;
  const need = im?.head && (im.map.company === undefined || (im.map.name === undefined && im.map.first === undefined));
  return `<div class="im"><div class="hwh"><div><h1 tabindex="-1">Import a list</h1><p class="ld"><b class="pv">Working preview</b> Each prospect gets their own research, evidence checks and draft. Nothing starts until you choose.</p></div></div>
  <section><h2>1. What you sell</h2>${offerF()}<p class="hint">${rules ? `Your targeting applies to everyone in the list: ${goal({ rules: rulesOf(S.form), roles: S.form.roles })}` : 'No targeting set, so Preface will use labelled assumptions.'} ${b('imtarget', rules ? 'Edit targeting' : 'Add targeting', 'txt')}</p></section>
  <section><h2>2. Your file</h2><label class="dz${im?.busy ? ' on' : ''}" data-drop><input type="file" id="im-file" data-file data-fk="im-file" accept=".csv,.tsv,.xlsx"><b>${im?.busy ? 'Reading the file' : im?.head ? esc(im.name) : 'Choose a CSV or Excel file, or drop it here'}</b><span>${im?.head ? 'Choose another file' : 'Columns: name, company, and optionally job title and website'}</span></label><p class="hint">Read in your browser. The file isn’t uploaded, and only the prospects you choose are sent for research. ${b('sample', 'Download a sample CSV', 'txt')}</p>${im?.err ? `<p class="err" role="alert">${esc(im.err)}</p>` : ''}</section>
  ${im?.head ? `<section><h2>3. Check and choose</h2>${need ? '<p class="warn">We couldn’t tell which columns hold the name and company. Choose them below.</p>' : ''}<div class="mp">${Object.entries(COLS).filter(([k]) => !['first', 'last'].includes(k) || im.map.first !== undefined).map(([k, [t]]) => `<label class="hs"><span>${t}</span><select data-map="${k}" data-fk="map-${k}"><option value="-1">Not in this file</option>${im.head.map((h, i) => `<option value="${i}"${im.map[k] === i ? ' selected' : ''}>${esc(h || 'Column ' + (i + 1))}</option>`).join('')}</select></label>`).join('')}</div>
  <p class="hint" role="status">${ok} of ${l.length} rows can be used${im.more ? `. Only the first ${MAX_ROWS} were read` : ''}. ${S.left === 0 ? 'You’ve reached today’s limit for new research.' : `You can research ${S.left ?? 'a few'} more today, up to ${BATCH} at a time on the free plan.`}</p>
  <div class="tb"><table><thead><tr><th>Research</th><th>Prospect</th><th>Job title</th><th>Website</th><th>Check</th></tr></thead><tbody>${l.map((x, i) => `<tr data-k="im${i}"${x.bad ? ' class="off"' : ''}><td><label class="ck"><input type="checkbox" data-row="${i}" data-fk="row-${i}"${x.on ? ' checked' : ''}${x.bad || (!x.on && on >= can) ? ' disabled' : ''}><span class="sr">Research ${esc(x.p.name || 'row ' + (i + 1))}</span></label></td><td><b>${esc(x.p.name || 'No name')}</b><small>${esc(x.p.company)}</small></td><td>${esc(x.p.title)}</td><td>${esc(x.p.domain)}</td><td>${x.bad ? `<span class="no">${x.bad}</span>` : x.note || 'Ready'}</td></tr>`).join('')}</tbody></table></div>
  <div class="go">${b('imgo', on ? `Research ${on} ${on === 1 ? 'prospect' : 'prospects'}` : 'Choose who to research', 'pri big', '', on ? '' : 'disabled')}<p class="hint">${on ? `Usually 10 to 40 seconds each. Uses ${on} of today’s ${S.left ?? ''} remaining.` : ''} No email is sent.</p></div></section>` : ''}</div>`;
}
/* ---- Moving between results ---- */
const order = () => { const l = found(); return l.some((r) => r.id === S.cur) ? l : S.runs; };
function switcher(r) {
  const l = order(), i = l.findIndex((x) => x.id === r.id), go_ = (x, t, d) => `<button type="button" class="b txt" data-act="openrun" data-v="${x?.id || ''}" data-fk="sw-${d}"${x ? ` aria-label="${t}: ${esc(x.p.name)}"` : ' disabled'}>${t}</button>`;
  return `<nav class="sw" aria-label="Results">${b('backlist', 'All research', 'txt')}${l.length > 1 ? `<span class="swm">${go_(l[i - 1], 'Previous', 'p')}<select data-go data-fk="sw-s" aria-label="Go to another result">${l.map((x) => `<option value="${x.id}"${x.id === r.id ? ' selected' : ''}>${esc(clip(x.p.name, 40))}, ${esc(clip(x.p.company, 30))} · ${status(x)}</option>`).join('')}</select><span class="hint">${i + 1} of ${l.length}</span>${go_(l[i + 1], 'Next', 'n')}</span>` : ''}${S.queue.some((q) => q.st !== 'no') ? `<span class="hint">${S.queue.length} waiting</span>` : ''}</nav>`;
}
/* ---- Taking results out ---- */
const save_ = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
// A cell that starts like a formula is quoted, so a spreadsheet shows it as text
const csv = (rows) => rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\r\n');
Object.assign(ACT, {
  import: () => { flush(); Object.assign(S, { view: 'import', menu: 0, msg: '' }); if (S.im?.head) recheck(S.im); },
  imtarget: () => { ACT.new(); S.ref = 1; focusOn = 'f-needs'; },
  sample: () => save_('preface-sample.csv', csv([['Name', 'Company', 'Job title', 'Website'], ['Khilan Haria', 'Razorpay', 'Chief Product Officer', 'razorpay.com'], ['Des Traynor', 'Intercom', 'Co-founder and Chief Strategy Officer', 'intercom.com']])),
  imgo: () => {
    const f = S.form, rules = rulesOf(f), odd = clash(rules);
    if ((f.offer.match(/\p{L}/gu) || []).length < 8) { S.err.offer = f.offer.trim() ? 'Say a little more about what you sell.' : 'Enter what you sell.'; focusOn = 'f-offer'; return; }
    if (odd) { ACT.imtarget(); S.err.needs = `“${odd[0].t}” and “${odd[1].t}” ask for opposite things. Change one.`; return; }
    const l = S.im.list.filter((x) => x.on);
    if (!l.length) return;
    if (S.mem && !storyOf(f)) remember(f);
    const { name, company, title, domain, ...seller } = f;
    S.im = null;
    ACT.history();
    enqueue(l.map((x) => ({ ...seller, ...x.p, rules: rules.filter((r) => r.k !== 'skip') })));
    say(`${l.length} added. Research starts now.`);
  },
  qdrop: (k) => { S.queue = S.queue.filter((q) => q.key !== k || q.st === 'start'); keepQueue(); },
  qclear: () => { S.queue = S.queue.filter((q) => q.st === 'start'); keepQueue(); },
  backlist: () => { const { ho, hq, ht } = S; ACT.history(); Object.assign(S, { ho, hq, ht }); },
  export: () => save_('preface-results.csv', csv([['Name', 'Company', 'Job title', 'Status', 'Company fit', 'Subject', 'Email', 'Source', 'Reason'], ...found().map((r) => { const f = r.used && fnd(r, r.used); return [r.p.name, r.p.company, r.p.title, status(r), r.account ? TIERS[r.account.tier] : 'Not checked', r.draft?.subject, r.draft?.body, f ? r.sources[f.s].url : '', gist(r)]; })])),
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if ('file' in t.dataset) { if (t.files[0]) takeFile(t.files[0]); t.value = ''; }
  else if (t.dataset.map) { S.im.map[t.dataset.map] = +t.value < 0 ? undefined : +t.value; recheck(S.im); render(); }
  else if (t.dataset.row) { S.im.list[+t.dataset.row].on = t.checked ? 1 : 0; render(); }
  else if ('go' in t.dataset) { ACT.openrun(t.value); render(); }
});
document.addEventListener('dragover', (e) => { if (S.view === 'import') e.preventDefault(); });
document.addEventListener('drop', (e) => { if (S.view !== 'import') return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && e.target.closest?.('[data-drop]')) takeFile(f); });
