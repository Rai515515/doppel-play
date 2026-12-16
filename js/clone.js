// Clone system: record how a human plays, average it, share it.
import { BRAWLER_IDS } from './data.js';

// A "style" is the same shape for clones and for ladder bots:
// dist     preferred distance to the enemy (world px)
// approach 0..1  share of radial movement that is toward the enemy (aggression)
// strafe   strafe-direction changes per second of combat
// dodge    0..1  chance of side-stepping an incoming bullet
// lead     0..1+ how far ahead of a moving target they aim (0 = at the body)
// acc      0..1  share of attacks that hit
// superHp  0..1  enemy HP fraction when they fire their Super
// bush     0..1  share of time spent in bushes
// fire     attacks per second during combat (trigger-happiness)
export const STAT_KEYS = ['dist', 'approach', 'strafe', 'dodge', 'lead', 'acc', 'superHp', 'bush', 'fire'];
// Portrait version (auto-aim): the clone also learns WHO you shoot, how you aim your Super, and trap baiting.
// tLow    0..1  how often you focus the lowest-HP enemy in range
// tNear   0..1  how often you focus the closest enemy
// tThreat 0..1  how often you focus whoever just hit you
// tCard   0..1  how often you shoot deployed clones rather than brawlers
// sLead   0..1+ how far ahead of a moving target you drag your Super (0 = at the body)
// sManual 0..1  share of Supers you drag-aim instead of tapping
// bait    0..1  how often enemies near you take trap damage while you're fighting them
export const NEW_KEYS = ['tLow', 'tNear', 'tThreat', 'tCard', 'sLead', 'sManual', 'bait'];
export const ALL_KEYS = [...STAT_KEYS, ...NEW_KEYS];
// Habits that only exist once they have been measured (no preset stands in for them):
// skillUse 0..1  how promptly you press your signature skill once it is ready in a fight
// skillHp  0..1  your health when you press it
// react    s     time from an incoming shot becoming a threat to your side-step
// caution  0..1  share of low-health fighting time you spend backing off
// The order is part of the share format: append only.
export const EXTRA_KEYS = ['skillUse', 'skillHp', 'react', 'caution'];

