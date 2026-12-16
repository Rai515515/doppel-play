// Bot brain. Ladder bots and clones use the same brain; only the "style" differs.
import { BUSHES, ARENA, WALLS } from './data.js';
import { clearLine, findPath, nextWaypoint } from './nav.js';
import { PRESETS } from './clone.js';
import { BRAWLERS } from './roster.js';

const rand = (a, b) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A clone's habits are what the recorder SAW its human do, not bot settings: a bot
// that never tries to dodge is still seen dodging some shots, because it weaves.
// Each pair is [setting, what the recorder then measures]; short-range fighters are
// seen differently from the rest (tools/clone-experiment.mjs checks the result).
// Reading a table backwards gives the setting that reproduces the human.
const SEEN = {
  short: {
    dodge: [[0, 0.20], [0.25, 0.41], [0.5, 0.66], [0.75, 0.74], [1, 0.76]],
    strafe: [[0.1, 0.62], [0.5, 0.90], [1, 1.20], [1.5, 1.37], [2, 1.64]],
    fire: [[0.3, 0.23], [0.6, 0.33], [0.9, 0.37], [1.2, 0.44], [1.6, 0.53], [2, 0.62]],
    superHp: [[0, 0], [1, 0.6]],
  },
  long: {
    dodge: [[0, 0.41], [0.25, 0.60], [0.5, 0.78], [0.75, 0.87], [1, 0.89]],
    strafe: [[0.1, 0.62], [0.5, 1.08], [1, 1.38], [1.5, 1.60], [2, 1.70]],
    fire: [[0.3, 0.29], [0.6, 0.54], [0.9, 0.73], [1.2, 0.79], [1.6, 0.92], [2, 1.0]],
    superHp: [[0, 0], [1, 0.6]],
  },
};
export function settingFor(reach, habit, seen) {
  const T = SEEN[reach][habit];
  if (seen <= T[0][1]) return T[0][0];
  for (let i = 1; i < T.length; i++) {
    const [a, x] = T[i - 1], [b, y] = T[i];
    if (seen <= y) return a + (b - a) * (seen - x) / (y - x);
  }
  return T[T.length - 1][0];
}
const isShort = (A) => !!A && (A.kind === 'melee' || A.range < 300);

export class BotBrain {
  constructor(style, brawler) {
    this.s = { ...PRESETS.normal, ...style }; // older styles have no target/Super/bait keys
    const reach = isShort(BRAWLERS[brawler]?.attack) ? 'short' : 'long';
    if (style.measured) for (const k in SEEN[reach]) this.s[k] = settingFor(reach, k, this.s[k]);
    this.role = ROLE[brawler] || (BRAWLERS[brawler]?.attack.kind === 'melee' ? 'brawler' : 'fighter');
    this.skillWait = rand(1, 2.5); this.drift = { x: 0, y: 0 };
    this.path = null; this.pathT = 0; this.progress = null; this.stuckT = 0; this.unstickT = 0; this.wanted = 0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.nextFlip = this.flipDelay();
    this.fireWait = rand(0.4, 0.9);
    this.history = []; // enemy positions for reaction delay
    this.seen = new Set();
    this.dodge = null;
    this.bushMode = false; this.bushTimer = 0;
    this.lastSeen = null;
    this.stuck = 0;
  }
  flipDelay() {
    const rate = Math.max(0.05, this.s.strafe);
    return clamp(-Math.log(1 - Math.random()) / rate, 0.25, 8);
  }

