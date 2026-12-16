// "What did my clone learn?" — only numbers that were really recorded from the
// player's own matches. Anything never measured is listed as such, not filled in.
import { PRESETS } from './clone.js';

const pct = (v) => Math.round(v * 100) + '%';
const W = [5, 4, 3, 2, 1]; // same weighting the clone itself uses

export const METRICS = [
  { key: 'approach', group: 'Style', label: 'Pushes forward', max: 1, show: pct },
  { key: 'dist', group: 'Style', label: 'Fighting range', max: 700, show: (v) => `${Math.round(v)} px` },
  { key: 'fire', group: 'Style', label: 'Shots per second', max: 2, show: (v) => v.toFixed(2) },
  { key: 'strafe', group: 'Movement', label: 'Direction switches /s', max: 2, show: (v) => v.toFixed(2) },
  { key: 'dodge', group: 'Movement', label: 'Bullets side-stepped', max: 1, show: pct },
  { key: 'bush', group: 'Movement', label: 'Time in bushes', max: 1, show: pct },
  { key: 'react', group: 'Movement', label: 'Reaction to a shot', max: 0.5, show: (v) => `${v.toFixed(2)} s`, typical: 0.28 },
  { key: 'caution', group: 'Movement', label: 'Backs off when hurt', max: 1, show: pct, typical: 0.45 },
  { key: 'tNear', group: 'Targeting', label: 'Shoots the closest', max: 1, show: pct },
  { key: 'tLow', group: 'Targeting', label: 'Finishes the weakest', max: 1, show: pct },
  { key: 'tThreat', group: 'Targeting', label: 'Returns fire', max: 1, show: pct },
  { key: 'tCard', group: 'Targeting', label: 'Goes for clones', max: 1, show: pct },
  { key: 'superHp', group: 'Super', label: 'Fires Super at enemy HP', max: 1, show: pct },
  { key: 'sManual', group: 'Super', label: 'Drag-aims the Super', max: 1, show: pct },
  { key: 'sLead', group: 'Super', label: 'Super lead on movers', max: 1.3, show: pct },
  { key: 'bait', group: 'Super', label: 'Baits into traps', max: 1, show: pct },
  { key: 'skillUse', group: 'Skill', label: 'Presses skill promptly', max: 1, show: pct, typical: 0.45 },
  { key: 'skillHp', group: 'Skill', label: 'Skill at your HP', max: 1, show: pct, typical: 0.6 },
  { key: 'acc', group: 'Aim', label: 'Shots that hit', max: 1, show: pct },
  { key: 'lead', group: 'Aim', label: 'Leads moving targets', max: 1.3, show: pct },
];

export function measured(history, key) {
  let s = 0, w = 0, n = 0;
  (history || []).slice(0, 5).forEach((h, i) => { if (h && h[key] != null && isFinite(h[key])) { s += h[key] * W[i]; w += W[i]; n++; } });
  return n ? { value: s / w, matches: n } : null;
}

// rows for the comparison: you (measured) next to a typical Normal bot
export function cloneReport(history) {
  return METRICS.map((m) => {
    const got = measured(history, m.key);
    const frac = (v) => Math.max(0, Math.min(1, v / m.max));
    const typical = m.typical ?? PRESETS.normal[m.key];
    return { ...m, typical, typicalFrac: frac(typical),
      value: got ? got.value : null, matches: got ? got.matches : 0, frac: got ? frac(got.value) : 0,
      text: got ? m.show(got.value) : 'not measured yet', typicalText: m.show(typical) };
  });
}

const CHANGE = {
  approach: ['pushing forward more', 'holding back more'], dist: ['fighting from further away', 'getting closer'],
  fire: ['shooting more often', 'picking your shots'], strafe: ['switching direction more', 'moving in straighter lines'],
  dodge: ['dodging more', 'dodging less'], bush: ['using bushes more', 'staying in the open'],
  superHp: ['firing your Super earlier', 'saving your Super to finish'],
  skillUse: ['pressing your skill sooner', 'holding your skill back'],
  caution: ['backing off when hurt', 'staying in when hurt'],
};
// the two biggest things this match taught the clone, compared with what it knew before
export function matchLesson(before, rec) {
  if (!rec) return [];
  return Object.entries(CHANGE).map(([key, words]) => {
    const metric = METRICS.find((m) => m.key === key);
    const prev = before && before[key] != null ? before[key] : metric.typical ?? PRESETS.normal[key];
    if (rec[key] == null) return null;
    const d = (rec[key] - prev) / metric.max;
    return { key, size: Math.abs(d), text: words[d > 0 ? 0 : 1] };
  }).filter((x) => x && x.size > 0.08).sort((a, b) => b.size - a.size).slice(0, 2).map((x) => x.text);
}

export function feedbackSummary(feedback) {
  const out = { yes: 0, 'sort of': 0, no: 0, total: 0, recent: [] };
  for (const f of feedback || []) {
    if (!f || !(f.a === 'yes' || f.a === 'sort of' || f.a === 'no')) continue;
    out[f.a]++; out.total++;
  }
  out.recent = (feedback || []).filter((f) => f && typeof f.who === 'string').slice(-4).reverse();
  return out;
}