export const PRESETS = {
  easy:   { dist: 380, approach: 0.5,  strafe: 0.25, dodge: 0.08, lead: 0.0, acc: 0.30, superHp: 0.9, bush: 0.08, fire: 0.55, reaction: 0.45, tLow: 0.2, tNear: 0.7, tThreat: 0.2, tCard: 0.4, sLead: 0, sManual: 0, bait: 0 },
  normal: { dist: 340, approach: 0.55, strafe: 0.6,  dodge: 0.3,  lead: 0.3, acc: 0.5,  superHp: 0.6, bush: 0.15, fire: 0.85, reaction: 0.28, tLow: 0.4, tNear: 0.5, tThreat: 0.4, tCard: 0.3, sLead: 0.3, sManual: 0.4, bait: 0.2 },
  hard:   { dist: 320, approach: 0.6,  strafe: 1.0,  dodge: 0.6,  lead: 0.7, acc: 0.7,  superHp: 0.45, bush: 0.2, fire: 1.1, reaction: 0.16, tLow: 0.6, tNear: 0.4, tThreat: 0.5, tCard: 0.2, sLead: 0.6, sManual: 0.7, bait: 0.45 },
};
export const ladderDifficulty = (trophies) => trophies < 40 ? 'easy' : trophies < 140 ? 'normal' : 'hard';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class StatsRecorder {
  constructor(brawler) {
    this.brawler = brawler;
    this.t = { alive: 0, combat: 0, bush: 0 };
    this.distBins = new Float64Array(51); this.distN = 0; // 20 px bins up to 1000
    this.toward = 0; this.away = 0;
    this.latSign = 0; this.flips = 0;
    this.threats = new Map(); this.dodged = 0; this.threatN = 0;
    this.leadSum = 0; this.leadN = 0;
    this.attacks = 0; this.attackHits = new Set();
    this.superHp = []; this.combatAttacks = 0;
    this.autoAim = false;   // auto-fire matches don't overwrite your old aim data (acc / lead)
    this.pick = { n: 0, low: 0, near: 0, threat: 0, card: 0 };
    this.sup = { n: 0, manual: 0, leadSum: 0, leadN: 0 };
    this.baitN = 0;
    this.skill = { readyT: 0, uses: 0, hpSum: 0 };
    this.reacts = [];
    this.low = { away: 0, total: 0 };
  }
  onSkill(hpFrac) { this.skill.uses++; this.skill.hpSum += clamp(hpFrac, 0, 1); }
  // which enemy did I shoot, out of the ones I could have shot?
  onTarget(me, target, options, threat) {
    if (!target || options.length < 2) return;
    const P = this.pick; P.n++;
    const frac = (o) => o.hp / o.maxHp, dist = (o) => Math.hypot(o.x - me.x, o.y - me.y);
    if (options.every((o) => frac(target) <= frac(o) + 0.02)) P.low++;
    if (options.every((o) => dist(target) <= dist(o) + 1)) P.near++;
    if (threat && target === threat) P.threat++;
    if (target.isTemp) P.card++;
  }
  // a Super: was it dragged (manual) and how far did it lead the target?
  onSuperAim(me, foe, dir, manual) {
    const S = this.sup; S.n++;
    if (!manual) return;
    S.manual++;
    if (!foe || !foe.alive) return;
    const dx = foe.x - me.x, dy = foe.y - me.y, d = Math.hypot(dx, dy);
    const a0 = Math.atan2(dy, dx), a1 = Math.atan2(dy + foe.vy * 0.5, dx + foe.vx * 0.5);
    const span = angDiff(a1, a0);
    if (d > 900 || Math.abs(span) < 0.05) return;
    S.leadSum += clamp(angDiff(dir, a0) / span, -0.5, 1.5); S.leadN++;
  }
  onBait() { this.baitN++; }
  // called every frame for the recorded human
  sample(dt, me, enemy, enemyBullets) {
    if (!me.alive) return;
    this.t.alive += dt;
    if (me.inBush) this.t.bush += dt;
    if (!enemy.alive) return;
    const dx = enemy.x - me.x, dy = enemy.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 1000) return;
    this.t.combat += dt;
    this.distBins[Math.min(50, Math.floor(d / 20))] += dt; this.distN += dt;
    const ux = dx / d, uy = dy / d;
    const radial = me.vx * ux + me.vy * uy;
    const lateral = -me.vx * uy + me.vy * ux;
    const s = me.speed;
    if (me.skillCd <= 0 && me.def && me.def.skill.kind !== 'none' && d < 450) this.skill.readyT += dt;
    if (me.hp < me.maxHp * 0.45 && d < 520) { this.low.total += dt; if (radial < -0.3 * s) this.low.away += dt; }
    if (radial > 0.3 * s) this.toward += dt; else if (radial < -0.3 * s) this.away += dt;
    const sign = lateral > 0.35 * s ? 1 : lateral < -0.35 * s ? -1 : 0;
    if (sign !== 0) { if (this.latSign !== 0 && sign !== this.latSign) this.flips++; this.latSign = sign; }
    // dodge: bullets that would hit within 0.6s
    for (const b of enemyBullets) {
      if (this.threats.has(b.id)) continue;
      const rx = me.x - b.x, ry = me.y - b.y;
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const bx = b.vx / sp, by = b.vy / sp;
      const along = rx * bx + ry * by;
      if (along <= 0 || along / sp > 0.6) continue;
      const perp = Math.abs(-rx * by + ry * bx);
      if (perp > me.r + 14) continue;
      // only a player who was not already side-stepping can show a reaction time
      const still = Math.abs(-me.vx * by + me.vy * bx) < 0.35 * s;
      this.threats.set(b.id, { t: 0, perpSum: 0, bx, by, still });
    }
    for (const [id, th] of this.threats) {
      if (th.done) continue;
      th.t += dt;
      const perpV = Math.abs(-me.vx * th.by + me.vy * th.bx);
      th.perpSum += perpV * dt;
      if (th.still && perpV > 0.5 * s) { th.still = false; this.reacts.push(th.t); }
      if (th.t >= 0.25) {
        th.done = true; this.threatN++;
        if (th.perpSum / th.t > 0.5 * s) this.dodged++;
      }
    }
  }
  onAttack(me, enemy, dir, attackId, bulletSpeed, inRange) {
    this.attacks++;
    if (inRange) this.combatAttacks++;
    if (!enemy.alive) return;
    const dx = enemy.x - me.x, dy = enemy.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d > 1000) return;
    const a0 = Math.atan2(dy, dx);
    const tt = d / bulletSpeed;
    const a1 = Math.atan2(dy + enemy.vy * tt, dx + enemy.vx * tt);
    const span = angDiff(a1, a0);
    if (Math.abs(span) < 0.05) return; // target not crossing — lead undefined
    this.leadSum += clamp(angDiff(dir, a0) / span, -0.5, 1.5); this.leadN++;
  }
  onHit(attackId) { this.attackHits.add(attackId); }
  onSuper(enemyHpFrac) { this.superHp.push(enemyHpFrac); }

  medianDist() {
    let left = this.distN / 2;
    for (let i = 0; i < this.distBins.length; i++) {
      const t = this.distBins[i];
      if (t >= left && t > 0) return (i + left / t) * 20;
      left -= t;
    }
    return 1000;
  }
  finish() {
    if (this.t.alive < 15 || this.distN < 5) return null; // too little data
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const radialT = this.toward + this.away;
    return {
      brawler: this.brawler,
      dist: this.medianDist(), // the walk in from spawn must not count as a preference
      approach: radialT > 1 ? this.toward / radialT : 0.5,
      strafe: this.flips / Math.max(1, this.t.combat),
      dodge: this.threatN >= 3 ? this.dodged / this.threatN : null,
      lead: !this.autoAim && this.leadN >= 3 ? this.leadSum / this.leadN : null,
      acc: !this.autoAim && this.attacks >= 3 ? this.attackHits.size / this.attacks : null,
      superHp: this.superHp.length ? avg(this.superHp) : null,
      bush: this.t.bush / this.t.alive,
      fire: this.combatAttacks / Math.max(1, this.t.combat),
      tLow: this.pick.n >= 3 ? this.pick.low / this.pick.n : null,
      tNear: this.pick.n >= 3 ? this.pick.near / this.pick.n : null,
      tThreat: this.pick.n >= 3 ? this.pick.threat / this.pick.n : null,
      tCard: this.pick.n >= 3 ? this.pick.card / this.pick.n : null,
      sLead: this.sup.leadN >= 1 ? clamp(this.sup.leadSum / this.sup.leadN, 0, 1.3) : null,
      sManual: this.sup.n >= 1 ? this.sup.manual / this.sup.n : null,
      bait: clamp(this.baitN / Math.max(1, this.t.combat / 20), 0, 1),
      // pressed the moment it is ready ~1, sat on for 3 s ~0.33, never touched in a long fight 0
      skillUse: this.skill.uses ? 1.5 / (1.5 + this.skill.readyT / this.skill.uses) : this.skill.readyT >= 12 ? 0 : null,
      skillHp: this.skill.uses >= 2 ? this.skill.hpSum / this.skill.uses : null,
      react: this.reacts.length >= 3 ? avg(this.reacts) : null,
      caution: this.low.total >= 3 ? this.low.away / this.low.total : null,
    };
  }
}