  think(dt, me, enemy, game) {
    const out = { mx: 0, my: 0, attack: null, super: null, skill: false };
    if (!me.alive) return out;
    const s = this.s, B = me.def;
    const now = game.now;

    // perception with reaction delay (forget the old target's trail when switching targets)
    if (enemy !== this.target) { this.target = enemy; this.history = []; this.lastSeen = null; }
    const visible = enemy.alive && game.canSee(me, enemy);
    if (visible) this.history.push({ t: now, x: enemy.x, y: enemy.y, vx: enemy.vx, vy: enemy.vy });
    while (this.history.length > 1 && now - this.history[1].t > s.reaction) this.history.shift();
    const perceived = this.history.length && now - this.history[0].t < 1.5 ? this.history[0] : null;
    if (visible) {
      this.lastSeen = { x: enemy.x, y: enemy.y, t: now };
      const k = Math.min(1, dt * 1.5); this.drift.x += (enemy.vx - this.drift.x) * k; this.drift.y += (enemy.vy - this.drift.y) * k;
    }

    let dx = 0, dy = 0;
    let travel = null; // a place we are walking to (path-find if a wall is in the way)
    const goal = perceived || (this.lastSeen && now - this.lastSeen.t < 4 ? this.lastSeen : null);

    if (!enemy.alive || !goal) {
      // roam toward the centre / a bush
      const tgt = this.bushMode ? nearestBush(me) : { x: ARENA.w / 2 + Math.sin(now * 0.3) * 200, y: ARENA.h / 2 };
      dx = tgt.x - me.x; dy = tgt.y - me.y; travel = tgt;
    } else {
      const ex = goal.x - me.x, ey = goal.y - me.y;
      const d = Math.hypot(ex, ey) || 1;
      const ux = ex / d, uy = ey / d;
      const range = B.attack.range * me.rangeMult;
      // the kit shapes the spacing the style asks for
      // a learned clone holds its human's spacing, but never so far out that it cannot attack
      const want = s.learned ? clamp(s.dist, 60, range * 0.95)
        : this.role === 'brawler' ? clamp(Math.min(s.dist, range * 0.55), 60, range) // Brute: get in their face
        : this.role === 'sniper' ? clamp(Math.max(s.dist, range * 0.7), 70, range * 1.0)      // Lancer: hold the long lane
        : this.role === 'flanker' ? clamp(Math.min(s.dist, range * 0.8), 60, range)
        : this.role === 'support' ? range * 0.85                                            // Medic: poke from near the edge
        : clamp(s.dist, 70, range * 1.05);
      const hurt = me.hp / me.maxHp;
      const los = game.hasLOS(me.x, me.y, goal.x, goal.y);
      let radial = 0;
      if (!los || !visible) radial = 0.9; // go find them
      else if (d > want + (s.learned ? 25 : 45)) radial = 0.35 + 0.65 * s.approach;
      else if (d < want - (s.learned ? 25 : 45)) radial = -(0.35 + 0.65 * (1 - s.approach));
      // hungry for the kill: aggressive players push weak targets
      if (visible && enemy.hp / enemy.maxHp < 0.3 && s.approach > 0.55) radial = Math.max(radial, 0.8);
      // badly hurt and out-healthed: cautious players break away to regenerate, aggressive ones stay in
      // a clone that has watched its human backs off at the health they do
      const backAt = s.caution != null ? 0.6 * s.caution : 0.45 - 0.4 * s.approach;
      const retreat = visible && hurt < backAt && enemy.hp / enemy.maxHp > hurt + 0.2 && me.kind !== 'clone';
      if (retreat) radial = -1;
      this.nextFlip -= dt;
      if (this.nextFlip <= 0) { this.strafeDir *= -1; this.nextFlip = this.flipDelay(); }
      let lat = los && visible ? clamp(0.25 + s.strafe * 0.5, 0.25, 1) : 0.15;
      // a short reach only works up close: run straight in, weave only once there
      // (a learned clone keeps its human's way of approaching, except with a blade)
      const blade = B.attack.kind === 'melee';
      if ((blade || (!s.learned && isShort(B.attack))) && !retreat && d > range * 0.8) { radial = 1; lat *= 0.3; }
      dx = ux * radial - uy * lat * this.strafeDir;
      dy = uy * radial + ux * lat * this.strafeDir;
      if (!retreat && (!los || !visible || (radial > 0.3 && d > want + 120))) travel = goal;
      // brawler-specific habits
      if (this.role === 'support') { // Medic: stay behind the ally who needs healing most (else the nearest)
        const need = (o) => (1 - o.hp / o.maxHp) * 900 - Math.hypot(o.x - me.x, o.y - me.y);
        const mate = game.fighters.filter((o) => o !== me && o.team === me.team && o.alive && o.kind !== 'decoy')
          .sort((a, b) => need(b) - need(a))[0];
        if (mate) {
          const mx = mate.x - ux * 150, my = mate.y - uy * 150; // 150 px behind the ally, away from the enemy
          const md = Math.hypot(mx - me.x, my - me.y) || 1;
          if (md > 40) { dx = (mx - me.x) / md + dx * 0.25; dy = (my - me.y) / md + dy * 0.25; travel = { x: mx, y: my }; }
        }
      }

      // trap baiting (learned): stand so the enemy backs away from me into a trap
      if (visible && s.bait > 0.15 && game.trapNear) {
        const T = game.trapNear(goal.x, goal.y, 260);
        if (T) {
          const tx = goal.x - T.x, ty = goal.y - T.y, tl = Math.hypot(tx, ty) || 1;
          const px = goal.x + tx / tl * Math.min(want, 240) - me.x, py = goal.y + ty / tl * Math.min(want, 240) - me.y, pl = Math.hypot(px, py) || 1;
          const b = Math.min(0.8, s.bait * 0.9);
          dx = dx * (1 - b) + px / pl * b; dy = dy * (1 - b) + py / pl * b;
        }
      }

      // bushes
      this.bushTimer -= dt;
      if (this.bushTimer <= 0) { this.bushMode = Math.random() < s.bush * 1.6; this.bushTimer = rand(2.5, 5); }
      if (this.bushMode && !me.inBush) {
        const b = nearestBush(me);
        const bd = Math.hypot(b.x - me.x, b.y - me.y);
        if (bd < 320) { dx = dx * 0.4 + (b.x - me.x) / bd; dy = dy * 0.4 + (b.y - me.y) / bd; }
      } else if (this.bushMode && me.inBush && d > want - 40) { dx *= 0.15; dy *= 0.15; }

      // attack
      this.fireWait -= dt;
      const reach = B.attack.kind === 'melee' ? range + (enemy.r || 22) * 0.7 : range * 0.98;
      if (visible && perceived && los && d < reach && me.ammo >= 1 && this.fireWait <= 0 && me.canAttack()) {
        const melee = B.attack.kind === 'melee';
        const tt = melee ? 0 : d / B.attack.speed;
        let lead = clamp(s.lead, 0, 1.3);
        // a habit reader: lead fully against someone running one way, barely against someone weaving
        if (s.adapt) { const run = Math.hypot(this.drift.x, this.drift.y) / Math.max(1, enemy.speed); lead = run > 0.7 ? 1 : run < 0.3 ? 0.2 : lead; }
        // aim from where they are now, leading by the velocity we noticed (reaction-delayed),
        // so a clone leads its shots about as much as the human it copies
        const ax = enemy.x + perceived.vx * tt * lead - me.x;
        const ay = enemy.y + perceived.vy * tt * lead - me.y;
        const jitter = (1 - s.acc) * 0.32 * gauss();
        out.attack = Math.atan2(ay, ax) + jitter;
        this.fireWait = clamp((1 / Math.max(0.2, s.fire)) * rand(0.6, 1.4), 0.2, 4) * (melee ? 0.45 : 1);
      }
      // signature skill: only as often and as well as the difficulty allows
      this.skillWait -= dt;
      if (this.skillWait <= 0 && me.skillCd <= 0 && visible && B.skill.kind !== 'none') {
        this.skillWait = 0.15 + (1 - (s.skillIq ?? 0.45)) * 0.5;
        // learned habit: a defensive skill pressed at the health the human presses it
        const habit = s.skillHp != null && GUARDS.has(B.skill.kind) && me.hp / me.maxHp <= s.skillHp && d < 340;
        // a short-range bot also blinks in to close the last stretch, not only to get out of trouble
        const gap = !s.learned && B.skill.kind === 'shadow' && d > range * 1.05 && d < range + 200;
        if (Math.random() < (s.skillIq ?? 0.45) && (habit || gap || wantsSkill(B.skill, me, enemy, d, game))) out.skill = true;
      }
      // super
      if (me.superReady() && visible && los) {
        const sp = B.super;
        const frac = enemy.hp / enemy.maxHp;
        const reach = sp.kind === 'dash' ? sp.range + sp.radius * 0.6 : sp.kind === 'shield' ? 520 : sp.kind === 'blink' ? sp.range + 160
          : sp.kind === 'quake' ? sp.radius * 0.85 : sp.kind === 'whirl' ? sp.radius * 1.4 : sp.kind === 'overclock' ? 560 : sp.range;
        const allyHurt = sp.kind === 'shield' && game.fighters.some((o) => o !== me && o.team === me.team && o.alive && o.kind !== 'decoy' && o.hp < o.maxHp * 0.7);
        const want = sp.kind === 'shield' ? allyHurt || me.hp / me.maxHp < 0.6 || d < 420
          : sp.kind === 'blink' && me.hp / me.maxHp < 0.35 ? true // Phantom escapes with the blink
          : sp.kind === 'stun' && game.fighters.filter((o) => o.team !== me.team && o.alive && Math.hypot(o.x - enemy.x, o.y - enemy.y) < sp.radius).length > 1 ? true
          : sp.kind === 'overclock' || sp.kind === 'quake' ? true
          : frac <= s.superHp + 0.05;
        if (want && d < reach) { // lead the Super the way the human it copies does
          const k = clamp(s.sLead || 0, 0, 1.3) * 0.5;
          const lx = ex + (perceived ? perceived.vx : 0) * k, ly = ey + (perceived ? perceived.vy : 0) * k;
          const away = sp.kind === 'blink' && me.hp / me.maxHp < 0.35;
          out.super = { angle: Math.atan2(ly, lx) + (away ? Math.PI : 0), dist: Math.min(Math.hypot(lx, ly), sp.range || 0) };
        }
      }
    }

    // objective (Core Rush): stand on the zone unless an enemy is right on us
    if (game.objective) {
      const o = game.objective, od = Math.hypot(o.x - me.x, o.y - me.y);
      const fighting = enemy.alive && visible && Math.hypot(enemy.x - me.x, enemy.y - me.y) < B.attack.range * 0.8;
      if (od > o.r * 0.6 && !fighting) { dx = (o.x - me.x) / od + dx * 0.3; dy = (o.y - me.y) / od + dy * 0.3; travel = o; }
      else if (od > o.r * 0.85) { dx += (o.x - me.x) / od * 0.6; dy += (o.y - me.y) / od * 0.6; }
    }

    // walls in the way: follow a path around them instead of grinding into the corner
    if (travel && !clearLine(WALLS, me.x, me.y, travel.x, travel.y, me.r)) {
      const w = this.follow(dt, me, travel, game);
      if (w) { const l = Math.hypot(w.x - me.x, w.y - me.y) || 1; dx = (w.x - me.x) / l; dy = (w.y - me.y) / l; }
    }

    // stuck recovery: wanted to move for a while but barely did -> swap sides and path out
    if (!this.progress || now - this.progress.t > 0.5) {
      if (this.progress && this.wanted > 0.6 && Math.hypot(me.x - this.progress.x, me.y - this.progress.y) < me.speed * 0.12) {
        this.stuckT++; this.strafeDir *= -1; this.path = null; this.unstickT = 0.4;
      } else this.stuckT = 0;
      this.progress = { x: me.x, y: me.y, t: now };
    }
    if (this.unstickT > 0) {
      this.unstickT -= dt;
      const w = this.follow(dt, me, travel || goal || { x: ARENA.w / 2, y: ARENA.h / 2 }, game);
      if (w) { const l = Math.hypot(w.x - me.x, w.y - me.y) || 1; dx = (w.x - me.x) / l; dy = (w.y - me.y) / l; }
    }

    // dodge incoming bullets
    if (this.dodge && (this.dodge.t -= dt) > 0) { dx = this.dodge.x; dy = this.dodge.y; }
    else {
      this.dodge = null;
      for (const b of game.bullets) {
        if (b.owner.team === me.team || this.seen.has(b.id)) continue;
        const rx = me.x - b.x, ry = me.y - b.y;
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const bx = b.vx / sp, by = b.vy / sp;
        const along = rx * bx + ry * by;
        if (along <= 0 || along / sp > 0.55) continue;
        const cross = -rx * by + ry * bx;
        if (Math.abs(cross) > me.r + 14) continue;
        this.seen.add(b.id);
        if (Math.random() < s.dodge) {
          const side = cross >= 0 ? 1 : -1;
          this.dodge = { t: 0.28, x: -by * side, y: bx * side };
          dx = this.dodge.x; dy = this.dodge.y;
          break;
        }
      }
      if (this.seen.size > 200) this.seen.clear();
    }

    // traps: get out of an active / about-to-fire trap first
    const esc = game.hazardEscape ? game.hazardEscape(me) : null;
    if (esc) { dx = esc.x; dy = esc.y; }

    // steer around walls and live traps
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      let a = Math.atan2(dy, dx);
      const mag = esc ? 1 : Math.min(1, len);
      const tries = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4];
      let found = false;
      for (const t of tries) {
        const aa = a + t * (this.strafeDir || 1), px = me.x + Math.cos(aa) * 46, py = me.y + Math.sin(aa) * 46;
        if (!game.blockedAt(px, py, me.r) && !(game.hazardAt && !esc && game.hazardAt(px, py, me.r))) { a = aa; found = true; break; }
      }
      if (!found) for (const t of tries) {
        const aa = a + t * (this.strafeDir || 1);
        if (!game.blockedAt(me.x + Math.cos(aa) * 46, me.y + Math.sin(aa) * 46, me.r)) { a = aa; break; }
      }
      out.mx = Math.cos(a) * mag; out.my = Math.sin(a) * mag;
    }
    this.wanted = Math.hypot(out.mx, out.my);
    return out;
  }

  // next step along a cached path (re-planned a few times a second, or when the target moves a lot)
  follow(dt, me, to, game) {
    this.pathT -= dt;
    if (!this.path || this.pathT <= 0 || Math.hypot(to.x - this.path.to.x, to.y - this.path.to.y) > 90) {
      const cost = game.hazardAt ? (x, y) => (game.hazardAt(x, y, me.r) ? 40 : 0) : null;
      const pts = findPath(WALLS, me, to, me.r, cost);
      this.path = { pts: pts || [], to: { x: to.x, y: to.y } };
      this.pathT = 0.35 + Math.random() * 0.2; // spread re-planning across bots
    }
    const P = this.path.pts;
    while (P.length > 1 && Math.hypot(P[0].x - me.x, P[0].y - me.y) < 30) P.shift();
    return nextWaypoint(WALLS, me, P, me.r);
  }
}

