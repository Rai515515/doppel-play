// The four difficulty levels change how a bot decides and reacts, never its health or damage.
// reaction  seconds before it notices a change      acc / lead  aim quality
// dodge     chance to side-step a shot              skillIq     how well it times its skill
// adapt     reads a repetitive mover and changes its lead accordingly
export const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert'];
export const DIFF_INFO = {
  easy:   { name: 'Easy',   blurb: 'Slow to react, rarely dodges, seldom uses its skill.', coins: 0.8, trophies: [5, -3], cap: 150 },
  normal: { name: 'Normal', blurb: 'The intended fight.', coins: 1, trophies: [8, -5], cap: 450 },
  hard:   { name: 'Hard',   blurb: 'Dodges, blocks and leads its shots.', coins: 1.25, trophies: [10, -5], cap: 900 },
  expert: { name: 'Expert', blurb: 'Fast reactions, punishes habits, times every skill.', coins: 1.5, trophies: [12, -6], cap: Infinity },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TUNE = {
  easy:   { acc: 0.6,  dodge: 0.3,  lead: 0.25, fire: 0.75, reaction: [0.42, 0.55], skillIq: 0.12, adapt: false },
  normal: { acc: 0.9,  dodge: 0.85, lead: 0.85, fire: 0.95, reaction: [0.26, 0.36], skillIq: 0.45, adapt: false },
  hard:   { acc: 1.12, dodge: 1.3,  lead: 1.3,  fire: 1.1,  reaction: [0.19, 0.26], skillIq: 0.75, adapt: false },
  expert: { acc: 1.3,  dodge: 1.7,  lead: 1.7,  fire: 1.25, reaction: [0.15, 0.19], skillIq: 0.95, adapt: true },
};
// Above Easy, every bot moves out of the way of shots about half the time or more.
// With less, long-range fighters won far more often than short-range ones, who are
// shot while closing in (tools/sim.mjs --shipped). Aim and reactions still set the level.
export const evasion = (dodge, level) => (level === 'easy' ? dodge : 0.4 + 0.5 * dodge);
// Keep the personality (distance, aggression, habits); move the skill level.
export function atDifficulty(style, level) {
  const T = TUNE[level] || TUNE.normal;
  const acc = clamp((style.acc ?? 0.5) * T.acc, 0.2, 0.9);
  return {
    ...style,
    acc,
    dodge: clamp(evasion((style.dodge ?? 0.3) * T.dodge + (level === 'expert' ? 0.1 : 0), level), 0.03, 0.85),
    lead: clamp((style.lead ?? 0.3) * T.lead + (level === 'expert' ? 0.25 : 0), 0, 1.15),
    fire: clamp((style.fire ?? 0.85) * T.fire, 0.4, 1.8),
    reaction: clamp(0.4 - acc * 0.3, T.reaction[0], T.reaction[1]),
    skillIq: T.skillIq, adapt: T.adapt,
  };
}
