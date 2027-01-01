/* ---------- Sample evidence. Recorded from public Razorpay pages on 31 December 2026. Never fetched live. Replace this file when live research is connected. ---------- */
const OFFER = 'We test how AI assistants handle ambiguous requests, confirmations and handoffs before release.';
const DOCK = 'We schedule warehouse loading docks so that carriers arrive in booked slots.';
const OLD = 'Sr. VP & Head of Payments Product',
  CPO = 'Chief Product Officer',
  MD = 'MD and Co-founder';
const RZ = 'https://razorpay.com/newsroom/';

const SOURCES = {
  lead: {
    tiny: 'Leadership',
    short: 'Leadership page',
    pub: 'Razorpay',
    title: 'Leadership team',
    date: 'Date not given',
    long: 'Publication date unavailable',
    url: RZ + 'leadership-team/',
  },
  cpo: {
    tiny: 'Promotion',
    short: 'Promotion announcement',
    pub: 'Razorpay Newsroom',
    title: 'Razorpay Elevates Khilan Haria to CPO, Spearheading Product Growth in India and SEA Amid Global Expansion',
    date: '2025',
    long: '2025',
    url: RZ + 'razorpay-elevates-khilan-haria-to-cpo-spearheading-product-growth-in-india-and-sea-amid-global-expansion/',
  },
  ray: {
    tiny: 'RAY',
    short: 'RAY announcement',
    pub: 'Razorpay Newsroom',
    title: 'Razorpay Launches a Conversational AI Account Manager ‘RAY’ on WhatsApp For Businesses, In Partnership with IndusInd Bank',
    date: '2 Sep 2026',
    long: '2 September 2026',
    url: RZ + '?p=4747',
  },
  rize: {
    tiny: 'Rize',
    short: 'Rize announcement',
    pub: 'Razorpay Newsroom',
    title: 'Razorpay Rize Launches AI-Led Company Registration, Making it Easier to Start a Company Anywhere in India',
    date: '10 Dec 2026',
    long: '10 December 2026',
    url: RZ + 'razorpay-rize-launches-ai-led-company-registration-making-it-easier-to-start-a-company-anywhere-in-india/',
  },
};
const Q = {
  ray: '…issue a refund or generate a payment link, they can now simply ask RAY to do it – on WhatsApp…',
  settle: '…staying ahead of a settlement…',
  rize: 'Razorpay experts review the application and handle the final incorporation filing…',
  cpo: '…Sr. VP & Head of Payments Product…',
};
/* A finding is used only when it connects to the person (p) and to the offer (o). st: fits, aside, role */
const KH = [
  {
    id: 'refund',
    s: 'ray',
    name: 'Refund requests',
    fact: 'Merchants can ask RAY, Razorpay’s WhatsApp assistant, for a refund or a payment link.',
    quote: Q.ray,
    said: 'Exact passage from Razorpay',
    st: 'fits',
    p: [1, 'Khilan is Chief Product Officer and is quoted in this article'],
    o: [1, 'RAY acts on requests people type, which is what you test'],
    m: 'He is Chief Product Officer and is quoted in this article. RAY has to tell a question about a refund from a request to make one.',
    c: 'You test how assistants handle ambiguous requests. RAY acts on what people type.',
    why: 'A test of ambiguous requests might interest Khilan because RAY has to tell a question about a refund from a request to make one.',
    best: 'Chosen over settlement help because it names an action RAY takes.',
  },
  {
    id: 'settle',
    s: 'ray',
    name: 'Settlement help',
    fact: 'Khilan says RAY will help merchants with “staying ahead of a settlement”.',
    quote: Q.settle,
    said: 'Exact passage from Khilan Haria, quoted by Razorpay',
    st: 'fits',
    p: [1, 'These are Khilan’s own words'],
    o: [1, 'A merchant could ask when money settles, or ask to settle it now'],
    m: 'He describes, in his own words, what RAY should do for merchants.',
    c: '“Tell me when this settles” and “settle this today” need different answers. You test whether an assistant can tell requests like these apart.',
    why: 'A test might interest Khilan because “tell me when this settles” and “settle this today” need different answers.',
    best: 'Chosen by you.',
  },
  {
    id: 'rize',
    s: 'rize',
    name: 'Rize registration',
    fact: 'Razorpay experts review company registrations prepared through Rize before filing them.',
    quote: Q.rize,
    said: 'Exact passage from Razorpay',
    st: 'aside',
    p: [0, 'The article quotes Shashank Kumar, not Khilan'],
    o: [1, 'An assistant hands work to a human reviewer'],
    why: 'Newer, but it fits Shashank better than Khilan.',
  },
  {
    id: 'cpo',
    s: 'cpo',
    name: 'Promotion',
    fact: 'Khilan moved from Sr. VP & Head of Payments Product to Chief Product Officer.',
    quote: Q.cpo,
    said: 'Exact passage from Razorpay',
    st: 'role',
    p: [1, 'Describes Khilan’s own role'],
    o: [0, 'Nothing about assistants'],
    why: 'Used only to check his title. A 2025 promotion isn’t a reason to write now.',
  },
  {
    id: 'lead',
    s: 'lead',
    name: 'Current title',
    fact: 'Razorpay lists Khilan Haria as Chief Product Officer.',
    quote: 'Khilan Haria is Chief Product Officer.',
    sum: 1,
    said: 'Summary of Razorpay’s listing',
    st: 'role',
    p: [1, 'Confirms who Khilan is'],
    o: [0, 'Nothing about assistants'],
    why: 'Used only to confirm his title.',
  },
];
const SH = [
  {
    id: 'rize',
    s: 'rize',
    name: 'Rize registration',
    fact: 'Razorpay experts review Rize applications and handle the final filing.',
    quote: Q.rize,
    said: 'Exact passage from Razorpay',
    st: 'fits',
    p: [1, 'Shashank is quoted in this launch'],
    o: [1, 'An assistant hands work to a human reviewer, which is what you test'],
    m: 'He is quoted in this launch. A founder could replace a document after the assistant has prepared the application.',
    c: 'You test handoffs. Here, an assistant hands its work to a human reviewer.',
    why: 'A test might interest Shashank because a founder could replace a document after the assistant has prepared the application.',
    best: 'The only finding that connects to both.',
  },
  {
    id: 'refund',
    s: 'ray',
    name: 'Refund requests',
    fact: 'Merchants can ask RAY, Razorpay’s WhatsApp assistant, for a refund or a payment link.',
    quote: Q.ray,
    said: 'Exact passage from Razorpay',
    st: 'aside',
    p: [0, 'The article quotes Khilan Haria, not Shashank'],
    o: [1, 'RAY acts on requests people type'],
    why: 'Fits Khilan better than Shashank.',
  },
  {
    id: 'lead',
    s: 'lead',
    name: 'Current title',
    fact: 'Razorpay lists Shashank Kumar as MD and Co-founder.',
    quote: 'Shashank Kumar is MD and Co-founder.',
    sum: 1,
    said: 'Summary of Razorpay’s listing',
    st: 'role',
    p: [1, 'Confirms who Shashank is'],
    o: [0, 'Nothing about assistants'],
    why: 'Used only to confirm his title.',
  },
];
const HO = KH.map((f) => ({
  ...f,
  st: f.st === 'role' ? 'role' : 'aside',
  o: [
    0,
    {
      refund: 'Covers payment requests, not loading docks',
      settle: 'Covers payment timing, not loading docks',
      rize: 'Covers company registration, not loading docks',
    }[f.id] || 'Nothing about loading docks',
  ],
  why: f.st === 'role' ? 'Used only to check his title.' : 'No link to loading-dock scheduling.',
}));
const AM = [
  { ...SH[2], st: 'aside', p: [0, 'An initial isn’t enough to confirm him'], why: 'We can’t tell whether he is the S. Kumar you mean.' },
];
const FIND = { khilan: KH, partial: KH.filter((f) => f.id !== 'cpo'), conflict: KH, hold: HO, shashank: SH, ambiguous: AM, failed: [] };