// Weighted rolling average of the last 5 matches (newest weighs most).
// A match that could not measure a habit (auto-fire has no aim, a 1v1 has no
// target choice, no Super was dragged) carries the learned value forward.
// Without this, five such matches would silently erase it and the clone would
// drop back to a preset. A preset is never promoted to "learned".
export function pushHistory(profile, rec) {
  if (!rec) return;
  const old = profile.cloneHistory || [];
  const prev = cloneStyle(old);
  for (const k of [...ALL_KEYS, ...EXTRA_KEYS]) {
    if (rec[k] == null && old.some((h) => h[k] != null)) rec[k] = prev[k];
  }
  profile.cloneHistory = [rec, ...old].slice(0, 5);
}
export function cloneStyle(history) {
  if (!history || !history.length) return null;
  const W = [5, 4, 3, 2, 1];
  const out = {};
  const mean = (k) => {
    let s = 0, w = 0;
    history.forEach((h, i) => { if (h[k] != null && isFinite(h[k])) { s += h[k] * W[i]; w += W[i]; } });
    return w ? s / w : null;
  };
  // old saves have no NEW_KEYS: those fall back to the normal preset
  for (const k of ALL_KEYS) out[k] = mean(k) ?? PRESETS.normal[k];
  for (const k of EXTRA_KEYS) { const v = mean(k); if (v != null) out[k] = v; }
  const counts = {};
  history.forEach((h) => { counts[h.brawler] = (counts[h.brawler] || 0) + 1; });
  out.brawler = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  out.matches = history.length;
  return habits(out);
}
// turn measured habits into the two numbers the bot brain reads
function habits(style) {
  style.learned = 1; // came from a person: their spacing overrides the fighter's usual bot habit
  style.measured = 1; // dodge, strafe and fire are observations: the bot brain converts them back into settings
  style.reaction = clamp(style.react ?? 0.4 - style.acc * 0.3, 0.14, 0.45);
  if (style.skillUse != null) style.skillIq = clamp(style.skillUse, 0, 0.95);
  return style;
}

