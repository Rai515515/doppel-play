// The championship: five chapters of five encounters. Pure data.
//
// type    ko      knock the rival out N times (they respawn)
//         wipe    knock out every opponent once; you have `lives`
//         waves   clear N waves; you have `lives`
//         holdout stay standing until the clock runs out
//         core    hold the centre to 100%
// foes    [fighter, temperament, extra]   temperament: see STYLES
// par     seconds for the speed star

export const STYLES = {
  rookie: { dist: 320, approach: 0.55, strafe: 0.3, dodge: 0.12, lead: 0.1, acc: 0.42, superHp: 0.8, bush: 0.08, fire: 0.65 },
  rusher: { dist: 120, approach: 0.95, strafe: 0.55, dodge: 0.3, lead: 0.3, acc: 0.55, superHp: 0.85, bush: 0.03, fire: 1.25 },
  camper: { dist: 390, approach: 0.25, strafe: 0.4, dodge: 0.4, lead: 0.45, acc: 0.55, superHp: 0.4, bush: 0.7, fire: 0.75 },
  sniper: { dist: 620, approach: 0.2, strafe: 0.7, dodge: 0.35, lead: 0.85, acc: 0.6, superHp: 0.55, bush: 0.1, fire: 0.65 },
  veteran: { dist: 300, approach: 0.6, strafe: 1.1, dodge: 0.45, lead: 0.65, acc: 0.62, superHp: 0.5, bush: 0.15, fire: 1.0 },
  guard: { dist: 180, approach: 0.7, strafe: 0.35, dodge: 0.2, lead: 0.3, acc: 0.55, superHp: 0.7, bush: 0.05, fire: 1.0 },
};
const E = (id, name, teaches, brief, arena, type, foes, o = {}) => ({ id, name, teaches, brief, arena, type, foes: foes.map(([b, style, x]) => ({ brawler: b, style, ...(x || {}) })), ...o });
const weak = { hpMult: 0.6, dmgMult: 0.75 };
const boss = (name, hp, adds, add, x = {}) => ({ name, hpMult: hp, dmgMult: 1.05, scale: 1.45, boss: { adds, add }, ...x });

