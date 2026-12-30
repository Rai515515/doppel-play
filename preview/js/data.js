// Static game data + saved profile (localStorage).

import { BRAWLERS, BRAWLER_IDS, STARTER_IDS, WEAPONS, GEAR } from './roster.js';
import { ARENA_DATA } from './arenas.js';
export { BRAWLERS, BRAWLER_IDS, STARTER_IDS };
export const SAVE_VERSION = 4;

export const levelMult = (lvl) => 1 + 0.08 * (lvl - 1);
export const upgradeCost = (lvl) => 60 * lvl; // cost to go from lvl -> lvl+1
export const MAX_LEVEL = 5;

// Arenas are drawn in "landscape" coordinates (1400 x 900, my side on the LEFT, mirror-symmetric
// left/right) and then rotated for the portrait phone: 900 x 1400, my side at the BOTTOM.
// Every distance is unchanged by the rotation, so ranges and balance feel the same.
// WALLS / BUSHES / TRAPS / CORE are live bindings: setArena() swaps them before a match.
const OW = 1400, OH = 900;
export const ARENA = { w: OH, h: OW };
export const TILE = 64;
const mirror = (r) => [OW - r[0] - r[2], r[1], r[2], r[3]];
// rotate a landscape point/rect/vector into portrait: (x, y) -> (y, OW - x)
const rotP = (x, y) => ({ x: y, y: OW - x });
const rotR = ([x, y, w, h]) => ({ x: y, y: OW - x - w, w: h, h: w });
export const ARENAS = Object.fromEntries(Object.entries(ARENA_DATA).map(([id, a]) => [id, {
  name: a.name, blurb: a.blurb, theme: a.theme, ambient: a.ambient,
  walls: [...a.half, ...a.half.map(mirror), ...a.centre].map(rotR),
  bushes: [...a.bushes, ...a.bushes.map(mirror)].map(rotR),
}]));
export let WALLS = ARENAS.classic.walls;
export let BUSHES = ARENAS.classic.bushes;
export const SPAWNS = [rotP(120, 450), rotP(OW - 120, 450)]; // me at the bottom, them at the top
export const CORE = { x: ARENA.w / 2, y: ARENA.h / 2, r: 115 };
export const FWD = [-1, 1]; // which way is "forward" (y) for team 0 / team 1
export const ownHalf = (team, p) => (team === 0 ? p.y >= ARENA.h / 2 : p.y <= ARENA.h / 2);

