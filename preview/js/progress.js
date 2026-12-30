// Progression: trophy road, skins, daily quests.
import { BRAWLERS, BRAWLER_IDS, STAT_FIELDS } from './data.js';
import { WEAPONS, GEAR } from './roster.js';

// ---------- skins: 2 neon colour variants per brawler (body tint + glow colour) ----------
const SKIN_STYLES = {
  blaster: [['Toxic', 0xc8ff9a, 0x7dff5a], ['Solar', 0xffe08a, 0xffaa00]],
  lancer:  [['Ghost', 0xd8f6ff, 0xffffff], ['Crimson', 0xffb0b0, 0xff2a4a]],
  brute:   [['Magma', 0xffb48a, 0xff5a00], ['Glacier', 0xb8e8ff, 0x29b6ff]],
  volt:    [['Overload', 0xfff4a0, 0xfff36b], ['Void', 0xd8b8ff, 0x9d4bff]],
  phantom: [['Shade', 0x9a9ab8, 0x5a5aff], ['Neon Rose', 0xffb8e6, 0xff3d8b]],
  medic:   [['Aurora', 0xb8fff0, 0x29ffd0], ['Gold Cross', 0xffe6a0, 0xffd23f]],
};
// one prestige skin per fighter, bought with coins: somewhere for coins to go after Power 5
const NEW_STYLES = { // the 4.0 fighters: [name, tint, glow] x 2 shard skins and 1 coin prestige skin
  guardian: [['Sentinel', 0xbfd8ff, 0x3fa9ff], ['Royal', 0xffe6a0, 0xffd23f], ['Obsidian', 0x9a9ab8, 0x8a5cff]],
  duelist: [['Jade', 0xb8ffd8, 0x29ffa0], ['Ivory', 0xffffff, 0xfff0d0], ['Bloodline', 0xffa0a0, 0xff2a4a]],
  engineer: [['Copper', 0xffc89a, 0xd8702a], ['Blueprint', 0xb8dcff, 0x29b6ff], ['Hazard', 0xfff36b, 0xffd000]],
  berserker: [['Frostbitten', 0xb8e8ff, 0x6ff0ff], ['Ashen', 0xc0c0c8, 0x9a9ab8], ['Warlord', 0xffd27a, 0xff8a00]],
  trapper: [['Marsh', 0xc4ffcf, 0x2fe06a], ['Desert', 0xffe0b0, 0xd8a24a], ['Nightshade', 0xd0b8ff, 0x8a5cff]],
  elementalist: [['Glacial', 0xd6fbff, 0x6ff0ff], ['Stormborn', 0xe0d0ff, 0x9d4bff], ['Solstice', 0xfff0a0, 0xffaa00]],
};
const PRESTIGE = {
  blaster: ['Chrome', 0xf2f6ff, 0xbfd0ff], lancer: ['Ember', 0xffc89a, 0xff7a1a], brute: ['Verdant', 0xc4ffcf, 0x2fe06a],
  volt: ['Rose Gold', 0xffd6cc, 0xff9a8a], phantom: ['Frost', 0xd6fbff, 0x6ff0ff], medic: ['Night Shift', 0xc9c4ff, 0x6c5cff],
};
export const SKINS = Object.entries(SKIN_STYLES).flatMap(([b, list]) =>
  list.map(([name, tint, glow], i) => ({ id: `${b}_${i + 1}`, brawler: b, name, tint, glow, cost: 60, currency: 'shards' })))
  .concat(Object.entries(PRESTIGE).map(([b, [name, tint, glow]]) => ({ id: `${b}_3`, brawler: b, name, tint, glow, cost: 800, currency: 'coins' })))
  .concat(Object.entries(NEW_STYLES).flatMap(([b, list]) => list.map(([name, tint, glow], i) => ({ id: `${b}_${i + 1}`, brawler: b, name, tint, glow, cost: i === 2 ? 800 : 60, currency: i === 2 ? 'coins' : 'shards' }))));
export const skinById = (id) => SKINS.find((s) => s.id === id);
export function equippedSkin(profile, brawler) {
  const id = (profile.equipped || {})[brawler];
  return id && (profile.skins || []).includes(id) ? skinById(id) : null;
}