function nearestBush(me) {
  let best = null, bd = 1e9;
  for (const b of BUSHES) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const d = Math.hypot(cx - me.x, cy - me.y);
    if (d < bd) { bd = d; best = { x: cx, y: cy }; }
  }
  return best;
}

const GUARDS = new Set(['roll', 'shadow', 'vault', 'brace', 'aegis', 'patch']);
const ROLE = { medic: 'support', phantom: 'flanker', brute: 'brawler', lancer: 'sniper', trapper: 'sniper', elementalist: 'fighter', guardian: 'brawler', duelist: 'flanker', berserker: 'brawler', engineer: 'fighter' };

// is there a shot about to arrive?
function incoming(me, game, within = 0.3) {
  for (const b of game.bullets) {
    if (b.owner.team === me.team) continue;
    const rx = me.x - b.x, ry = me.y - b.y, sp = Math.hypot(b.vx, b.vy) || 1;
    const along = (rx * b.vx + ry * b.vy) / sp;
    if (along > 0 && along / sp < within && Math.abs(-rx * b.vy + ry * b.vx) / sp < me.r + 14) return true;
  }
  return false;
}
// would pressing the skill right now be sensible? (uses only what the bot can see)
export function wantsSkill(S, me, enemy, d, game) {
  const hp = me.hp / me.maxHp;
  const swingNear = enemy.def.attack.kind === 'melee' && d < enemy.def.attack.range + 50;
  switch (S.kind) {
    case 'roll': case 'shadow': return incoming(me, game) || (swingNear && hp < 0.7) || (hp < 0.3 && d < 260);
    case 'vault': return d < 210 || (incoming(me, game) && hp < 0.5);
    case 'brace': case 'aegis': return incoming(me, game, 0.45) || (swingNear && hp < 0.8);
    case 'parry': return incoming(me, game, 0.22) || (swingNear && enemy.attackCd <= 0.1);
    case 'pulse': case 'frost': return d < S.radius * 0.85;
    case 'patch': return hp < 0.6 || game.fighters.some((o) => o !== me && o.team === me.team && o.alive && o.speed > 0 && o.hp < o.maxHp * 0.5 && Math.hypot(o.x - me.x, o.y - me.y) < S.radius);
    case 'turret': return d < S.range;
    case 'bloodrush': return hp > 0.4 && d < 320;
    case 'snare': return d < 320;
    default: return false;
  }
}
