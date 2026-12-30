// The fighters, their weapons and the equipment. Pure data: no Phaser, no DOM.
// Order matters: share links store a fighter as its index, so only ever append.
//
// attack.kind  burst | shotgun | single | melee (instant arc, no projectile)
// skill        the signature ability on a cooldown (SKILL button)
// super        the ultimate, charged by landing hits (SUPER button)
// look         how the fighter is drawn: radius, projectile, muzzle, step weight
// unlock       trophies on the Trophy Road; chapter = also unlocked by clearing that campaign chapter

export const BRAWLERS = {
  blaster: {
    id: 'blaster', name: 'Blaster', role: 'Zoner', color: 0x3fa9ff, accent: 0xffd23f,
    desc: 'Mid range three-shot burst. Rolls out of trouble, finishes with a grenade.',
    hp: 3500, speed: 238, accel: 14, reload: 1.15, ammo: 3,
    attack: { kind: 'burst', count: 3, gap: 0.09, dmg: 445, range: 450, speed: 1000, size: 8, spread: 0.045 },
    superCharge: 0.13,
    skill: { kind: 'roll', name: 'Combat Roll', desc: 'Roll where you steer. No damage while rolling; reloads one shot.', cd: 6, dist: 170, time: 0.22, iframes: 0.3, ammo: 1 },
    super: { desc: 'Lob a grenade that bursts over walls.', kind: 'grenade', name: 'Siege Grenade', range: 390, radius: 125, dmg: 1500, fuse: 0.5 },
    look: { r: 23, bullet: 'std', muzzle: 8, step: 'mid' }, unlock: 0,
  },
  lancer: {
    id: 'lancer', name: 'Lancer', role: 'Marksman', color: 0x46e08a, accent: 0xe6fff2,
    desc: 'Longest reach, heavy single shots, thin armour. Vaults back to keep the lane.',
    hp: 2350, speed: 228, accel: 14, reload: 1.85, ammo: 3,
    attack: { kind: 'single', count: 1, dmg: 1020, range: 680, speed: 1500, size: 6, spread: 0 },
    superCharge: 0.32,
    skill: { kind: 'vault', name: 'Vault Back', desc: 'Leap away from your aim. Brief immunity.', cd: 8, dist: 200, time: 0.24, iframes: 0.2 },
    super: { desc: 'A rail shot that pierces everything in a line.', kind: 'beam', name: 'Piercing Line', range: 800, width: 34, dmg: 1650, windup: 0.22 },
    look: { r: 21, bullet: 'long', muzzle: 11, step: 'mid' }, unlock: 50,
  },
  brute: {
    id: 'brute', name: 'Brute', role: 'Tank', color: 0xff8a3d, accent: 0x5a2d0c,
    desc: 'Short-range scatter cannon and the thickest plating. Braces to shrug off a volley.',
    hp: 3650, speed: 236, accel: 11, reload: 1.3, ammo: 3,
    attack: { kind: 'shotgun', count: 5, dmg: 235, range: 240, speed: 1000, size: 6, spread: 0.55 },
    superCharge: 0.048,
    skill: { kind: 'brace', name: 'Brace', desc: 'Block: take 60% less damage for 1.4 s, but move slowly.', cd: 9, time: 1.4, reduce: 0.6, slow: 0.55 },
    super: { desc: 'Charge through rivals, knocking them aside.', kind: 'dash', name: 'Meteor Slam', range: 260, radius: 120, dmg: 1250, time: 0.24 },
    look: { r: 26, bullet: 'std', muzzle: 13, step: 'heavy' }, unlock: 150,
  },
  volt: {
    id: 'volt', name: 'Volt', role: 'Controller', color: 0x29e3ff, accent: 0xfff36b,
    desc: 'Bolts jump to a second target. Static burst shoves attackers off.',
    hp: 3000, speed: 236, accel: 15, reload: 1.2, ammo: 3,
    attack: { kind: 'single', count: 1, dmg: 740, range: 470, speed: 1200, size: 8, spread: 0.02, chain: { range: 230, mult: 0.6 } },
    superCharge: 0.17,
    skill: { kind: 'pulse', name: 'Static Burst', desc: 'Knock back everyone next to you.', cd: 8, radius: 140, dmg: 250, knock: 620, stun: 0.3 },
    super: { desc: 'A burst around you that stuns.', kind: 'stun', name: 'Stun Field', range: 390, radius: 140, dmg: 500, stun: 1.4, fuse: 0.35 },
    look: { r: 23, bullet: 'std', muzzle: 8, step: 'mid' }, unlock: 100,
  },
  phantom: {
    id: 'phantom', name: 'Phantom', role: 'Assassin', color: 0xb36bff, accent: 0x29e3ff,
    desc: 'Fast, fragile, deadly up close. Shadow-steps through fire and vanishes after a knockout.',
    hp: 2700, speed: 290, accel: 18, reload: 0.95, ammo: 3,
    attack: { kind: 'shotgun', count: 2, dmg: 480, range: 225, speed: 1250, size: 7, spread: 0.2 },
    superCharge: 0.11,
    skill: { kind: 'shadow', name: 'Shadow Step', desc: 'Blink a short way where you steer, untouchable while you do.', cd: 6.5, dist: 180, iframes: 0.35 },
    super: { desc: 'Teleport and leave a decoy behind.', kind: 'blink', name: 'Mirror Strike', range: 300, decoyHp: 900, decoyLife: 3 },
    invisAfterKO: 1,
    look: { r: 21, bullet: 'std', muzzle: 8, step: 'light' }, unlock: 200,
  },
  medic: {
    id: 'medic', name: 'Medic', role: 'Support', color: 0x7dff5a, accent: 0xffffff,
    desc: 'Light shot, healing aura, team shields. Keeps a squad standing.',
    hp: 3100, speed: 232, accel: 14, reload: 1.1, ammo: 3,
    attack: { kind: 'single', count: 1, dmg: 530, range: 440, speed: 1050, size: 7, spread: 0.03 },
    superCharge: 0.2,
    skill: { kind: 'patch', name: 'Field Patch', desc: 'Burst heal for you and nearby allies.', cd: 10, heal: 750, radius: 250 },
    super: { desc: 'Heal yourself and allies, with a short shield.', kind: 'shield', name: 'Aegis Bloom', amount: 1100, time: 4 },
    heal: { radius: 260, perSec: 210, self: 80 },
    look: { r: 23, bullet: 'std', muzzle: 8, step: 'mid' }, unlock: 250,
  },
  guardian: {
    id: 'guardian', name: 'Guardian', role: 'Defender', color: 0xffd23f, accent: 0x3fa9ff,
    desc: 'Hammer reach and a front shield that eats bullets. Quake stuns a crowd.',
    hp: 3900, speed: 240, accel: 12, reload: 1.15, ammo: 3,
    attack: { kind: 'melee', dmg: 620, range: 135, arc: 1.9, knock: 240 },
    superCharge: 0.13,
    skill: { kind: 'aegis', name: 'Front Shield', desc: 'For 2 s, block all shots coming from the front.', cd: 8, time: 2, arc: 2.3, slow: 0.75 },
    super: { desc: 'Slam the ground: damage and knockback all around.', kind: 'quake', name: 'Quake', radius: 240, dmg: 900, stun: 1.0, knock: 500 },
    look: { r: 25, bullet: 'std', muzzle: 0, step: 'heavy' }, unlock: 325, chapter: 1,
  },
  duelist: {
    id: 'duelist', name: 'Duelist', role: 'Duelist', color: 0xff3d8b, accent: 0xffffff,
    desc: 'Three-cut blade combo; the third hits hard. A timed parry turns the fight.',
    hp: 3450, speed: 282, accel: 17, reload: 0.85, ammo: 3,
    attack: { kind: 'melee', dmg: 480, range: 125, arc: 1.6, knock: 80, combo: { hits: 3, mult: 1.8, window: 2.2 } },
    superCharge: 0.11,
    skill: { kind: 'parry', name: 'Parry', desc: 'A short window: the next hit does nothing, stuns a close attacker and reflects shots.', cd: 6, window: 0.55, stun: 1.0 },
    super: { desc: 'A flurry of dashing cuts that jumps between rivals.', kind: 'bladedance', name: 'Blade Dance', range: 420, dashes: 3, dmg: 780, radius: 85, time: 0.14 },
    look: { r: 22, bullet: 'std', muzzle: 0, step: 'light' }, unlock: 475, chapter: 2,
  },
  engineer: {
    id: 'engineer', name: 'Engineer', role: 'Tactician', color: 0xffa726, accent: 0x29e3ff,
    desc: 'Rivet gun and deployable turrets. Holds ground others cannot.',
    hp: 3800, speed: 240, accel: 13, reload: 1.0, ammo: 3,
    attack: { kind: 'burst', count: 2, gap: 0.11, dmg: 500, range: 410, speed: 1000, size: 6, spread: 0.04 },
    superCharge: 0.14,
    skill: { kind: 'turret', name: 'Sentry', desc: 'Drop a turret that shoots on its own. One at a time.', cd: 9, hp: 1400, life: 12, dmg: 330, range: 380, every: 0.8 },
    super: { desc: 'Turret and rivet gun fire much faster for a while.', kind: 'overclock', name: 'Siege Sentry', hp: 2600, life: 12, dmg: 330, range: 520, every: 0.45 },
    look: { r: 23, bullet: 'std', muzzle: 8, step: 'mid' }, unlock: 400, chapter: 3,
  },
  berserker: {
    id: 'berserker', name: 'Berserker', role: 'Bruiser', color: 0xff3d3d, accent: 0x2a0505,
    desc: 'Cleaving axe that hits harder the more hurt they are. Trades health for speed.',
    hp: 3620, speed: 256, accel: 15, reload: 0.95, ammo: 3,
    attack: { kind: 'melee', dmg: 500, range: 140, arc: 2.3, knock: 140 },
    superCharge: 0.1,
    rage: 0.6, // up to +60% damage as health drops
    skill: { kind: 'bloodrush', name: 'Blood Rush', desc: 'Spend 10% health: run faster and heal from your hits for 3 s.', cd: 9, time: 3, speed: 1.35, lifesteal: 0.4, cost: 0.1 },
    super: { desc: 'Spin your axe, hitting everything near you.', kind: 'whirl', name: 'Whirlwind', time: 1.8, radius: 150, dmg: 330, tick: 0.3, speed: 1.15 },
    look: { r: 25, bullet: 'std', muzzle: 0, step: 'heavy' }, unlock: 550, chapter: 4,
  },
  trapper: {
    id: 'trapper', name: 'Trapper', role: 'Area denial', color: 0xa8d94a, accent: 0x2b3a0a,
    desc: 'Bolt thrower and hidden snares. Makes the floor the enemy.',
    hp: 2800, speed: 246, accel: 15, reload: 1.3, ammo: 3,
    attack: { kind: 'single', count: 1, dmg: 710, range: 520, speed: 1300, size: 6, spread: 0.01 },
    superCharge: 0.22,
    skill: { kind: 'snare', name: 'Snare', desc: 'Drop a hidden snare: it roots and hurts whoever steps on it. Up to 3.', cd: 5, life: 25, radius: 46, root: 1.3, dmg: 420, max: 3 },
    super: { desc: 'Scatter a ring of hidden mines.', kind: 'minefield', name: 'Minefield', range: 420, spread: 130, mines: 5, dmg: 620, radius: 70, arm: 0.7, life: 14 },
    look: { r: 22, bullet: 'long', muzzle: 8, step: 'light' }, unlock: 650, chapter: 5,
  },
  elementalist: {
    id: 'elementalist', name: 'Elementalist', role: 'Mage', color: 0xff7a1a, accent: 0x9ff3ff,
    desc: 'Burning orbs, a freezing nova and falling meteors.',
    hp: 2950, speed: 232, accel: 13, reload: 1.15, ammo: 3,
    attack: { kind: 'single', count: 1, dmg: 640, range: 480, speed: 1100, size: 13, spread: 0.01, burn: { dps: 130, time: 2 } },
    superCharge: 0.19,
    skill: { kind: 'frost', name: 'Frost Nova', desc: 'Chill and slow everyone around you.', cd: 9, radius: 180, dmg: 280, slow: 0.45, time: 2 },
    super: { desc: 'Call a meteor onto a marked spot after a short delay.', kind: 'meteor', name: 'Meteor Storm', range: 440, radius: 110, dmg: 900, strikes: 3, delay: 0.75, gap: 0.3 },
    look: { r: 23, bullet: 'orb', muzzle: 10, step: 'mid' }, unlock: 750,
  },
};
export const BRAWLER_IDS = ['blaster', 'lancer', 'brute', 'volt', 'phantom', 'medic', 'guardian', 'duelist', 'engineer', 'berserker', 'trapper', 'elementalist'];
export const STARTER_IDS = ['blaster', 'lancer', 'brute', 'volt', 'phantom', 'medic']; // the 3.2 roster

