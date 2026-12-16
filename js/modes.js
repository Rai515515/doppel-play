// Turns "what the player picked" into a match description. Pure functions (no DOM, no Phaser),
// so every mode can be checked in unit tests. A spec is handed to main.js to start.
import { BRAWLERS, BRAWLER_IDS, ARENAS, MAX_LEVEL } from './data.js';
import { PRESETS } from './clone.js';
import { POOL } from './cards.js';
import { atDifficulty, DIFF_INFO } from './difficulty.js';
import { STYLES, encounterById } from './campaign.js';
import { weekKey, dayKey } from './progress.js';

export function seeded(text) {
  let s = [...String(text)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
const temper = (rnd) => pick(rnd, ['rusher', 'camper', 'sniper', 'veteran', 'guard']);
// The temperament a fighter's bot gets in cups and modes, chosen by measurement
// (tools/sim.mjs --shipped): hanging back in a bush or at a distance lost heavily for
// most fighters. Where a fighter stands is still set by its role and weapon (ai.js).
// Some fare differently once opponents dodge more, so Hard and Expert pilot them differently.
export function styleFor(brawler, diff = 'normal') {
  const tough = diff === 'hard' || diff === 'expert';
  if (brawler === 'lancer') return tough ? 'veteran' : 'rusher';
  if (brawler === 'duelist') return tough ? 'sniper' : 'veteran';
  if (brawler === 'phantom') return tough ? 'guard' : 'veteran';
  if (brawler === 'trapper') return tough ? 'guard' : 'veteran';
  if (brawler === 'elementalist') return tough ? 'rusher' : 'veteran';
  if (brawler === 'guardian') return tough ? 'guard' : 'rusher';
  return BRAWLERS[brawler].attack.kind === 'melee' ? 'guard' : 'veteran';
}
const bot = (brawler, style, diff, level = 1, extra = {}) => ({
  name: extra.name || BRAWLERS[brawler].name, brawler, level,
  style: atDifficulty({ ...(typeof style === 'string' ? STYLES[style] : style) }, diff), ...extra,
});

// ---------- mutators (events, challenges, custom) ----------
export const MUTATORS = {
  glass:  { name: 'Glass Cannons', desc: 'Everyone hits 50% harder and has 30% less health.', mods: { dmg: 1.5, hp: 0.7 } },
  surge:  { name: 'Super Surge', desc: 'Supers charge twice as fast.', mods: { charge: 2 } },
  rush:   { name: 'Overclocked', desc: 'Everyone moves 25% faster.', mods: { speed: 1.25 } },
  drill:  { name: 'Skill Drill', desc: 'Skills recharge twice as fast.', mods: { cd: 0.5 } },
  titans: { name: 'Titans', desc: 'Everyone has 60% more health.', mods: { hp: 1.6 } },
  solo:   { name: 'No Backup', desc: 'No clone cards on either side.', mods: { noCards: true } },
  bleed:  { name: 'No Second Wind', desc: 'Health does not come back by itself.', mods: { noRegen: true } },
};

// ---------- campaign ----------
export function campaignSpec(id, profile, diff) {
  const e = encounterById(id);
  if (!e) return null;
  const level = Math.min(MAX_LEVEL, e.chapter);
  const mine = profile.selected;
  const foe = (f) => {
    const x = { ...f };
    delete x.brawler; delete x.style;
    if (f.mirror) return bot(mine, profile.mirrorStyle || STYLES.veteran, diff, Math.max(level, profile.levels[mine]), x);
    return bot(f.brawler, f.style, diff, level, x);
  };
  const enemies = e.foes.map(foe);
  const gameMode = { ko: e.foes.length > 1 || (e.allies || []).length ? 'duo' : 'duel', wipe: 'wipe', waves: 'survival', holdout: 'holdout', core: 'core' }[e.type];
  return {
    kind: 'campaign', id: e.id, title: e.name, brief: e.brief, arena: e.arena, gameMode, difficulty: diff,
    enemy: enemies[0], foes: enemies.slice(1),
    allies: (e.allies || []).map(([b, s]) => ({ ...bot(b, s, diff === 'easy' ? 'normal' : diff, level), name: `Ally ${BRAWLERS[b].name}` })),
    koToWin: e.koToWin, lives: e.lives, waveGoal: e.waveGoal, time: e.type === 'holdout' ? e.time : e.type === 'waves' ? 1e6 : 180,
    trapTier: e.trapTier, mods: e.mods || {},
  };
}

// ---------- quick match ----------
export const QUICK_MODES = {
  duel: { name: 'Duel', blurb: '1 v 1, first to 3', arena: 'classic' },
  duo: { name: 'Mirror Duo', blurb: '2 v 2 with your clone, first to 5', arena: 'foundry' },
  core: { name: 'Core Rush', blurb: 'Hold the centre to 100%', arena: 'crossroads' },
  survival: { name: 'Survival', blurb: 'Waves until you run out of lives', arena: 'foundry' },
};

// ---------- tournament: eight fighters, three rounds ----------
export function newCup(brawler, diff, seed) {
  const rnd = seeded('cup' + seed);
  const others = BRAWLER_IDS.filter((b) => b !== brawler).map((b) => [rnd(), b]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 7);
  return { brawler, diff, seed, round: 0, field: [brawler, ...others] };
}
export const CUP_ROUNDS = ['Quarter final', 'Semi final', 'Final'];
export const cupOpponent = (cup) => cup.field[[1, 2 + (cup.seed % 2), 4 + (cup.seed % 4)][cup.round]];
export function cupSpec(cup) {
  const b = cupOpponent(cup);
  return { kind: 'cup', id: 'cup', title: CUP_ROUNDS[cup.round], arena: cup.round === 2 ? 'citadel' : cup.round ? 'docks' : 'classic', gameMode: 'duel', difficulty: cup.diff,
    player: cup.brawler, enemy: bot(b, styleFor(b, cup.diff), cup.diff, cup.round + 1, { name: BRAWLERS[b].name }), koToWin: cup.round === 2 ? 3 : 2, trapTier: cup.round, mods: {} };
}

// ---------- gauntlet: one rival after another, wounds carry over ----------
export const GAUNTLET_HEAL = 0.3;
export function gauntletSpec(run) {
  const rnd = seeded('gauntlet' + run.seed);
  const order = BRAWLER_IDS.map((b) => [rnd(), b]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const b = order[run.step % order.length];
  const lap = Math.floor(run.step / order.length);
  return { kind: 'gauntlet', id: 'gauntlet', title: `Gauntlet ${run.step + 1}`, arena: pick(seeded(`${run.seed}:${run.step}`), Object.keys(ARENAS)), gameMode: 'wipe', difficulty: run.diff,
    player: run.brawler, hpCarry: run.hp, enemy: bot(b, styleFor(b, run.diff), run.diff, Math.min(MAX_LEVEL, 1 + Math.floor(run.step / 3) + lap)), lives: 1, time: 150,
    trapTier: Math.min(2, Math.floor(run.step / 3)), mods: { noCards: true, noRegen: true } };
}

// ---------- daily and weekly challenges: the same for everyone, seeded by date ----------
export function dailySpec(date, diff) {
  const key = dayKey(date), rnd = seeded('daily' + key);
  const player = pick(rnd, BRAWLER_IDS), mut = pick(rnd, Object.keys(MUTATORS)), arena = pick(rnd, Object.keys(ARENAS));
  const foe = pick(rnd, BRAWLER_IDS.filter((b) => b !== player));
  return { kind: 'daily', id: 'daily:' + key, title: 'Daily Challenge', arena, gameMode: 'duel', difficulty: diff, player, mutator: mut,
    enemy: bot(foe, styleFor(foe, diff), diff, 2), koToWin: 3, trapTier: 1, mods: MUTATORS[mut].mods,
    brief: `Play ${BRAWLERS[player].name} against ${BRAWLERS[foe].name}. ${MUTATORS[mut].name}: ${MUTATORS[mut].desc}`,
    reward: { coins: 120, shards: 20, xp: 60 } };
}
export function weeklySpec(date, diff) {
  const key = weekKey(date), rnd = seeded('weekly' + key);
  const player = pick(rnd, BRAWLER_IDS), mut = pick(rnd, Object.keys(MUTATORS)), arena = pick(rnd, Object.keys(ARENAS));
  return { kind: 'weekly', id: 'weekly:' + key, title: 'Weekly Challenge', arena, gameMode: 'survival', difficulty: diff, player, mutator: mut,
    enemy: bot('blaster', 'rookie', diff), waveGoal: 8, lives: 3, time: 1e6, trapTier: 0, mods: MUTATORS[mut].mods,
    brief: `Clear 8 waves as ${BRAWLERS[player].name}. ${MUTATORS[mut].name}: ${MUTATORS[mut].desc}`,
    reward: { coins: 400, shards: 80, xp: 200 } };
}

// ---------- special events: a rotating rule set, a new one each week ----------
export const EVENTS = [
  { id: 'brawl', name: 'Melee Mayhem', desc: 'Blades and hammers only. 2 v 2.', gameMode: 'duo', arena: 'citadel', mutator: 'titans', foes: ['berserker', 'guardian'], allies: ['duelist'] },
  { id: 'storm', name: 'Storm Front', desc: 'Casters on ice with Supers flowing.', gameMode: 'duel', arena: 'frost', mutator: 'surge', foes: ['elementalist'] },
  { id: 'heist', name: 'Core Heist', desc: 'Fast feet, one core.', gameMode: 'core', arena: 'reactor', mutator: 'rush', foes: ['trapper', 'volt'], allies: ['engineer'] },
  { id: 'glass', name: 'Glass Arena', desc: 'Two hits and you are gone.', gameMode: 'duel', arena: 'docks', mutator: 'glass', foes: ['lancer'] },
];
export function eventFor(date) { const k = weekKey(date), n = +k.split('-W')[1] + +k.split('-W')[0] * 53; return EVENTS[n % EVENTS.length]; }
export function eventSpec(date, diff) {
  const E = eventFor(date);
  const list = E.foes.map((b) => bot(b, styleFor(b, diff), diff, 2));
  return { kind: 'event', id: `event:${weekKey(date)}`, title: E.name, brief: `${E.desc} ${MUTATORS[E.mutator].desc}`, arena: E.arena, gameMode: E.gameMode, difficulty: diff, mutator: E.mutator,
    enemy: list[0], foes: list.slice(1), allies: (E.allies || []).map((b) => ({ ...bot(b, styleFor(b, diff), diff, 2), name: `Ally ${BRAWLERS[b].name}` })),
    koToWin: E.gameMode === 'duo' ? 5 : 3, trapTier: 1, mods: MUTATORS[E.mutator].mods, reward: { coins: 200, shards: 40, xp: 100 } };
}

// ---------- custom and training: anything goes, nothing is earned ----------
export const CUSTOM_DEFAULT = { gameMode: 'duel', arena: 'classic', foe: 'blaster', allies: 0, foes: 1, mutator: '', traps: 1, difficulty: 'normal', score: 3 };
export function customSpec(c, rnd = seeded(JSON.stringify(c))) {
  const o = { ...CUSTOM_DEFAULT, ...c };
  const foe = BRAWLERS[o.foe] ? o.foe : 'blaster';
  const team = [foe, ...Array.from({ length: Math.max(0, Math.min(3, o.foes) - 1) }, () => pick(rnd, BRAWLER_IDS))];
  const list = team.map((b) => bot(b, styleFor(b, o.difficulty), o.difficulty, 1));
  const gameMode = ['duel', 'duo', 'core', 'survival', 'wipe'].includes(o.gameMode) ? o.gameMode : 'duel';
  return { kind: 'custom', id: 'custom', title: 'Custom Match', arena: ARENAS[o.arena] ? o.arena : 'classic', gameMode, difficulty: o.difficulty,
    enemy: list[0], foes: list.slice(1), allies: Array.from({ length: Math.max(0, Math.min(2, o.allies)) }, () => { const b = pick(rnd, BRAWLER_IDS); return { ...bot(b, styleFor(b), 'normal'), name: `Ally ${BRAWLERS[b].name}` }; }),
    koToWin: o.score, lives: gameMode === 'wipe' ? 2 : undefined, time: gameMode === 'survival' ? 1e6 : 180, trapTier: o.traps, mods: o.mutator ? MUTATORS[o.mutator]?.mods || {} : {} };
}
export function practiceSpec(o = {}) {
  const foe = BRAWLERS[o.foe] ? o.foe : 'brute';
  return { kind: 'practice', id: 'practice', title: 'Training', arena: o.arena || 'classic', gameMode: 'practice', difficulty: o.difficulty || 'normal',
    enemy: bot(foe, o.fight ? styleFor(foe, o.difficulty) : PRESETS.easy, o.difficulty || 'normal', 1, { name: o.fight ? 'Sparring bot' : 'Target', hpMult: 2 }),
    time: 999, trapTier: -1, mods: {}, practice: { infinite: !!o.infinite, immortal: true, passive: !o.fight } };
}

// coins from a plain match, scaled by difficulty so harder play pays more
export const matchCoins = (r, diff) => Math.round(((r.result === 'win' ? 25 : r.result === 'draw' ? 15 : 10) + 3 * Math.min(20, r.playerKOs || 0)) * (DIFF_INFO[diff] || DIFF_INFO.normal).coins);
export const POOL_IDS = POOL.map((c) => c.id);