export const CHAPTERS = [
  {
    id: 1, name: 'Initiation', blurb: 'Learn to move, shoot and use your skill.', unlocks: 'guardian',
    encounters: [
      E('c1-1', 'First Contact', 'Move and shoot', 'Knock the sparring bot out twice. Your attacks fire on their own when a target is in reach.', 'classic', 'ko', [['blaster', 'rookie', weak]], { koToWin: 2, par: 60, trapTier: -1 }),
      E('c1-2', 'Close Call', 'Use your skill', 'A charger wants to get in your face. Press SKILL when it does.', 'classic', 'ko', [['brute', 'rookie', weak]], { koToWin: 2, par: 75, trapTier: -1 }),
      E('c1-3', 'Long Lane', 'Break line of sight', 'A marksman holds the lanes. Walls stop shots: use them to get close.', 'crossroads', 'ko', [['lancer', 'sniper', weak]], { koToWin: 2, par: 80, trapTier: -1 }),
      E('c1-4', 'Outnumbered', 'Clone cards', 'Three scrappers. Drag a clone card onto your half to even the odds.', 'foundry', 'wipe', [['blaster', 'rookie', weak], ['volt', 'rookie', weak], ['phantom', 'rookie', weak]], { lives: 2, par: 75, trapTier: 0 }),
      E('c1-5', 'The Gatekeeper', 'Boss', 'The Gatekeeper blocks the way. Watch its Quake and keep your distance.', 'classic', 'wipe', [['guardian', 'guard', boss('Gatekeeper', 1.9, 1, 'blaster')]], { lives: 2, par: 90, trapTier: 0 }),
    ],
  },
  {
    id: 2, name: 'Tactical Combat', blurb: 'Ranged rivals and a floor that bites.', unlocks: 'duelist',
    encounters: [
      E('c2-1', 'Crossfire', 'Pick a target', 'Two shooters on the docks. Take one out before the other lines you up.', 'docks', 'wipe', [['lancer', 'sniper'], ['blaster', 'camper', weak]], { lives: 2, par: 75, trapTier: 0 }),
      E('c2-2', 'Thin Ice', 'Slick floor', 'The patches keep you sliding and the Trapper keeps laying snares.', 'frost', 'ko', [['trapper', 'camper']], { koToWin: 3, par: 90, trapTier: 0 }),
      E('c2-3', 'Live Wire', 'Hold the centre', 'Charge the core before Volt does. Beams run on a timer.', 'reactor', 'core', [['volt', 'veteran']], { allies: [['medic', 'camper']], par: 80, trapTier: 1 }),
      E('c2-4', 'Cold Snap', 'Survive', 'Stay standing for 60 seconds against a mage who never runs out of patience.', 'frost', 'holdout', [['elementalist', 'camper', { hpMult: 1.4 }]], { time: 60, par: 60, trapTier: 1 }),
      E('c2-5', 'Siegemaster', 'Boss', 'The Siegemaster fortifies the reactor. Break the sentries, then the builder.', 'reactor', 'wipe', [['engineer', 'camper', boss('Siegemaster', 2.3, 2, 'blaster')]], { lives: 2, par: 110, trapTier: 1 }),
    ],
  },
  {
    id: 3, name: 'Advanced Combat', blurb: 'Elite rivals who work together.', unlocks: 'engineer',
    encounters: [
      E('c3-1', 'Hunter and Healer', 'Focus the support', 'The Medic keeps the Phantom alive. Decide who goes first.', 'jungle', 'wipe', [['phantom', 'rusher'], ['medic', 'camper']], { allies: [['guardian', 'guard']], lives: 2, par: 85, trapTier: 1 }),
      E('c3-2', 'Blade to Blade', 'Parry and punish', 'A duelist who reads you. Do not swing into the parry.', 'crossroads', 'ko', [['duelist', 'veteran', { hpMult: 1.15 }]], { koToWin: 3, par: 90, trapTier: 1 }),
      E('c3-3', 'The Wall', 'Crack a formation', 'Shield in front, rifle behind, medic in the back.', 'citadel', 'wipe', [['guardian', 'guard'], ['lancer', 'sniper'], ['medic', 'camper']], { allies: [['blaster', 'veteran'], ['volt', 'veteran']], lives: 2, par: 100, trapTier: 1 }),
      E('c3-4', 'Red Zone', 'Contest the core', 'A Berserker guards the plaza. It hits harder the more you hurt it.', 'crossroads', 'core', [['berserker', 'rusher'], ['volt', 'veteran']], { allies: [['engineer', 'camper']], par: 100, trapTier: 2 }),
      E('c3-5', 'The Twins', 'Boss pair', 'Two assassins, one mind. Keep your back to a wall.', 'jungle', 'wipe', [['duelist', 'veteran', boss('Left Twin', 1.6, 0, null, { scale: 1.15 })], ['phantom', 'veteran', boss('Right Twin', 1.6, 1, 'phantom', { scale: 1.15 })]], { allies: [['medic', 'camper']], lives: 3, par: 110, trapTier: 2 }),
    ],
  },
  {
    id: 4, name: 'Survival', blurb: 'Waves, hazards and no quiet moments.', unlocks: 'berserker',
    encounters: [
      E('c4-1', 'First Wave', 'Manage energy', 'Clear five waves. Spend clone cards when a wave is thick, not before.', 'foundry', 'waves', [['blaster', 'rookie']], { waveGoal: 5, lives: 3, par: 110, trapTier: 0 }),
      E('c4-2', 'No Cover', 'Keep moving', 'Survive 75 seconds against a pack in the Overgrowth.', 'jungle', 'holdout', [['berserker', 'rusher'], ['trapper', 'camper']], { allies: [['medic', 'camper']], time: 75, lives: 2, par: 75, trapTier: 2 }),
      E('c4-3', 'Meltdown', 'Fight the floor too', 'Six waves in the reactor with the beams running.', 'reactor', 'waves', [['volt', 'veteran']], { allies: [['guardian', 'guard']], waveGoal: 6, lives: 3, par: 150, trapTier: 1 }),
      E('c4-4', 'Last Stand', 'Two lives', 'Four rivals, two lives, no retreat.', 'docks', 'wipe', [['blaster', 'veteran'], ['brute', 'rusher'], ['lancer', 'sniper'], ['engineer', 'camper']], { allies: [['medic', 'camper'], ['duelist', 'veteran']], lives: 2, par: 120, trapTier: 2 }),
      E('c4-5', 'Ravager', 'Boss', 'The Ravager only gets worse as it bleeds. Save your Super for the end.', 'foundry', 'wipe', [['berserker', 'rusher', boss('Ravager', 3, 2, 'brute')]], { allies: [['medic', 'camper']], lives: 3, par: 120, trapTier: 2 }),
    ],
  },
  {
    id: 5, name: 'Championship', blurb: 'The best in the circuit, and then yourself.', unlocks: 'trapper',
    encounters: [
      E('c5-1', 'Quarter Final', 'Precision', 'The circuit marksman does not miss a standing target.', 'docks', 'ko', [['lancer', 'sniper', { hpMult: 1.2, dmgMult: 1.05 }]], { koToWin: 3, par: 90, trapTier: 2 }),
      E('c5-2', 'Semi Final', 'Team fight', 'Three against three under the lights.', 'citadel', 'ko', [['elementalist', 'veteran'], ['guardian', 'guard'], ['medic', 'camper']], { allies: [['berserker', 'rusher'], ['medic', 'camper']], koToWin: 7, par: 120, trapTier: 2 }),
      E('c5-3', 'Bare Hands', 'No clone cards', 'Just you and the duel champion. No cards on either side.', 'citadel', 'ko', [['duelist', 'veteran', { hpMult: 1.25 }]], { koToWin: 3, par: 100, trapTier: 2, mods: { noCards: true } }),
      E('c5-4', 'The Old Guard', 'Everything at once', 'Three past champions. Two lives.', 'frost', 'wipe', [['elementalist', 'veteran', { hpMult: 1.3 }], ['trapper', 'camper', { hpMult: 1.3 }], ['phantom', 'rusher', { hpMult: 1.3 }]], { allies: [['guardian', 'guard']], lives: 2, par: 120, trapTier: 2 }),
      E('c5-5', 'Your Doppel', 'Final boss', 'The champion is a clone that learned from you. It plays your fighter, your way.', 'citadel', 'wipe', [['blaster', 'veteran', boss('Your Doppel', 2.4, 2, null, { mirror: true, scale: 1.3 })]], { lives: 3, par: 150, trapTier: 2 }),
    ],
  },
];
export const ENCOUNTERS = CHAPTERS.flatMap((c) => c.encounters.map((e) => ({ ...e, chapter: c.id })));
export const encounterById = (id) => ENCOUNTERS.find((e) => e.id === id) || null;

export const STAR_TEXT = ['Win', 'Lose no lives', (e) => (e.type === 'holdout' ? 'Finish above half health' : `Finish in ${e.par}s`)];
export const starText = (e, i) => (typeof STAR_TEXT[i] === 'function' ? STAR_TEXT[i](e) : STAR_TEXT[i]);
// which stars one finished attempt earned, as a bitmask
export function starsFor(e, r) {
  if (r.result !== 'win') return 0;
  let bits = 1;
  if (!r.match.downs) bits |= 2;
  if (e.type === 'holdout' ? r.hpLeft >= 0.5 : r.match.seconds <= e.par) bits |= 4;
  return bits;
}
export const starCount = (bits) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
// an encounter opens once the one before it has been won
export function isOpen(progress, id) {
  const i = ENCOUNTERS.findIndex((e) => e.id === id);
  return i === 0 || (i > 0 && !!((progress || {})[ENCOUNTERS[i - 1].id] & 1));
}
export const chapterCleared = (progress, c) => CHAPTERS[c - 1].encounters.every((e) => (progress || {})[e.id] & 1);
export const totalStars = (progress) => ENCOUNTERS.reduce((a, e) => a + starCount((progress || {})[e.id] || 0), 0);