// ---------- weapons: a standard piece and two sidegrades per fighter ----------
// mod multiplies the attack: dmg, range, reload (higher = slower), spread, shot speed, move (fighter speed).
// trait changes how the attack behaves in the arena (see js/weapons.js). The standard piece has none,
// and every sidegrade pays for its trait somewhere.
// mastery = mastery rank needed; cost in coins.
const W = (name, desc, mod = {}, trait = null) => ({ name, desc, mod, trait });
const SETS = {
  blaster: [W('Burst Carbine', 'Balanced three-round burst.'),
    W('Longbarrel', 'Rounds hit harder the further they fly; weak up close.', { range: 1.1, dmg: 1.05 }, { ramp: 0.5 }),
    W('Close Quarters', 'Rounds hit hardest point-blank and fade with distance.', { dmg: 0.96, range: 0.86 }, { ramp: -0.45 })],
  lancer: [W('Rail Lance', 'One heavy round.'),
    W('Needle Lance', 'Hits slow the target. Lighter damage.', { reload: 0.82, dmg: 0.82 }, { slow: { f: 0.7, t: 0.9 } }),
    W('Siege Lance', 'Punches through everyone in a line. Slower to reload and walk.', { dmg: 1.08, reload: 1.1, move: 0.95 }, { pierce: true })],
  brute: [W('Scatter Cannon', 'Five heavy pellets.'),
    W('Slug Choke', 'Tight long pattern that knocks back.', { spread: 0.4, range: 1.2, dmg: 0.88 }, { knock: 130 }),
    W('Ricochet Drum', 'Pellets bounce off a wall once. Lighter damage.', { reload: 0.9, dmg: 0.98 }, { bounce: 1 })],
  volt: [W('Arc Gauntlets', 'Chaining bolt.'),
    W('Capacitor Coils', 'No chain: the bolt bursts and hits everything near the impact.', { reload: 1.08 }, { splash: { r: 95, mult: 0.5 } }),
    W('Relay Coils', 'The chain jumps twice. Weaker first hit.', { dmg: 0.98 }, { jumps: 2 })],
  phantom: [W('Twin Fangs', 'Two quick shards.'),
    W('Skipping Fangs', 'Shards fly further and bounce off walls.', { range: 1.2, dmg: 0.94 }, { bounce: 1 }),
    W('Thirsting Fangs', 'Heal for part of the damage dealt. Slower.', { dmg: 0.9, reload: 1.12, move: 0.95 }, { leech: 0.12 })],
  medic: [W('Pulse Pistol', 'Steady light shot.'),
    W('Lancet', 'Heal yourself for part of the damage dealt. Shorter range.', { dmg: 0.92, range: 0.9 }, { leech: 0.12 }),
    W('Beacon Caster', 'Hits send healing to your most hurt ally nearby.', { dmg: 0.88, reload: 1.08 }, { mend: { frac: 0.5, r: 320 } })],
  guardian: [W('Bastion Hammer', 'Wide, heavy swing.'),
    W('Frost Maul', 'Long reach; swings slow what they hit.', { range: 1.22, dmg: 0.86 }, { slow: { f: 0.65, t: 1.1 } }),
    W('Tower Hammer', 'Swings send enemies flying. Slower walk and swing.', { dmg: 1.08, move: 0.92, reload: 1.12 }, { knock: 620 })],
  duelist: [W('Edge Pair', 'Fast three-cut combo.'),
    W('Lunging Blade', 'Each swing steps into the target. Slower.', { dmg: 0.95, reload: 1.12 }, { lunge: 45 }),
    W('Drinking Blades', 'Cuts heal you. Lighter damage.', { dmg: 0.86 }, { leech: 0.2 })],
  engineer: [W('Rivet Gun', 'Two-round burst.'),
    W('Nail Driver', 'Nails go straight through bodies.', { range: 1.12, dmg: 0.97 }, { pierce: true }),
    W('Blast Rivets', 'Rivets burst on impact. Slower reload.', { dmg: 0.94, reload: 1.18 }, { splash: { r: 75, mult: 0.45 } })],
  berserker: [W('Cleaver Axe', 'Broad cleave.'),
    W('Great Axe', 'Huge knockback. Slower walk and swing.', { dmg: 1.04, reload: 1.1, move: 0.93 }, { knock: 500 }),
    W('Hatchets', 'Quick swings that pounce on the target. Lighter damage.', { reload: 0.82, dmg: 0.81 }, { lunge: 60 })],
  trapper: [W('Bolt Thrower', 'Accurate bolt.'),
    W('Barbed Repeater', 'Fast bolts that slow. Much lighter damage.', { reload: 0.78, dmg: 0.84 }, { slow: { f: 0.75, t: 0.7 } }),
    W('Arbalest', 'Bolts gain damage with distance. Slow reload.', { range: 1.1, dmg: 1.05, reload: 1.04 }, { ramp: 0.45 })],
  elementalist: [W('Ember Focus', 'Burning orb.'),
    W('Spark Focus', 'Fast orb that bounces off walls.', { speed: 1.3, dmg: 0.8 }, { bounce: 1 }),
    W('Magma Focus', 'The orb bursts and scorches a small area. Shorter range.', { dmg: 0.94, range: 0.86 }, { splash: { r: 105, mult: 0.5 } })],
};
export const WEAPON_UNLOCK = [{ mastery: 0, cost: 0 }, { mastery: 1, cost: 150 }, { mastery: 3, cost: 350 }];
export const WEAPONS = Object.fromEntries(Object.entries(SETS).map(([b, list]) => [b, list.map((w, i) => ({ id: `${b}.${i}`, brawler: b, ...w, ...WEAPON_UNLOCK[i] }))]));