// ---------- trophy road: a milestone every 25 trophies, each granted once ----------
export const ROAD = [
  { at: 25, coins: 100 },
  { at: 50, brawler: 'lancer' },
  { at: 75, shards: 40 },
  { at: 100, brawler: 'volt' },
  { at: 125, skin: 'blaster_1' },
  { at: 150, brawler: 'brute' },
  { at: 175, coins: 250 },
  { at: 200, brawler: 'phantom' },
  { at: 225, shards: 80 },
  { at: 250, brawler: 'medic' },
  { at: 275, skin: 'volt_2' },
  { at: 300, coins: 500, shards: 120 },
  { at: 325, brawler: 'guardian' },
  { at: 350, coins: 300 },
  { at: 400, brawler: 'engineer' },
  { at: 450, shards: 120, frame: 'bronze' },
  { at: 475, brawler: 'duelist' },
  { at: 525, coins: 500 },
  { at: 550, brawler: 'berserker' },
  { at: 600, shards: 150, victory: 'spin' },
  { at: 650, brawler: 'trapper' },
  { at: 700, coins: 700, frame: 'silver' },
  { at: 750, brawler: 'elementalist' },
  { at: 850, shards: 200, title: 'Contender' },
  { at: 1000, coins: 1500, shards: 300, frame: 'gold', title: 'Road Champion' },
];
export const rewardText = (m) => [m.coins && `${m.coins} coins`, m.shards && `${m.shards} shards`, m.xp && `${m.xp} XP`, m.brawler && `${BRAWLERS[m.brawler].name} unlocked`, m.skin && `${skinById(m.skin).name} skin`,
  m.frame && `${FRAMES[m.frame].name} frame`, m.title && `title “${m.title}”`, m.victory && `${VICTORIES[m.victory].name} victory`].filter(Boolean).join(' + ');

// ---------- cosmetics: looks only, never stats ----------
export const FRAMES = {
  bronze: { name: 'Bronze', css: '#d08a4a', cost: 0 }, silver: { name: 'Silver', css: '#cfd8ff', cost: 0 }, gold: { name: 'Gold', css: '#ffd23f', cost: 0 },
  neon: { name: 'Neon', css: '#29e3ff', cost: 150 }, ember: { name: 'Ember', css: '#ff7a1a', cost: 150 }, void: { name: 'Void', css: '#b36bff', cost: 250 },
};
export const VICTORIES = {
  hop: { name: 'Hop', desc: 'The classic bounce.', cost: 0 }, spin: { name: 'Spin', desc: 'A full turn for the crowd.', cost: 120 },
  flex: { name: 'Flex', desc: 'Swell up, twice.', cost: 160 }, fireworks: { name: 'Fireworks', desc: 'Sparks over your head.', cost: 300 },
};
// shards only; returns an error string or null
export function buyCosmetic(profile, kind, id) {
  const table = kind === 'frame' ? FRAMES : VICTORIES, list = kind === 'frame' ? 'frames' : 'victories', item = table[id];
  if (!item) return 'Unknown item';
  if (!profile[list].includes(id) && id !== 'hop') {
    if (!item.cost) return 'Earned, not bought';
    if (profile.shards < item.cost) return `Needs ${item.cost} shards`;
    profile.shards -= item.cost; profile[list].push(id);
  }
  profile[kind] = id === 'hop' ? '' : id;
  return null;
}
export function grant(profile, r) {
  profile.coins += r.coins || 0; profile.shards = (profile.shards || 0) + (r.shards || 0); profile.xp = (profile.xp || 0) + (r.xp || 0);
  const add = (list, v) => { if (v && !profile[list].includes(v)) profile[list].push(v); };
  profile.unlocked = profile.unlocked || []; profile.skins = profile.skins || []; profile.frames = profile.frames || []; profile.titles = profile.titles || []; profile.victories = profile.victories || [];
  add('unlocked', r.brawler); add('skins', r.skin); add('frames', r.frame); add('titles', r.title); add('victories', r.victory);
}
// a one-off reward: paid the first time this id is seen, never again
export function claim(profile, id, reward) {
  profile.claimed = profile.claimed || [];
  if (profile.claimed.includes(id)) return false;
  profile.claimed.push(id); grant(profile, reward);
  return true;
}
// Grant every milestone at or below the current trophies that hasn't been granted yet.
export function claimRoad(profile) {
  profile.roadClaimed = profile.roadClaimed || []; profile.bonusClaimed = profile.bonusClaimed || [];
  const got = [];
  for (const m of ROAD) {
    if (profile.trophies < m.at || profile.roadClaimed.includes(m.at)) continue;
    profile.roadClaimed.push(m.at); grant(profile, m); got.push(m);
  }
  // past the end of the road: a smaller reward every 100 trophies, each still once only
  for (let at = POST_ROAD.from; at <= Math.min(profile.trophies, 100000); at += POST_ROAD.every) {
    if (profile.bonusClaimed.includes(at)) continue;
    const m = { at, coins: POST_ROAD.coins, shards: POST_ROAD.shards };
    profile.bonusClaimed.push(at); grant(profile, m); got.push(m);
  }
  return got;
}
export const POST_ROAD = { from: 1100, every: 100, coins: 200, shards: 30 };

