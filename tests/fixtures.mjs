// Records one real run of each outcome from the local Worker, so layout tests use true data shapes.
import { writeFileSync } from 'node:fs';
const A = 'http://127.0.0.1:8790', OFFER = 'We test how AI assistants handle ambiguous requests before release.', T = Date.now().toString(36).slice(-4);
async function make(tag, company, more = {}, stopAt) {
  let cookie = '';
  const call = async (m, p, body) => { const r = await fetch(A + '/api/runs' + p, { method: m, headers: { origin: A, 'content-type': 'application/json', ...(cookie && { cookie }) }, body: JSON.stringify(body || {}) }); cookie ||= r.headers.get('set-cookie').split(';')[0]; return r.json(); };
  let x = await call('POST', '', { p: { name: 'Dana Reyes', company: `${company} ${T}`, title: '', domain: '', offer: OFFER, ...more }, key: crypto.randomUUID() });
  for (let i = 0; x.run.status === 'running' && i !== stopAt && i < 30; i++) { x = await call('POST', `/${x.run.id}/advance`); if (x.wait) await new Promise((r) => setTimeout(r, x.wait * 1000)); }
  return { tag, ...x.run };
}
const long = { offer: 'We help large distributed customer operations teams test how their assistants handle ambiguous requests, confirmations, refunds, cancellations, escalations and handoffs between people and software, before anything is released to the public in any of the forty countries where they work today.', title: 'Group Executive Vice President and Chief Product, Platform, Customer Experience and Transformation Officer' };
const list = await Promise.all([make('review', 'Twofit'), make('confirm', 'Changed', { title: 'Head of Payments' }), make('hold', 'Docks', { offer: 'We schedule warehouse loading docks.' }), make('who', 'Mystery', { name: 'D. Nobody' }), make('failed', 'Dailycap'), make('partial', 'Onepage'), make('planning', 'Northwind', {}, 0), make('searching', 'Northwynd', {}, 2), make('reading', 'Northwend', {}, 4), make('comparing', 'Northwund', {}, 5)]);
if (!list[0].draft) throw Error('review fixture: ' + JSON.stringify([list[0].status, list[0].stop, list[0].events.map((e) => e.out)]));
const l = { ...structuredClone(list[0]), tag: 'long', id: 'x2' };
list.push(l);
Object.assign(l.p, long, { company: 'Consolidated International Holdings and Partners of Llanfairpwllgwyngyllgogerychwyrndrobwll', name: 'Bartholomew Featherstonehaugh-Cholmondeley Wriothesley' });
l.greet = 'Bartholomew';
for (const s of Object.values(l.sources)) { s.title += ', spearheading product growth across every region amid a wider global expansion and partnership programme'; s.label = 'Shopping assistant launch'; s.pub = 'newsroom.international-holdings-and-partners.example'; }
l.draft.subject = 'How Juno decides whether a customer wants an answer or wants an order cancelled straight away';
// A hold where every kind of sheet appears at once: person only, offer only, neither and one that didn't load
const m = { ...structuredClone(list.find((r) => r.tag === 'hold')), tag: 'mixed', id: 'x3' }, near = m.findings.find((f) => f.st === 'aside' && f.p[0]), like = m.sources[near.s];
m.sources.s8 = { ...structuredClone(like), id: 's8', label: 'Assistant launch', named: 0, url: 'https://example.com/8' };
m.sources.s9 = { ...structuredClone(like), id: 's9', label: 'Prospect interview page', named: 0, state: 'bad', url: 'https://example.com/9' };
m.findings.push({ ...structuredClone(near), id: 'f8', s: 's8', p: [0, 'The page doesn’t mention Dana'], o: [1, 'About what the assistant does when asked'] });
list.push(m);
list.push({ ...structuredClone(list[0]), tag: 'stopped', id: 'x1', status: 'stopped', stop: { kind: 'stopped' }, draft: null, used: null });
writeFileSync('private/fixtures.json', JSON.stringify(list));
console.log('fixtures', list.map((r) => `${r.tag}:${r.status}`).join(' '));