/* ---------- Stages and events ---------- */
const STAGES = [
  'Read your brief',
  'Plan searches',
  'Find sources',
  'Read sources',
  'Check identity',
  'Compare findings',
  'Write the draft',
  'Check claims',
  'Your review',
];
const S1 = (q, why, hits, dup = []) => ({
  g: 2,
  now: 'Searching for ' + why[0],
  q,
  why: why[1],
  hits,
  dup,
  out:
    (hits.length ? hits.length + (hits.length > 1 ? ' pages' : ' page') + ' found' : 'No pages found') +
    (dup.length ? ', ' + dup.length + ' already in the list' : ''),
});
const R = (s, why, out, bad) => ({ g: 3, now: 'Reading the ' + SOURCES[s].short.replace(/^L/, 'l').replace(/^P/, 'p'), s, why, out, bad });
const brief = (who, out) => ({
  g: 0,
  now: 'Reading your brief',
  what: who + ' and what you sell',
  why: 'Decide what would count as a good reason',
  out,
});
const plan = (out, list) => ({
  g: 1,
  now: 'Planning searches',
  what: 'Searches to run',
  why: 'Cover the person’s role, recent news and your offer',
  out,
  list,
});
const qRole = 'Khilan Haria Razorpay leadership',
  qNews = 'Razorpay Khilan Haria AI assistant payment actions',
  qNew = 'Razorpay AI assistant human review',
  qDock = 'Razorpay warehouse loading dock scheduling';