// ---------- account level ----------
export const xpForLevel = (l) => 100 * (l - 1) + 20 * (l - 1) * (l - 2); // total XP needed to reach level l
export function playerLevel(xp = 0) {
  let l = 1; while (l < 99 && xp >= xpForLevel(l + 1)) l++;
  return { level: l, xp, into: xp - xpForLevel(l), need: xpForLevel(l + 1) - xpForLevel(l) };
}
export const LEVEL_REWARD = (l) => ({ coins: 60 + 10 * l, shards: l % 5 === 0 ? 50 : 10, ...(l === 5 ? { title: 'Challenger' } : l === 10 ? { frame: 'neon', title: 'Regular' } : l === 20 ? { title: 'Veteran' } : l === 30 ? { title: 'Legend' } : {}) });
export function claimLevels(profile) {
  const got = [];
  for (let l = 2; l <= playerLevel(profile.xp).level; l++) if (claim(profile, `level:${l}`, LEVEL_REWARD(l))) got.push({ level: l, ...LEVEL_REWARD(l) });
  return got;
}

// ---------- lifetime statistics and history ----------
export const blankStats = () => Object.fromEntries(STAT_FIELDS.map((f) => [f, 0]));
export function recordMatch(profile, info) {
  const { brawler, result, match: M } = info;
  profile.stats = profile.stats || {}; profile.history = profile.history || [];
  const S = profile.stats[brawler] || (profile.stats[brawler] = blankStats());
  S.matches++; if (result === 'win') { S.wins++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak); } else { if (result === 'loss') S.losses++; else S.draws++; S.streak = 0; }
  for (const k of ['kos', 'downs', 'dealt', 'taken', 'healed', 'supers', 'skills', 'blocked', 'seconds']) S[k] += Math.max(0, Math.round(M[k] || 0));
  profile.history = [{ t: info.t, b: brawler, mode: info.mode, arena: info.arena, foe: info.foe, result, diff: info.diff, seconds: M.seconds, kos: M.kos, dealt: M.dealt }, ...profile.history].slice(0, 50);
}
export const totals = (profile) => Object.values(profile.stats || {}).reduce((a, s) => { for (const k of STAT_FIELDS) a[k] = k === 'bestStreak' ? Math.max(a[k], s[k] || 0) : a[k] + (s[k] || 0); return a; }, blankStats());