// ---------- traps (balance numbers) ----------
// spike:  pops up on a cycle; red warning flash first; damage + brief slow
// laser:  beam between two posts on an on/off timer; glows before firing; damage ticks
// gas:    poison circle that pulses on; damage ticks; you can't hide in bushes inside it
// pad:    bounce pad, always on; launches whoever steps on it in a fixed direction
export const TRAP = {
  spike: { size: 64, cycle: 3, warn: 0.6, up: 0.6, dmg: 450, slow: 0.55, slowT: 0.8 },
  laser: { on: 1.5, off: 2.5, warn: 0.6, width: 16, dmg: 350, tick: 0.3 },
  gas:   { r: 70, on: 3, off: 3, warn: 0.6, dmg: 220, tick: 0.5 },
  pad:   { r: 38, speed: 900, time: 0.35, cooldown: 0.6 },
  ice:   { r: 85, grip: 1.6 }, // grip = how fast you can change velocity on it (normal is ~14)
  spawnClear: 2 * TILE, // nothing within 2 tiles of a spawn (plus the trap's own size)
  tierAt: (trophies) => (trophies < 60 ? 0 : trophies < 150 ? 1 : 2), // more traps higher up the ladder
  survivalMax: 8,       // Survival adds one extra trap per wave, up to this many
};
const rotTrap = (d) => {
  const o = { ...d };
  if (d.k === 'laser') { const a = rotP(d.x1, d.y1), b = rotP(d.x2, d.y2); Object.assign(o, { x1: a.x, y1: a.y, x2: b.x, y2: b.y }); }
  else { const p = rotP(d.x, d.y); o.x = p.x; o.y = p.y; }
  if (d.k === 'pad') { o.dx = d.dy; o.dy = -d.dx; } // rotate the launch direction too
  return o;
};
const mirT = (d) => (d.k === 'laser' ? { ...d, x1: OW - d.x1, x2: OW - d.x2 } : { ...d, x: OW - d.x, dx: d.dx != null ? -d.dx : undefined });
// how far a trap reaches from its centre (for the spawn-clearance rule)
export const trapReach = (t) => (t.k === 'spike' ? TRAP.spike.size * 0.71 : t.k === 'gas' ? (t.r || TRAP.gas.r) : t.k === 'ice' ? (t.r || TRAP.ice.r) : t.k === 'pad' ? TRAP.pad.r : 0);
export function trapClearOfSpawns(t) {
  const pts = t.k === 'laser' ? [[t.x1, t.y1], [t.x2, t.y2], [(t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2]] : [[t.x, t.y]];
  return SPAWNS.every((s) => pts.every(([x, y]) => Math.hypot(x - s.x, y - s.y) >= TRAP.spawnClear + trapReach(t) + 40));
}
export function trapsFor(arena, tier) {
  if (tier == null || tier < 0) return [];
  const L = (ARENA_DATA[arena] || ARENA_DATA.classic).traps;
  const all = [...L.half, ...L.half.map(mirT), ...L.centre].filter((d) => d.t <= tier).map(rotTrap);
  return all.filter(trapClearOfSpawns).map((d, i) => ({ ...d, id: i, ph: d.ph || 0 }));
}
// Survival: one extra trap per wave, on a free spot (clear of spawns, walls and other traps).
export function survivalTrap(n, existing) {
  let seed = 4242;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spots = [];
  for (let y = 300; y <= 1100; y += 80) for (let x = 130; x <= 770; x += 80) spots.push([x, y]);
  const order = spots.map((p) => [rnd(), p]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  for (const [x, y] of order) {
    const t = { k: n % 2 ? 'spike' : 'gas', x, y, id: 100 + n, ph: (n * 0.7) % 3, t: 0 };
    const reach = trapReach(t);
    if (!trapClearOfSpawns(t)) continue;
    if (WALLS.some((w) => Math.hypot(x - Math.max(w.x, Math.min(x, w.x + w.w)), y - Math.max(w.y, Math.min(y, w.y + w.h))) < reach + 12)) continue;
    if (existing.some((o) => Math.hypot((o.x ?? (o.x1 + o.x2) / 2) - x, (o.y ?? (o.y1 + o.y2) / 2) - y) < 150)) continue;
    return t;
  }
  return null;
}
export let TRAPS = [];
export function setTraps(list) { TRAPS = list; }

export let arenaId = 'classic';
export function setArena(id) { const a = ARENAS[id] || ARENAS.classic; arenaId = ARENAS[id] ? id : 'classic'; WALLS = a.walls; BUSHES = a.bushes; }

export const MATCH = { time: 120, koToWin: 3, respawn: 3 };

// ---------- Profile ----------
// One save for the game. It still reads the old portrait-preview key and the
// legacy landscape key so nobody loses progress when the builds are unified.
export const SAVE_KEY = 'doppel.profile.v1';
const OLD_KEYS = ['doppel.profile.v1_preview', 'doppel.profile.v1_landscape'];
const defaults = () => ({
  version: SAVE_VERSION,
  name: '', trophies: 0, coins: 0,
  levels: Object.fromEntries(BRAWLER_IDS.map((id) => [id, 1])),
  selected: 'blaster',
  cloneHistory: [], // last 5 match stat records (newest first)
  mastery: {},      // fighter id -> mastery XP
  feedback: [],     // "did the clone feel like them?" answers
  matches: 0,
  deck: ['self', 'rex', 'mia', 'zed', 'rk:Ana', 'rk:Bo', 'rk:Cy', 'rk:Dee'], // 8 clone card ids
  cards: [],        // captured clone cards
  met: [],          // friend clones met through share links
  shards: 0,        // second currency (quests, trophy road) for skins
  unlocked: [],     // brawlers unlocked on the trophy road or by the campaign
  roadClaimed: [],  // trophy-road milestones already granted (once only)
  bonusClaimed: [], // repeating bonuses past the end of the road
  skins: [], equipped: {},
  quests: null,     // { day, list: [{ id, progress, done }] }
  weekly: null,     // { week, list }
  survivalBest: {}, // best wave per brawler
  mode: 'duel',
  difficulty: 'normal',
  tutorialDone: false,
  settings: null,
  // 4.0
  xp: 0,
  weapons: {}, ownedWeapons: [], gear: {}, ownedGear: [],
  campaign: {},     // encounter id -> star bitmask
  claimed: [],      // one-off reward ids already paid
  stats: {},        // fighter id -> lifetime counters
  history: [],      // recent matches, newest first
  achievements: [], // unlocked ids
  titles: [], frames: [], victories: [], title: '', frame: '', victory: '',
  records: {},      // gauntlet / tournament / challenge bests
  cup: null,        // tournament in progress
  run: null,        // gauntlet in progress
});
export { defaults as defaultProfile };
export const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function readSave(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return isPlainObject(p) ? p : null;
  } catch (e) { return null; }
}

// Saved and imported ids are checked against the real list: BRAWLERS['constructor'] is truthy too.
const isBrawler = (v) => BRAWLER_IDS.includes(v);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || lo));
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, n);
// a style is numbers only (null = never measured) plus a real fighter id
export function cleanStyle(s) {
  const out = {};
  for (const [k, v] of Object.entries(isPlainObject(s) ? s : {})) {
    if (k === 'brawler') { if (isBrawler(v)) out.brawler = v; }
    else if (/^[a-zA-Z]{1,12}$/.test(k) && (v === null || (typeof v === 'number' && isFinite(v)))) out[k] = v === null ? null : Math.max(-10, Math.min(10000, v));
  }
  return out;
}
const idMap = (o, ok, fn) => (isPlainObject(o) ? Object.fromEntries(Object.entries(o).filter(([k]) => ok(k)).map(([k, v]) => [k, fn(v, k)])) : {});
const strList = (a, max, n = 40) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string').map((x) => text(x, n)))].slice(-max) : []);
export const STAT_FIELDS = ['matches', 'wins', 'losses', 'draws', 'kos', 'downs', 'dealt', 'taken', 'healed', 'supers', 'skills', 'blocked', 'seconds', 'streak', 'bestStreak'];
const WEAPON_IDS = new Set(Object.values(WEAPONS).flat().map((w) => w.id));
const GEAR_IDS = new Set(GEAR.map((g) => g.id));
const HISTORY_MAX = 50;
export const FRAME_IDS = ['bronze', 'silver', 'gold', 'neon', 'ember', 'void'];
export const VICTORY_IDS = ['hop', 'spin', 'flex', 'fireworks'];