// ---------- Share link codec ----------
// A link is `#c=<core>` or `#c=<core>&x=<extra>`.
// core  : version 2, fighter index, 16 stat bytes, name in UTF-8. This is what
//         the 3.x site reads, so it keeps working there. v1 links still decode.
// extra : version 1, id length, fighter id, then (habit index, value) pairs.
//         Unknown habits are skipped, so later versions can add more. A fighter
//         that 3.x does not have travels here, with a close stand-in in core.
const SCALE = { dist: 4, approach: 1 / 255, strafe: 1 / 85, dodge: 1 / 255, lead: 1 / 170, acc: 1 / 255, superHp: 1 / 255, bush: 1 / 255, fire: 1 / 85,
  tLow: 1 / 255, tNear: 1 / 255, tThreat: 1 / 255, tCard: 1 / 255, sLead: 1 / 170, sManual: 1 / 255, bait: 1 / 255,
  skillUse: 1 / 255, skillHp: 1 / 255, react: 1 / 500, caution: 1 / 255 };
const STAND_IN = { guardian: 'brute', duelist: 'phantom', engineer: 'blaster', berserker: 'brute', trapper: 'lancer', elementalist: 'volt' };
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const byte = (v, k) => clamp(Math.round(v / SCALE[k]), 0, 255);

export function encodeClone(name, style) {
  const id = BRAWLER_IDS.includes(style.brawler) ? style.brawler : BRAWLER_IDS[0];
  const bytes = [2, BRAWLER_IDS.indexOf(STAND_IN[id] || id)];
  for (const k of ALL_KEYS) bytes.push(byte(style[k] ?? PRESETS.normal[k], k));
  const clean = String(name || 'Player').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 16) || 'Player';
  const nb = new TextEncoder().encode(clean);
  const core = b64url([...bytes, ...nb.slice(0, 24)]);
  const habitsOut = EXTRA_KEYS.flatMap((k, i) => (style[k] == null ? [] : [i, byte(style[k], k)]));
  if (!STAND_IN[id] && !habitsOut.length) return core;
  const idb = new TextEncoder().encode(id);
  return `${core}&x=${b64url([1, idb.length, ...idb, ...habitsOut])}`;
}
export function decodeClone(code) {
  try {
    if (typeof code !== 'string' || !code.length || code.length > 1024) return null;
    const [core, extra] = code.split('&x=');
    const b = unb64url(core);
    if (!b.length) return null;
    const keys = b[0] === 1 ? STAT_KEYS : b[0] === 2 ? ALL_KEYS : null;
    if (!keys || b.length < 2 + keys.length) return null;
    if (b[1] >= BRAWLER_IDS.length) return null; // no such fighter
    const style = { brawler: BRAWLER_IDS[b[1]] };
    keys.forEach((k, i) => { style[k] = b[2 + i] * SCALE[k]; });
    for (const k of NEW_KEYS) if (style[k] == null) style[k] = PRESETS.normal[k];
    for (const k of ALL_KEYS) if (!isFinite(style[k])) return null;
    const standIn = readExtra(extra, style);
    habits(style);
    const raw = new TextDecoder().decode(b.slice(2 + keys.length));
    const name = (raw.replace(/[\u0000-\u001f\u007f]/g, '').trim() || 'Player').slice(0, 16);
    return standIn ? { name, style, standIn: true } : { name, style };
  } catch (e) { return null; }
}
// A damaged or newer extra part never spoils the link: the core clone still opens.
// Returns true when the fighter is one this version does not have.
function readExtra(extra, style) {
  if (!extra) return false;
  try {
    const b = unb64url(extra);
    if (b[0] !== 1 || b.length < 2 + b[1]) return false;
    const id = new TextDecoder().decode(b.slice(2, 2 + b[1]));
    for (let i = 2 + b[1]; i + 1 < b.length; i += 2) {
      const k = EXTRA_KEYS[b[i]];
      if (k) style[k] = b[i + 1] * SCALE[k];
    }
    if (!BRAWLER_IDS.includes(id)) return true;
    style.brawler = id;
    return false;
  } catch (e) { return false; }
}