// ---------- achievements (account) and character missions (per fighter) ----------
const stars = (p) => Object.values(p.campaign || {}).reduce((a, b) => a + (b & 1) + ((b >> 1) & 1) + ((b >> 2) & 1), 0);
const cleared = (p) => Object.values(p.campaign || {}).filter((b) => b & 1).length;
const A = (id, name, desc, goal, value, reward) => ({ id, name, desc, goal, value, reward });
export const ACHIEVEMENTS = [
  A('first_win', 'First Blood', 'Win a match', 1, (p) => totals(p).wins, { coins: 50, xp: 30 }),
  A('wins25', 'Contender', 'Win 25 matches', 25, (p) => totals(p).wins, { coins: 250, xp: 120 }),
  A('wins100', 'Centurion', 'Win 100 matches', 100, (p) => totals(p).wins, { coins: 800, shards: 100, title: 'Centurion' }),
  A('streak5', 'On Fire', 'Win 5 in a row with one fighter', 5, (p) => totals(p).bestStreak, { coins: 150, title: 'Unstoppable' }),
  A('kos100', 'Knockout Artist', 'Knock out 100 rivals', 100, (p) => totals(p).kos, { coins: 300, xp: 120 }),
  A('dmg100k', 'Heavy Hitter', 'Deal 100,000 damage', 100000, (p) => totals(p).dealt, { coins: 300, shards: 40 }),
  A('blocks50', 'Untouchable', 'Block or parry 50 hits', 50, (p) => totals(p).blocked, { shards: 80, title: 'The Wall' }),
  A('skills200', 'Trained Reflexes', 'Use skills 200 times', 200, (p) => totals(p).skills, { coins: 300, xp: 100 }),
  A('heal20k', 'Field Surgeon', 'Heal 20,000 health', 20000, (p) => totals(p).healed, { coins: 250, title: 'Lifeline' }),
  A('ch1', 'Initiated', 'Clear Chapter 1', 5, (p) => cleared(p), { coins: 200, shards: 30 }),
  A('ch3', 'Tactician', 'Clear 15 campaign encounters', 15, (p) => cleared(p), { coins: 500, shards: 60, title: 'Tactician' }),
  A('champion', 'Champion', 'Clear all 25 encounters', 25, (p) => cleared(p), { coins: 2000, shards: 300, title: 'Champion', frame: 'gold' }),
  A('stars45', 'Star Collector', 'Earn 45 campaign stars', 45, (p) => stars(p), { shards: 120, frame: 'ember' }),
  A('stars75', 'Perfectionist', 'Earn all 75 stars', 75, (p) => stars(p), { shards: 500, title: 'Flawless' }),
  A('cup', 'Cup Winner', 'Win a Tournament', 1, (p) => (p.records || {}).cups || 0, { coins: 400, shards: 80, title: 'Cup Winner' }),
  A('gauntlet6', 'Iron Run', 'Beat 6 rivals in one Gauntlet', 6, (p) => (p.records || {}).gauntlet || 0, { coins: 500, victory: 'flex' }),
  A('wave10', 'Survivor', 'Clear 10 Survival waves', 10, (p) => Math.max(0, ...Object.values(p.survivalBest || {}).map(Number)), { coins: 300, title: 'Survivor' }),
  A('capture10', 'Collector', 'Capture 10 clones', 10, (p) => (p.cards || []).length, { coins: 250, shards: 50 }),
  A('roster', 'Full Roster', 'Unlock all 12 fighters', 12, (p) => BRAWLER_IDS.filter((id) => BRAWLERS[id].unlock === 0 || (p.unlocked || []).includes(id)).length, { shards: 250, title: 'Recruiter' }),
  A('master1', 'Mastery', 'Reach Master with any fighter', 1600, (p) => Math.max(0, ...Object.values(p.mastery || {}).map(Number)), { shards: 200, title: 'Master' }),
];
// three per fighter: learn them, finish with them, use what makes them different
export const fighterMissions = (id) => [
  A(`m:${id}:wins`, `${BRAWLERS[id].name}: Proven`, `Win 5 matches`, 5, (p) => (p.stats?.[id]?.wins) || 0, { coins: 150, xp: 60 }),
  A(`m:${id}:kos`, `${BRAWLERS[id].name}: Finisher`, `Score 30 knockouts`, 30, (p) => (p.stats?.[id]?.kos) || 0, { coins: 200, shards: 30 }),
  A(`m:${id}:skill`, `${BRAWLERS[id].name}: ${BRAWLERS[id].skill.name}`, `Use ${BRAWLERS[id].skill.name} 40 times`, 40, (p) => (p.stats?.[id]?.skills) || 0, { shards: 60, title: `${BRAWLERS[id].name} Adept` }),
];
export const allGoals = () => [...ACHIEVEMENTS, ...BRAWLER_IDS.flatMap(fighterMissions)];
export function checkAchievements(profile) {
  profile.achievements = profile.achievements || [];
  const got = [];
  for (const a of allGoals()) {
    if (profile.achievements.includes(a.id) || a.value(profile) < a.goal) continue;
    profile.achievements.push(a.id); claim(profile, 'ach:' + a.id, a.reward); got.push(a);
  }
  return got;
}