// Bring an older save up to the current shape. Only adds or moves data: nothing a player earned is dropped.
export function migrate(p) {
  if (!isPlainObject(p)) return p;
  const from = Number(p.version) || 3;
  if (from >= SAVE_VERSION) return p;
  const out = { ...p, version: SAVE_VERSION };
  // 3.x kept repeating road bonuses (400, 500, ...) in roadClaimed; 4.0 puts real milestones there
  const claimed = Array.isArray(out.roadClaimed) ? out.roadClaimed : [];
  out.bonusClaimed = claimed.filter((n) => n >= 400);
  out.roadClaimed = claimed.filter((n) => n < 400);
  // account XP did not exist: credit the matches already played
  out.xp = Math.max(0, Math.floor(Number(out.matches) || 0)) * 20;
  return out;
}
export function normalize(p) {
  const d = defaults();
  const out = { ...d, ...(isPlainObject(p) ? migrate(p) : {}) };
  out.version = SAVE_VERSION;
  out.levels = { ...d.levels, ...(isPlainObject(out.levels) ? out.levels : {}) };
  for (const id of BRAWLER_IDS) out.levels[id] = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(out.levels[id]) || 1)));
  out.name = typeof out.name === 'string' ? text(out.name, 16) : '';
  out.trophies = Math.max(0, Math.floor(Number(out.trophies) || 0));
  out.coins = Math.max(0, Math.floor(Number(out.coins) || 0));
  out.shards = Math.max(0, Math.floor(Number(out.shards) || 0));
  out.matches = Math.max(0, Math.floor(Number(out.matches) || 0));
  for (const k of ['unlocked', 'roadClaimed', 'skins', 'met', 'feedback', 'cloneHistory', 'cards']) out[k] = Array.isArray(out[k]) ? out[k] : [];
  out.cards = out.cards.slice(0, 200); out.met = out.met.slice(0, 12); out.feedback = out.feedback.slice(-100);
  out.unlocked = out.unlocked.filter((id) => isBrawler(id));
  out.roadClaimed = out.roadClaimed.filter((n) => Number.isFinite(n));
  out.skins = out.skins.filter((id) => typeof id === 'string');
  out.met = out.met.filter((m) => isPlainObject(m) && typeof m.name === 'string' && isPlainObject(m.style) && isBrawler(m.style.brawler))
    .map((m) => ({ name: text(m.name, 24), style: cleanStyle(m.style) }));
  out.cards = out.cards.filter((c) => isPlainObject(c) && typeof c.id === 'string' && isBrawler(c.brawler) && isPlainObject(c.style))
    .map((c) => ({ id: text(c.id, 64), name: text(c.name, 40), short: text(c.short || c.name, 24), brawler: c.brawler,
      level: int(c.level, 1, 10), owner: ['founder', 'pool', 'friend', 'rookie'].includes(c.owner) ? c.owner : 'pool',
      style: cleanStyle({ ...c.style, brawler: c.brawler }), capturedAt: int(c.capturedAt, 0, 1e14) }));
  out.feedback = out.feedback.filter((f) => isPlainObject(f) && ['yes', 'sort of', 'no'].includes(f.a)).map((f) => ({ who: text(f.who, 24), a: f.a, t: int(f.t, 0, 1e14) }));
  const mastery = isPlainObject(out.mastery) ? out.mastery : {};
  out.mastery = Object.fromEntries(BRAWLER_IDS.filter((id) => mastery[id] != null).map((id) => [id, int(mastery[id], 0, 1e7)]));
  out.cloneHistory = out.cloneHistory.filter((h) => isPlainObject(h) && isBrawler(h.brawler)).slice(0, 5).map(cleanStyle);
  out.deck = Array.isArray(out.deck) ? out.deck.filter((x) => typeof x === 'string').slice(0, 8) : d.deck;
  out.equipped = isPlainObject(out.equipped) ? Object.fromEntries(Object.entries(out.equipped).filter(([k, v]) => isBrawler(k) && typeof v === 'string')) : {};
  out.survivalBest = isPlainObject(out.survivalBest) ? Object.fromEntries(Object.entries(out.survivalBest).filter(([k]) => isBrawler(k)).map(([k, v]) => [k, int(v, 0, 1e6)])) : {};
  out.settings = isPlainObject(out.settings) ? Object.fromEntries(Object.entries(out.settings).filter(([k, v]) => /^[a-zA-Z]{1,16}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v))) : null;
  if (!['duel', 'duo', 'survival', 'core'].includes(out.mode)) out.mode = 'duel';
  if (!['easy', 'normal', 'hard', 'expert'].includes(out.difficulty)) out.difficulty = 'normal';
  out.xp = int(out.xp, 0, 1e9);
  out.weapons = idMap(out.weapons, isBrawler, (v) => (WEAPON_IDS.has(v) ? v : ''));
  out.gear = idMap(out.gear, isBrawler, (v) => (GEAR_IDS.has(v) ? v : 'none'));
  out.ownedWeapons = strList(out.ownedWeapons, 200).filter((x) => WEAPON_IDS.has(x));
  out.ownedGear = strList(out.ownedGear, 20).filter((x) => GEAR_IDS.has(x));
  out.campaign = idMap(out.campaign, (k) => /^c[1-9]-[1-9]$/.test(k), (v) => int(v, 0, 7));
  out.claimed = strList(out.claimed, 4000, 60);
  out.bonusClaimed = Array.isArray(out.bonusClaimed) ? out.bonusClaimed.filter((n) => Number.isFinite(n)) : [];
  out.achievements = strList(out.achievements, 200);
  out.titles = strList(out.titles, 100);
  out.frames = strList(out.frames, 100).filter((x) => FRAME_IDS.includes(x)); out.victories = strList(out.victories, 50).filter((x) => VICTORY_IDS.includes(x));
  out.title = typeof out.title === 'string' && out.titles.includes(out.title) ? out.title : '';
  out.frame = typeof out.frame === 'string' && out.frames.includes(out.frame) ? out.frame : '';
  out.victory = typeof out.victory === 'string' && out.victories.includes(out.victory) ? out.victory : '';
  out.stats = idMap(out.stats, isBrawler, (v) => Object.fromEntries(STAT_FIELDS.map((f) => [f, int(isPlainObject(v) ? v[f] : 0, 0, 1e12)])));
  out.history = (Array.isArray(out.history) ? out.history : []).filter((h) => isPlainObject(h) && isBrawler(h.b)).slice(0, HISTORY_MAX)
    .map((h) => ({ t: int(h.t, 0, 1e14), b: h.b, mode: text(h.mode, 16), arena: text(h.arena, 16), foe: text(h.foe, 24), result: ['win', 'loss', 'draw'].includes(h.result) ? h.result : 'draw',
      diff: text(h.diff, 8), seconds: int(h.seconds, 0, 1e6), kos: int(h.kos, 0, 1e5), dealt: int(h.dealt, 0, 1e9) }));
  out.records = idMap(out.records, (k) => /^[a-zA-Z0-9:_-]{1,40}$/.test(k), (v) => int(v, 0, 1e12));
  out.cup = isPlainObject(out.cup) && isBrawler(out.cup.brawler) && Array.isArray(out.cup.field) && out.cup.field.length === 8 && out.cup.field.every(isBrawler)
    ? { brawler: out.cup.brawler, field: out.cup.field, round: int(out.cup.round, 0, 2), seed: int(out.cup.seed, 1, 2147483646), diff: ['easy', 'normal', 'hard', 'expert'].includes(out.cup.diff) ? out.cup.diff : 'normal' } : null;
  out.run = isPlainObject(out.run) && isBrawler(out.run.brawler)
    ? { brawler: out.run.brawler, seed: int(out.run.seed, 1, 2147483646), step: int(out.run.step, 0, 10000), hp: Math.max(0.05, Math.min(1, Number(out.run.hp) || 1)), diff: ['easy', 'normal', 'hard', 'expert'].includes(out.run.diff) ? out.run.diff : 'normal' } : null;
  if (!isPlainObject(out.weekly) || !Array.isArray(out.weekly.list)) out.weekly = null;
  if (!isPlainObject(out.quests) || !Array.isArray(out.quests.list)) out.quests = null;
  if (!isBrawler(out.selected)) out.selected = 'blaster';
  return out;
}