const E = {
  lead: R('lead', 'Find Khilan’s current title', 'Lists Khilan as Chief Product Officer'),
  cpo: R('cpo', 'Check for a change of role', 'Previous title was ' + OLD),
  ray: R('ray', 'Find what RAY does and who is quoted', '2 findings: refund requests and settlement help'),
  rize: R('rize', 'Compare the newest story', 'Experts review each application'),
  who: {
    g: 4,
    now: 'Checking who each source is about',
    what: 'Khilan’s title and the people quoted',
    why: 'Never credit a quote to the wrong person',
    out: 'Title confirmed. RAY quotes Khilan. Rize quotes Shashank Kumar.',
  },
  cmp: {
    g: 5,
    now: 'Comparing findings with the person and your offer',
    what: 'Every finding, both ways',
    why: 'Use only a finding that connects to both',
    out: 'Refund requests chosen',
  },
  wr: {
    g: 6,
    now: 'Writing the draft',
    what: 'Email from the chosen finding',
    why: 'Leave every other finding out',
    out: 'Subject and body written',
  },
  ck: {
    g: 7,
    now: 'Checking the draft against its source',
    what: 'Factual sentences in the draft',
    why: 'Each one needs a passage behind it',
    out: '1 factual sentence, matched to its source',
  },
};
const find3 = [
  S1(qRole, ['Khilan’s role', 'Confirm who he is and what he does now'], ['lead', 'cpo']),
  S1(qNews, ['news linked to his work', 'Find a recent event connected to him'], ['ray']),
  S1(qNew, ['newer stories', 'Check whether a newer story fits better'], ['ray', 'rize'], ['ray']),
];
const bK = brief('Khilan Haria', 'Looking for an assistant that acts on ambiguous requests');
const EVENTS = {
  khilan: [bK, plan('3 searches planned', [qRole, qNews, qNew]), ...find3, E.lead, E.cpo, E.ray, E.rize, E.who, E.cmp, E.wr, E.ck],
  partial: [
    bK,
    plan('3 searches planned', [qRole, qNews, qNew]),
    ...find3,
    E.lead,
    R('cpo', 'Check for a change of role', 'Page didn’t load. His current title is confirmed elsewhere.', 1),
    E.ray,
    E.rize,
    E.who,
    E.cmp,
    E.wr,
    E.ck,
  ],
  conflict: [
    bK,
    plan('3 searches planned', [qRole, qNews, qNew]),
    ...find3,
    E.lead,
    E.cpo,
    E.ray,
    E.rize,
    { ...E.who, out: 'Title doesn’t match the one you entered', bad: 1 },
  ],
  hold: [
    brief('Khilan Haria', 'Looking for a link to warehouses, carriers or loading docks'),
    plan('4 searches planned', [qRole, qNews, qNew, qDock]),
    ...find3,
    S1(qDock, ['a link to loading docks', 'Look for anything connected to your offer'], []),
    E.lead,
    E.cpo,
    E.ray,
    E.rize,
    E.who,
    { ...E.cmp, out: 'No finding connects to your offer', bad: 1 },
  ],
  shashank: [
    brief('Shashank Kumar', 'Looking for an assistant that hands work to people'),
    plan('2 searches planned', ['Shashank Kumar Razorpay leadership', 'Razorpay Shashank Kumar AI company registration']),
    S1('Shashank Kumar Razorpay leadership', ['Shashank’s role', 'Confirm who he is and what he does now'], ['lead']),
    S1(
      'Razorpay Shashank Kumar AI company registration',
      ['news linked to his work', 'Find a recent event connected to him'],
      ['rize', 'ray'],
    ),
    R('lead', 'Find Shashank’s current title', 'Lists Shashank as MD and Co-founder'),
    R('rize', 'Find what was launched and who is quoted', '1 finding: experts review each application'),
    R('ray', 'Compare another assistant story', '1 finding: refund requests'),
    { ...E.who, what: 'Shashank’s title and the people quoted', out: 'Title confirmed. Rize quotes Shashank. RAY quotes Khilan Haria.' },
    { ...E.cmp, out: 'Rize registration chosen' },
    E.wr,
    E.ck,
  ],
  ambiguous: [
    brief('S. Kumar', 'The name is incomplete, so identity comes first'),
    plan('1 search planned', ['S. Kumar Razorpay leadership']),
    S1('S. Kumar Razorpay leadership', ['S. Kumar at Razorpay', 'Confirm who this is'], ['lead']),
    R('lead', 'Look for a matching name', 'Lists Shashank Kumar'),
    { ...E.who, what: 'Whether Shashank Kumar is S. Kumar', out: 'An initial isn’t enough to confirm him', bad: 1 },
  ],
  failed: [bK, plan('3 searches planned', [qRole, qNews, qNew]), { ...find3[0], hits: [], out: 'Search timed out', bad: 1 }],
};
const OUT = {
  khilan: 'review',
  partial: 'review',
  shashank: 'review',
  conflict: 'confirm',
  ambiguous: 'who',
  hold: 'hold',
  failed: 'failed',
};
const COUNT = {
  khilan: '3 searches, 4 pages read, 1 repeat grouped',
  partial: '3 searches, 3 pages read, 1 unavailable, 1 repeat grouped',
  conflict: '3 searches, 4 pages read, 1 repeat grouped',
  hold: '4 searches, 4 pages read, 1 repeat grouped',
  shashank: '2 searches, 3 pages read',
  ambiguous: '1 search, 1 page read',
  failed: '1 search, no pages read',
};