// ---------- weapons and equipment ----------
export function buyWeapon(profile, brawler, id) {
  const w = (WEAPONS[brawler] || []).find((x) => x.id === id);
  if (!w) return 'Unknown weapon';
  if (w.cost && !profile.ownedWeapons.includes(id)) {
    if (masteryRank((profile.mastery || {})[brawler]).rank < w.mastery) return `Reach mastery “${MASTERY[w.mastery].title}” with ${BRAWLERS[brawler].name}`;
    if (profile.coins < w.cost) return `Needs ${w.cost} coins`;
    profile.coins -= w.cost; profile.ownedWeapons.push(id);
  }
  profile.weapons[brawler] = id;
  return null;
}
export function buyGear(profile, brawler, id) {
  const g = GEAR.find((x) => x.id === id);
  if (!g) return 'Unknown equipment';
  if (g.cost && !profile.ownedGear.includes(id)) {
    if (playerLevel(profile.xp).level < g.level) return `Reach account level ${g.level}`;
    if (profile.coins < g.cost) return `Needs ${g.cost} coins`;
    profile.coins -= g.cost; profile.ownedGear.push(id);
  }
  profile.gear[brawler] = id;
  return null;
}

// ---------- fighter mastery: play a fighter to earn ranks with them ----------
export const MASTERY = [
  { xp: 0, title: 'New' }, { xp: 60, title: 'Rookie', coins: 50 }, { xp: 200, title: 'Adept', coins: 100, shards: 10 },
  { xp: 450, title: 'Veteran', coins: 150, shards: 20 }, { xp: 900, title: 'Elite', coins: 250, shards: 30 }, { xp: 1600, title: 'Master', coins: 500, shards: 60 },
];
export const masteryXp = (r) => (r.result === 'win' ? 25 : r.result === 'draw' ? 15 : 10) + 3 * Math.min(20, r.kos || 0);
export function masteryRank(xp = 0) {
  let i = 0; while (i + 1 < MASTERY.length && xp >= MASTERY[i + 1].xp) i++;
  const next = MASTERY[i + 1] || null;
  return { rank: i, title: MASTERY[i].title, xp, next, frac: next ? (xp - MASTERY[i].xp) / (next.xp - MASTERY[i].xp) : 1 };
}
// add one match; returns the ranks newly reached (their rewards are paid here, once)
export function addMastery(profile, brawler, r) {
  profile.mastery = profile.mastery || {};
  const before = masteryRank(profile.mastery[brawler] || 0).rank;
  const gain = masteryXp(r);
  profile.mastery[brawler] = (profile.mastery[brawler] || 0) + gain;
  const after = masteryRank(profile.mastery[brawler]).rank, ups = MASTERY.slice(before + 1, after + 1);
  for (const u of ups) { profile.coins += u.coins || 0; profile.shards = (profile.shards || 0) + (u.shards || 0); }
  return { gain, ups };
}

