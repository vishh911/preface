// Account fit, worked out from classified criteria by fixed rules. The model classifies each one and must cite a passage. It never picks the tier.
import { squash, fold, clip, keywords } from './text.js';
export const KINDS = ['must', 'prefer', 'exclude', 'note'];
export const MAX_RULES = 8;

/* Targeting arrives from the form already sorted and corrected by the user. This only tidies and limits it. */
export function cleanTargeting(p) {
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').slice(0, n) : '');
  const seen = new Set(), rules = [];
  for (const x of Array.isArray(p?.rules) ? p.rules : []) {
    const t = clip(str(x?.t, 400), 160), k = KINDS.includes(x?.k) ? x.k : 'prefer';
    if ((t.match(/[\p{L}\p{N}]/gu) || []).length < 2 || seen.has(fold(t))) continue;
    seen.add(fold(t));
    rules.push({ k, t });
  }
  // Requirements first, so the limit never drops one in favour of a preference
  const rank = { must: 0, exclude: 1, prefer: 2, note: 3 }, notes = rules.filter((r) => r.k === 'note').slice(0, 4);
  const kept = rules.filter((r) => r.k !== 'note').sort((a, b) => rank[a.k] - rank[b.k]);
  return { ideal: squash(str(p?.ideal, 400)), roles: squash(str(p?.roles, 200)), needs: str(p?.needs, 1500).trim(), rules: [...kept.slice(0, MAX_RULES), ...notes], over: Math.max(0, kept.length - MAX_RULES) };
}
export const sameTargeting = (a, b) => JSON.stringify([a.rules || [], fold(a.roles || '')]) === JSON.stringify([b.rules || [], fold(b.roles || '')]);

/* Criteria to check for a run: the user's own, or assumptions drawn from the offer, which are always marked as provisional */
export function criteria(p, assumed = []) {
  const own = (p.rules || []).filter((r) => r.k !== 'note');
  return own.length ? { prov: 0, list: own.map((r, i) => ({ id: 'r' + (i + 1), ...r })) } : { prov: 1, list: assumed.map((t) => clip(t, 120)).filter((t) => keywords(t).length).slice(0, 3).map((t, i) => ({ id: 'a' + (i + 1), k: 'assumed', t })) };
}
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
/* An exclusion is "contradicted" when a page shows it applies. Not finding evidence is always Uncertain, never a mismatch. */
const openLine = (open) => {
  const ex = open.filter((c) => c.k === 'exclude').length, no = open.length - ex;
  return [no && `${many(no, 'preference')} not confirmed`, ex && `${many(ex, 'exclusion')} still to check`].filter(Boolean).join(', ');
};
export function tier(list, prov) {
  const is = (s, ...k) => list.filter((c) => c.state === s && (!k.length || k.includes(c.k)));
  const live = list.filter((c) => c.state !== 'not_applicable'), must = live.filter((c) => c.k === 'must');
  const clash = is('contradicted', 'must', 'exclude'), soft = is('contradicted', 'prefer', 'assumed'), yes = is('supported', 'must', 'prefer', 'assumed'), open = is('uncertain');
  const out = (t, why) => ({ tier: t, why, block: !prov && clash.length ? clash[0].id : null });
  if (clash.length) return out(3, clash[0].k === 'exclude' ? `An exclusion applies: ${clash[0].t}` : `A must-have isn’t met: ${clash[0].t}`);
  if (soft.length && !yes.length) return out(3, `The pages contradict ${many(soft.length, prov ? 'assumption' : 'preference')} and support none`);
  if (!live.length) return out(0, 'There are no targeting criteria to compare this company with');
  if (!yes.length) return out(0, `The pages don’t say enough to judge this company against ${prov ? 'assumptions from your offer' : 'your criteria'}`);
  const wanted = live.filter((c) => c.k !== 'exclude'), missing = must.filter((c) => c.state !== 'supported');
  const strong = !soft.length && !missing.length && (must.length ? true : yes.length >= 2 && yes.length === wanted.length);
  if (strong) return out(1, must.length ? `${many(must.length, 'must-have is', 'must-haves are')} supported and nothing conflicts${open.length ? `. ${openLine(open)}` : ''}` : `${yes.length === 2 ? 'Both' : `All ${yes.length}`} ${prov ? 'assumptions' : 'preferences'} are supported`);
  const no = open.filter((c) => c.k !== 'exclude').length, ex = open.length - no;
  return out(2, [`${yes.length} of ${wanted.length} ${prov ? 'assumptions' : 'criteria'} supported`, soft.length && `${soft.length} contradicted`, no && `${no} not confirmed`].filter(Boolean).join(', ') + (ex ? `. ${many(ex, 'exclusion')} still to check` : ''));
}
export const TIER = ['Unknown', 'Tier 1 · Strong fit', 'Tier 2 · Potential fit', 'Tier 3 · Weak fit'];