export function loadProfile() {
  let p = readSave(SAVE_KEY);
  if (!p) for (const k of OLD_KEYS) { p = readSave(k); if (p) break; }
  return normalize(p);
}
// Save files for backup / moving phones. Import is data only: parsed, then rebuilt by normalize().
export const exportSave = (p) => JSON.stringify({ app: 'doppel', format: 1, profile: p });
export function importSave(str) {
  if (typeof str !== 'string' || str.length > 500000) return null;
  try {
    const o = JSON.parse(str);
    if (!isPlainObject(o) || o.app !== 'doppel' || o.format !== 1 || !isPlainObject(o.profile)) return null;
    return normalize(o.profile);
  } catch (e) { return null; }
}
export function saveProfile(p) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(p)); return true; }
  catch (e) { return false; } // storage full or blocked: the caller tells the player
}
export const isUnlocked = (p, id) => !BRAWLERS[id] || BRAWLERS[id].unlock === 0 || (p.unlocked || []).includes(id);
export const equippedWeapon = (p, id) => { const w = (p.weapons || {})[id]; return w && (p.ownedWeapons || []).includes(w) ? w : `${id}.0`; };
export const equippedGear = (p, id) => { const g = (p.gear || {})[id]; return g && (p.ownedGear || []).includes(g) ? g : 'none'; };