/* ---------- Drafts.  fact = has a source, idea = our suggestion, offer = from the brief ---------- */
const ASK = (p) => `We build tests like these for AI assistants. Would it help if I sent over three more examples for ${p}?`;
const DRAFT = {
  'k/refund': [
    'Refund requests on RAY',
    [
      [0, 'Hi Khilan,'],
      ['fact', 'I saw that merchants can ask RAY for a refund on WhatsApp.'],
      ['idea', 'One pair I’d test is “Can I refund this payment?” and “Please refund this payment.” Only the second asks RAY to act.'],
      ['offer', ASK('RAY')],
    ],
  ],
  'k/settle': [
    'Settlement requests on RAY',
    [
      [0, 'Hi Khilan,'],
      ['fact', 'I read your comment about RAY helping merchants stay ahead of a settlement.'],
      [
        'idea',
        'One pair I’d test is “Tell me when this settles” and “Settle this today.” The first asks for an update. The second asks RAY to act.',
      ],
      ['offer', ASK('RAY')],
    ],
  ],
  's/rize': [
    'Replaced documents in Rize applications',
    [
      [0, 'Hi Shashank,'],
      ['fact', 'I read that Razorpay experts review Rize applications and handle the final filing.'],
      [
        'idea',
        'One case I’d test is a founder replacing a document after the assistant has prepared the application. What should the reviewer see?',
      ],
      ['offer', ASK('Rize')],
    ],
  ],
};
const EX = [
  ['khilan', 'Khilan Haria', CPO, { name: 'Khilan Haria', company: 'Razorpay', title: CPO, domain: 'razorpay.com', offer: OFFER }],
  ['shashank', 'Shashank Kumar', MD, { name: 'Shashank Kumar', company: 'Razorpay', title: MD, domain: 'razorpay.com', offer: OFFER }],
  [
    'conflict',
    'Khilan Haria',
    'Outdated title',
    { name: 'Khilan Haria', company: 'Razorpay', title: OLD, domain: 'razorpay.com', offer: OFFER },
  ],
];
const LOGO =
  '<svg class="mk" viewBox="0 0 24 24" aria-hidden="true"><path class="mk-s" d="M12 9 23 15.3 12 21.6 1 15.3Z"/><path class="mk-i" d="M4.3 2h2.4v13.3H4.3zM17.3 2h2.4v13.3h-2.4z"/></svg>';