// ---------- equipment: one slot, any fighter, always a trade ----------
export const GEAR = [
  { id: 'none', name: 'No equipment', desc: 'The fighter as designed.', mod: {}, cost: 0, level: 1 },
  { id: 'plating', name: 'Plating', desc: '+12% health, −6% move speed.', mod: { hp: 1.12, move: 0.94 }, cost: 120, level: 2 },
  { id: 'boots', name: 'Sprint Boots', desc: '+9% move speed, −8% health.', mod: { move: 1.09, hp: 0.92 }, cost: 150, level: 3 },
  { id: 'loader', name: 'Speed Loader', desc: 'Reload 12% faster, −7% damage.', mod: { reload: 0.88, dmg: 0.93 }, cost: 220, level: 5 },
  { id: 'capacitor', name: 'Capacitor', desc: 'Super charges 20% faster, −8% health.', mod: { charge: 1.2, hp: 0.92 }, cost: 300, level: 7 },
  { id: 'cell', name: 'Cooling Cell', desc: 'Skill recharges 20% faster, −7% damage.', mod: { cd: 0.8, dmg: 0.93 }, cost: 380, level: 9 },
];
export const gearById = (id) => GEAR.find((g) => g.id === id) || GEAR[0];
export const weaponById = (brawler, id) => (WEAPONS[brawler] || []).find((w) => w.id === id) || (WEAPONS[brawler] || [])[0];