// ---------- daily quests: 3 per local day ----------
const QUESTS = [
  { id: 'deploy10', text: 'Deploy 10 clones', goal: 10, coins: 60, shards: 10, count: (r) => r.deploys },
  { id: 'capture1', text: 'Capture 1 clone', goal: 1, coins: 80, shards: 15, count: (r) => (r.captured ? 1 : 0) },
  { id: 'wincore', text: 'Win a Core Rush', goal: 1, coins: 80, shards: 15, count: (r) => (r.mode === 'core' && r.result === 'win' ? 1 : 0) },
  { id: 'winduel2', text: 'Win 2 Duels', goal: 2, coins: 70, shards: 10, count: (r) => (r.mode === 'duel' && r.result === 'win' ? 1 : 0) },
  { id: 'wave5', text: 'Reach wave 5 in Survival', goal: 1, coins: 90, shards: 20, count: (r) => (r.mode === 'survival' && r.waves >= 5 ? 1 : 0) },
  { id: 'ko6', text: 'Knock out 6 enemy brawlers', goal: 6, coins: 60, shards: 10, count: (r) => (r.heroKos != null ? r.heroKos : r.kos) },
  { id: 'duo1', text: 'Play a Mirror Duo', goal: 1, coins: 50, shards: 10, count: (r) => (r.mode === 'duo' ? 1 : 0) },
  { id: 'super5', text: 'Use your Super 5 times', goal: 5, coins: 50, shards: 10, count: (r) => r.supers },
];
export const questDef = (id) => QUESTS.find((q) => q.id === id);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; // local midnight
function pickFor(day) {
  let seed = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ids = QUESTS.map((q) => q.id);
  const out = [];
  while (out.length < 3) { const id = ids[Math.floor(rnd() * ids.length)]; if (!out.includes(id)) out.push(id); }
  return out;
}
// Make sure today's 3 quests exist (new day = fresh quests).
// a stored list is only kept if every entry is a mission this version knows
const usable = (q, def) => Array.isArray(q.list) && q.list.every((it) => it && def(it.id) && Number.isFinite(it.progress));
export function ensureQuests(profile, now = new Date()) {
  const day = dayKey(now);
  if (!profile.quests || profile.quests.day !== day || !usable(profile.quests, questDef)) profile.quests = { day, list: pickFor(day).map((id) => ({ id, progress: 0, done: false })) };
  return profile.quests;
}
// Apply one finished match. Completed quests pay out immediately; returns those.
export function progressQuests(profile, r, now = new Date()) {
  const q = ensureQuests(profile, now), done = [];
  for (const it of q.list) {
    if (it.done) continue;
    const d = questDef(it.id);
    it.progress = Math.min(d.goal, it.progress + (d.count(r) || 0));
    if (it.progress >= d.goal) { it.done = true; profile.coins += d.coins; profile.shards = (profile.shards || 0) + d.shards; done.push(d); }
  }
  return done;
}

// ---------- weekly missions: 3 bigger goals, Monday to Sunday ----------
export function weekKey(d = new Date()) { // ISO week
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}
const WEEKLY = [
  { id: 'w_win12', text: 'Win 12 matches', goal: 12, coins: 250, shards: 50, xp: 150, count: (r) => (r.result === 'win' ? 1 : 0) },
  { id: 'w_ko40', text: 'Knock out 40 rivals', goal: 40, coins: 250, shards: 50, xp: 150, count: (r) => r.heroKos ?? r.kos },
  { id: 'w_camp5', text: 'Win 5 campaign encounters', goal: 5, coins: 300, shards: 60, xp: 150, count: (r) => (r.kind === 'campaign' && r.result === 'win' ? 1 : 0) },
  { id: 'w_skill60', text: 'Use skills 60 times', goal: 60, coins: 200, shards: 40, xp: 120, count: (r) => r.skills || 0 },
  { id: 'w_super25', text: 'Use your Super 25 times', goal: 25, coins: 200, shards: 40, xp: 120, count: (r) => r.supers || 0 },
  { id: 'w_hard3', text: 'Win 3 matches on Hard or Expert', goal: 3, coins: 300, shards: 60, xp: 180, count: (r) => (r.result === 'win' && (r.diff === 'hard' || r.diff === 'expert') ? 1 : 0) },
];
export const weeklyDef = (id) => WEEKLY.find((q) => q.id === id);
export function ensureWeekly(profile, now = new Date()) {
  const week = weekKey(now);
  if (!profile.weekly || profile.weekly.week !== week || !usable(profile.weekly, weeklyDef)) {
    let seed = [...week].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 11) || 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ids = [];
    while (ids.length < 3) { const id = WEEKLY[Math.floor(rnd() * WEEKLY.length)].id; if (!ids.includes(id)) ids.push(id); }
    profile.weekly = { week, list: ids.map((id) => ({ id, progress: 0, done: false })) };
  }
  return profile.weekly;
}
export function progressWeekly(profile, r, now = new Date()) {
  const q = ensureWeekly(profile, now), done = [];
  for (const it of q.list) {
    const d = weeklyDef(it.id);
    if (!d || it.done) continue;
    it.progress = Math.min(d.goal, (Number(it.progress) || 0) + (d.count(r) || 0));
    if (it.progress >= d.goal) { it.done = true; claim(profile, `weekly:${q.week}:${it.id}`, d); done.push(d); }
  }
  return done;
}
