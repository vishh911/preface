/* ---------- Examples. Each one fills the form. Its drawing is a labelled illustration, recorded from public Razorpay pages on 31 December 2026.
   Research never reads this file: every run searches again. ---------- */
const OFFER = 'We test how AI assistants handle ambiguous requests, confirmations and handoffs before release.';
const OLD = 'Sr. VP & Head of Payments Product',
  CPO = 'Chief Product Officer',
  MD = 'MD and Co-founder';
const SOURCES = {
  ray: { tiny: 'RAY', label: 'RAY announcement', date: '2 Sep 2026' },
  rize: { tiny: 'Rize', label: 'Rize announcement', date: '10 Dec 2026' },
  lead: { tiny: 'Leadership', label: 'Leadership page', date: 'Date not given' },
  cpo: { tiny: 'Promotion', label: 'Promotion announcement', date: '2025' },
};
/* p: connects to the person. o: connects to the offer */
const KH = [
  { id: 'refund', s: 'ray', st: 'fits', p: [1, 'Khilan is Chief Product Officer and is quoted in this article'], o: [1, 'RAY acts on requests people type, which is what you test'] },
  { id: 'rize', s: 'rize', st: 'aside', p: [0, 'The article quotes Shashank Kumar, not Khilan'], o: [1, 'An assistant hands work to a human reviewer'] },
  { id: 'cpo', s: 'cpo', st: 'role', p: [1, 'Describes Khilan’s own role'], o: [0, 'Nothing about assistants'] },
  { id: 'lead', s: 'lead', st: 'role', p: [1, 'Confirms who Khilan is'], o: [0, 'Nothing about assistants'] },
];
const SH = [
  { id: 'rize', s: 'rize', st: 'fits', p: [1, 'Shashank is quoted in this launch'], o: [1, 'An assistant hands work to a human reviewer, which is what you test'] },
  { id: 'refund', s: 'ray', st: 'aside', p: [0, 'The article quotes Khilan Haria, not Shashank'], o: [1, 'RAY acts on requests people type'] },
  { id: 'lead', s: 'lead', st: 'role', p: [1, 'Confirms who Shashank is'], o: [0, 'Nothing about assistants'] },
];
const DOCK = 'We schedule warehouse loading docks so carriers arrive in booked slots.';
const KD = KH.filter((f) => f.id !== 'lead').map((f) => ({ ...f, st: f.st === 'role' ? 'role' : 'aside', o: [0, 'Nothing about warehouses or carriers'] }));
/* id, name, what the scenario is. The text never promises what a live run will find. */
const EX = [
  ['khilan', 'Khilan Haria, Razorpay', 'A current title and a recent product launch', { name: 'Khilan Haria', company: 'Razorpay', title: CPO, domain: 'razorpay.com', offer: OFFER }],
  ['shashank', 'Shashank Kumar, Razorpay', 'Recent news quotes a colleague as well', { name: 'Shashank Kumar', company: 'Razorpay', title: MD, domain: 'razorpay.com', offer: OFFER }],
  ['conflict', 'Khilan Haria, earlier title', 'The title entered may be out of date', { name: 'Khilan Haria', company: 'Razorpay', title: OLD, domain: 'razorpay.com', offer: OFFER }],
  ['dock', 'Khilan Haria, unrelated offer', 'The offer is for warehouses, not payments', { name: 'Khilan Haria', company: 'Razorpay', title: CPO, domain: 'razorpay.com', offer: DOCK }],
];
const SAMPLE = {
  khilan: { f: KH, used: 'refund', greet: 'Khilan', say: 'I saw that merchants can ask RAY for a refund on WhatsApp.' },
  shashank: { f: SH, used: 'rize', greet: 'Shashank', say: 'I read that Razorpay experts review Rize applications and handle the final filing.' },
  conflict: { f: KH, used: null, greet: 'Khilan' },
  dock: { f: KD, used: null, greet: 'Khilan' },
};
const STAGES = ['Read your brief', 'Plan searches', 'Find sources', 'Read sources', 'Check identity', 'Compare findings', 'Write the draft', 'Check claims', 'Your review'];
const LOGO =
  '<svg class="mk" viewBox="0 0 24 24" aria-hidden="true"><path class="mk-s" d="M12 9 23 15.3 12 21.6 1 15.3Z"/><path class="mk-i" d="M4.3 2h2.4v13.3H4.3zM17.3 2h2.4v13.3h-2.4z"/></svg>';