// The fighter as they will actually play: base data with a weapon and equipment applied.
// Always returns a fresh object, so a match can never edit the tables above.
export function buildDef(brawler, weaponId, gearId) {
  const B = BRAWLERS[brawler] || BRAWLERS.blaster;
  const weapon = weaponById(B.id, weaponId), w = weapon.mod, g = gearById(gearId).mod;
  const mul = (k) => (w[k] ?? 1) * (g[k] ?? 1);
  const attack = { ...B.attack };
  attack.dmg = Math.round(attack.dmg * mul('dmg'));
  attack.range = Math.round(attack.range * mul('range'));
  if (attack.spread != null) attack.spread *= mul('spread');
  if (attack.speed != null) attack.speed = Math.round(attack.speed * mul('speed'));
  attack.trait = weapon.trait;
  if (weapon.trait && weapon.trait.splash) attack.chain = null; // a bursting bolt does not also chain
  return {
    ...B, attack, skill: { ...B.skill, cd: +(B.skill.cd * mul('cd')).toFixed(2) }, super: { ...B.super },
    hp: Math.round(B.hp * mul('hp')), speed: Math.round(B.speed * mul('move')),
    reload: +(B.reload * mul('reload')).toFixed(3), superCharge: B.superCharge * mul('charge'),
  };
}
