// Skills, ultimates, melee, turrets, snares and status effects. Mixed into ArenaScene.
import { ARENA } from './data.js';
import { sfx } from './audio.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Is a hit travelling in direction `travel` blocked by a shield facing `aim` covering `arc` radians?
export const blockedByShield = (aim, arc, travel) => Math.abs(angDiff(travel + Math.PI, aim)) <= arc / 2;

// A turret only ever picks the closest enemy it can actually see.
class TurretBrain {
  think(dt, me, _enemy, game) {
    let best = null, bd = me.def.attack.range;
    for (const o of game.fighters) {
      if (o.team === me.team || !o.alive || o.dropT > 0 || !game.canSee(me, o)) continue;
      const d = dist(o, me);
      if (d < bd && game.hasLOS(me.x, me.y, o.x, o.y)) { bd = d; best = o; }
    }
    if (best) me.aim = Math.atan2(best.y - me.y, best.x - me.x);
    return { mx: 0, my: 0, attack: best ? me.aim : null, super: null, skill: false };
  }
}
export const turretDef = (S, owner) => ({
  id: 'turret', name: 'Turret', color: 0xffa726, hp: S.hp, speed: 0, accel: 1, reload: S.every, ammo: 1, superCharge: 0,
  attack: { kind: 'single', count: 1, dmg: S.dmg, range: S.range, speed: 950, size: 6, spread: 0.02 },
  skill: { kind: 'none', cd: 999 }, super: { kind: 'none', range: 0 }, look: { r: 22, bullet: 'std', muzzle: 7, step: 'none' }, ownerId: owner,
});

export const ABILITIES = {
  // ---------- statuses ----------
  tickStatus(f, dt) {
    f.skillCd = Math.max(0, f.skillCd - dt);
    f.invulnT -= dt; f.guardT -= dt; f.parryT -= dt; f.aegisT -= dt; f.rushT -= dt; f.rootT -= dt;
    if (f.burnT > 0) {
      f.burnT -= dt; f.burnTick -= dt;
      if (f.burnTick <= 0) { f.burnTick = 0.5; this.damage(f, f.burnDps * 0.5, f.burnSrc, null); }
    }
    if (f.whirlT > 0) {
      const S = f.def.super;
      f.whirlT -= dt; f.whirlTick -= dt; f.aim += dt * 16;
      if (f.whirlTick <= 0) {
        f.whirlTick = S.tick; this.ringFx(f.x, f.y, S.radius, 0xff3d3d); sfx.swing(true);
        for (const o of this.enemiesOf(f)) if (dist(o, f) < S.radius + o.r) this.damage(o, S.dmg * f.dmgMult * this.rageMult(f), f, Math.atan2(o.y - f.y, o.x - f.x), { kb: 120, direct: true });
      }
    }
  },
  rageMult(f) { return f.def.rage ? 1 + f.def.rage * (1 - clamp(f.hp / f.maxHp, 0, 1)) : 1; },
  say(f, word, color = '#9ff3ff') { this.popNumber(f.x, f.y - f.r - 30, word, color, true); },
  push(t, angle, speed, time = 0.16) { if (t.alive && t.speed > 0) t.knock = { t: time, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed }; },
  // farthest free point along a line, so blinks never end inside a wall
  clearPoint(f, angle, max) {
    let bx = f.x, by = f.y;
    for (let d = 16; d <= max; d += 16) {
      const nx = f.x + Math.cos(angle) * d, ny = f.y + Math.sin(angle) * d;
      if (this.blockedAt(nx, ny, f.r)) break;
      bx = nx; by = ny;
    }
    return { x: bx, y: by };
  },

  // ---------- melee ----------
  swingAttack(f, angle) {
    const A = f.def.attack;
    let mult = this.rageMult(f);
    if (A.combo) {
      f.comboN = this.now - f.comboAt < A.combo.window ? (f.comboN % A.combo.hits) + 1 : 1;
      f.comboAt = this.now;
      if (f.comboN === A.combo.hits) { mult *= A.combo.mult; this.ringFx(f.x + Math.cos(angle) * 50, f.y + Math.sin(angle) * 50, 60, f.def.color); }
    }
    if (A.trait && A.trait.lunge) this.lungeInto(f, angle, A);
    this.arcFx(f, angle, A.range, A.arc, f.comboN === 3);
    sfx.swing(A.range > 130);
    if (A.trait) sfx.shoot('melee', f.def.id, A.trait);
    let hit = false;
    for (const o of this.enemiesOf(f)) {
      if (o.dropT > 0 || dist(o, f) > A.range + o.r) continue;
      if (Math.abs(angDiff(Math.atan2(o.y - f.y, o.x - f.x), angle)) > A.arc / 2) continue;
      if (!this.hasLOS(f.x, f.y, o.x, o.y)) continue;
      const a = Math.atan2(o.y - f.y, o.x - f.x);
      const before = o.hp;
      if (this.damage(o, A.dmg * f.dmgMult * mult, f, a, { direct: true, melee: true }) === false) continue;
      this.applyTrait(A.trait, f, o, Math.max(0, before - Math.max(0, o.hp)), a, f.lastAttackId);
      hit = true;
      if (A.knock && f.comboN !== 1) this.push(o, a, A.knock * 1.6, 0.09);
      this.emit('sparks', 8, o.x, o.y);
    }
    if (hit) { this.chargeSuper(f, f.def.superCharge); if (f === this.player && this.recorder) this.recorder.onHit(f.lastAttackId); }
  },
  arcFx(f, angle, range, arc, big) {
    const g = this.add.graphics().setDepth(4200);
    if (this.glowOn && this.q.bloom) g.setBlendMode('ADD');
    g.fillStyle(f.def.color, big ? 0.5 : 0.32);
    g.slice(f.x, f.y, range, angle - arc / 2, angle + arc / 2, false); g.fillPath();
    g.lineStyle(big ? 8 : 5, 0xffffff, 0.9); g.beginPath(); g.arc(f.x, f.y, range - 4, angle - arc / 2, angle + arc / 2); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: big ? 220 : 150, onComplete: () => g.destroy() });
  },

  // ---------- signature skills ----------
  useSkill(f, cmd = {}) {
    const S = f.def.skill;
    if (!f.alive || f.skillCd > 0 || f.stunT > 0 || f.dash || f.whirlT > 0) return false;
    const moving = Math.hypot(cmd.mx || 0, cmd.my || 0) > 0.25;
    const dir = moving ? Math.atan2(cmd.my, cmd.mx) : f.aim;
    const foes = this.enemiesOf(f);
    switch (S.kind) {
      case 'roll':
        if (f.rootT > 0) return false;
        f.dash = { kind: 'roll', t: S.time, a: dir, v: S.dist / S.time }; f.invulnT = S.iframes; f.ammo = Math.min(f.def.ammo, f.ammo + S.ammo);
        this.emit('smoke', 10, f.x, f.y); break;
      case 'vault':
        if (f.rootT > 0) return false;
        f.dash = { kind: 'roll', t: S.time, a: f.aim + Math.PI, v: S.dist / S.time }; f.invulnT = S.iframes; this.emit('smoke', 10, f.x, f.y); break;
      case 'shadow': {
        if (f.rootT > 0) return false;
        const p = this.clearPoint(f, dir, S.dist);
        this.emit('smoke', 12, f.x, f.y); f.x = p.x; f.y = p.y; f.invulnT = S.iframes; this.emit('sparks', 14, p.x, p.y); this.ringFx(p.x, p.y, 55, 0xb36bff); break;
      }
      case 'brace': f.guardT = S.time; this.ringFx(f.x, f.y, 70, 0xff8a3d); break;
      case 'aegis': f.aegisT = S.time; break;
      case 'parry': f.parryT = S.window; this.ringFx(f.x, f.y, 45, 0xffffff); break;
      case 'pulse':
        this.ringFx(f.x, f.y, S.radius, 0x29e3ff); this.emit('sparks', 20, f.x, f.y);
        for (const o of foes) if (dist(o, f) < S.radius + o.r) {
          const a = Math.atan2(o.y - f.y, o.x - f.x);
          if (this.damage(o, S.dmg * f.dmgMult, f, a, { direct: true }) === false) continue;
          this.push(o, a, S.knock); o.stunT = Math.max(o.stunT, S.stun);
        }
        break;
      case 'frost':
        this.ringFx(f.x, f.y, S.radius, 0x9ff3ff); this.emit('sparks', 24, f.x, f.y);
        for (const o of foes) if (dist(o, f) < S.radius + o.r) {
          if (this.damage(o, S.dmg * f.dmgMult, f, null, { direct: true }) === false) continue;
          o.slowT = S.time; o.slowF = S.slow;
        }
        break;
      case 'patch':
        this.ringFx(f.x, f.y, S.radius, 0x7dff5a);
        for (const o of this.fighters) if (o.team === f.team && o.alive && o.kind !== 'decoy' && dist(o, f) <= S.radius) {
          const heal = Math.min(o.maxHp - o.hp, S.heal * f.dmgMult);
          if (heal <= 0) continue;
          o.hp += heal; this.popNumber(o.x, o.y - o.r - 18, '+' + Math.round(heal), '#7dff5a');
          if (f === this.player) this.tally.healed += heal;
        }
        break;
      case 'turret': this.placeTurret(f, S); break;
      case 'bloodrush':
        f.hp = Math.max(1, f.hp - f.maxHp * S.cost); f.rushT = S.time; this.ringFx(f.x, f.y, 70, 0xff3d3d); break;
      case 'snare': this.placeMine(f, f.x, f.y, { dmg: S.dmg, root: S.root, radius: S.radius, life: S.life, arm: 0.5, max: S.max }); break;
      default: return false;
    }
    f.skillCd = S.cd; f.lastAtkT = this.now; f.revealT = Math.max(f.revealT, 0.5); f.skillAt = this.now;
    if (f === this.player) { this.pstats.skills++; this.hud.skillUsed && this.hud.skillUsed(); }
    sfx.skill(S.kind);
    return true;
  },

  // ---------- new ultimates (the original six live in game.js) ----------
  ultimate(f, S, angle, d) {
    const reach = clamp(d, 60, S.range || 0);
    const at = { x: clamp(f.x + Math.cos(angle) * reach, 20, ARENA.w - 20), y: clamp(f.y + Math.sin(angle) * reach, 20, ARENA.h - 20) };
    if (S.kind === 'quake') {
      this.shake(320, 0.018); this.emit('smoke', 24, f.x, f.y); this.emit('chips', 20, f.x, f.y);
      this.ringFx(f.x, f.y, S.radius, 0xffd23f); this.ringFx(f.x, f.y, S.radius * 0.6, 0xffffff); sfx.explode();
      for (const o of this.enemiesOf(f)) if (dist(o, f) < S.radius + o.r) {
        const a = Math.atan2(o.y - f.y, o.x - f.x);
        if (this.damage(o, S.dmg * f.dmgMult, f, a, { big: true }) === false) continue;
        o.stunT = S.stun; this.push(o, a, S.knock);
      }
    } else if (S.kind === 'whirl') {
      f.whirlT = S.time; f.whirlTick = 0;
    } else if (S.kind === 'bladedance') {
      f.dance = S.dashes; this.danceStep(f, angle);
    } else if (S.kind === 'overclock') {
      this.placeTurret(f, S, true);
    } else if (S.kind === 'minefield') {
      for (let i = 0; i < S.mines; i++) {
        const a = i / S.mines * Math.PI * 2, r = i ? S.spread : 0;
        const x = clamp(at.x + Math.cos(a) * r, 20, ARENA.w - 20), y = clamp(at.y + Math.sin(a) * r, 20, ARENA.h - 20);
        if (!this.blockedAt(x, y, 10)) this.placeMine(f, x, y, { dmg: S.dmg, root: 0.6, radius: S.radius, life: S.life, arm: S.arm, max: 12 });
      }
    } else if (S.kind === 'meteor') {
      const foe = this.foeFor(f);
      for (let i = 0; i < S.strikes; i++) {
        const tx = clamp(at.x + (i ? (Math.random() - 0.5) * 170 : 0), 20, ARENA.w - 20), ty = clamp(at.y + (i ? (Math.random() - 0.5) * 170 : 0), 20, ARENA.h - 20);
        this.fx.push({ kind: 'meteor', t: -i * S.gap, T: S.delay, tx: i === 1 && foe && foe.alive && this.canSee(f, foe) ? foe.x : tx, ty: i === 1 && foe && foe.alive && this.canSee(f, foe) ? foe.y : ty, owner: f, S, g: this.add.graphics().setDepth(-0.4) });
      }
    } else return false;
    return true;
  },
  updateMeteor(e, i) {
    const g = e.g; g.clear();
    if (e.t < 0) return;
    const p = Math.min(1, e.t / e.T);
    g.fillStyle(0xff7a1a, 0.14 + 0.18 * p); g.fillCircle(e.tx, e.ty, e.S.radius);
    g.lineStyle(4, 0xffd23f, 0.9); g.strokeCircle(e.tx, e.ty, e.S.radius); g.strokeCircle(e.tx, e.ty, e.S.radius * (1 - p));
    if (p < 1) return;
    g.destroy(); this.fx.splice(i, 1);
    this.emit('fire', 30, e.tx, e.ty); this.emit('smoke', 14, e.tx, e.ty); this.ringFx(e.tx, e.ty, e.S.radius, 0xff7a1a); this.shake(220, 0.012); sfx.explode();
    for (const o of this.enemiesOf(e.owner)) if (Math.hypot(o.x - e.tx, o.y - e.ty) < e.S.radius + o.r) {
      if (this.damage(o, e.S.dmg * e.owner.dmgMult, e.owner, Math.atan2(o.y - e.ty, o.x - e.tx), { big: true }) === false) continue;
      if (o.alive) { o.burnT = 2; o.burnTick = 0.5; o.burnDps = 120 * e.owner.dmgMult; o.burnSrc = e.owner; }
    }
  },
  danceStep(f, fallback) {
    const S = f.def.super;
    let best = null, bd = S.range;
    for (const o of this.enemiesOf(f)) { const d = dist(o, f); if (d < bd && this.teamSees(f.team, o) && this.hasLOS(f.x, f.y, o.x, o.y)) { bd = d; best = o; } }
    const a = best ? Math.atan2(best.y - f.y, best.x - f.x) : fallback;
    const len = best ? Math.min(bd + 30, S.range / 2) : S.range / 3;
    f.aim = a; f.dash = { kind: 'blade', t: S.time, a, v: len / S.time }; f.invulnT = S.time + 0.12;
  },
  bladeHit(f) {
    const S = f.def.super;
    this.arcFx(f, f.aim, S.radius, Math.PI * 2, true); this.emit('sparks', 10, f.x, f.y); sfx.swing(true);
    for (const o of this.enemiesOf(f)) if (dist(o, f) < S.radius + o.r) this.damage(o, S.dmg * f.dmgMult, f, Math.atan2(o.y - f.y, o.x - f.x), { big: true });
    if (--f.dance > 0 && f.alive) this.danceStep(f, f.aim + Math.PI * 0.7);
  },

  // ---------- turrets ----------
  placeTurret(owner, S, big = false) {
    for (const f of [...this.fighters]) if (f.kind === 'turret' && f.ownerRef === owner) this.despawn(f, 'expired');
    const p = this.clearPoint(owner, owner.aim, 70);
    const t = this.spawnTurret(owner.team, turretDef(S, owner.name), p.x, p.y);
    t.ownerRef = owner; t.life = S.life; t.dmgMult = owner.dmgMult; t.maxHp = t.hp = Math.round(S.hp * owner.dmgMult);
    if (big) t.view.body.setScale(t.baseScale *= 1.35);
    this.ringFx(p.x, p.y, 70, 0xffa726); sfx.deployLand();
    return t;
  },

  // ---------- snares and mines ----------
  placeMine(owner, x, y, o) {
    const mine = this.mines.filter((m) => m.owner === owner);
    if (mine.length >= o.max) this.removeMine(mine[0]);
    this.mines.push({ x, y, owner, team: owner.team, dmg: o.dmg * owner.dmgMult, root: o.root, r: o.radius, life: o.life, arm: o.arm, g: this.add.graphics().setDepth(-3) });
  },
  removeMine(m) { m.g.destroy(); const i = this.mines.indexOf(m); if (i >= 0) this.mines.splice(i, 1); },
  updateMines(dt) {
    for (const m of [...this.mines]) {
      m.arm -= dt; m.life -= dt;
      if (m.life <= 0) { this.removeMine(m); continue; }
      const g = m.g; g.clear();
      // your own are drawn clearly; the enemy's are faint but never invisible
      const mine = m.team === 0, a = mine ? 0.85 : 0.3 + 0.12 * Math.sin(this.now * 5);
      g.lineStyle(2, mine ? 0xa8d94a : 0xff5a6a, a); g.strokeCircle(m.x, m.y, m.r * 0.55);
      g.fillStyle(mine ? 0xa8d94a : 0xff5a6a, a); g.fillCircle(m.x, m.y, m.arm > 0 ? 4 : 7);
      if (m.arm > 0) continue;
      const hit = this.fighters.find((o) => o.team !== m.team && o.alive && !(o.dropT > 0) && o.speed > 0 && Math.hypot(o.x - m.x, o.y - m.y) < m.r * 0.55 + o.r);
      if (!hit) continue;
      this.removeMine(m);
      this.emit('fire', 16, m.x, m.y); this.ringFx(m.x, m.y, m.r, 0xa8d94a); sfx.trap();
      if (this.damage(hit, m.dmg, m.owner, null) === false) continue;
      hit.rootT = m.root; this.say(hit, 'SNARED', '#d6ff5f');
      if (m.owner.def.superCharge) this.chargeSuper(m.owner, m.owner.def.superCharge * 0.6);
    }
  },

  // a projectile meets a fighter: parries reflect it, front shields eat it
  deflect(t, b) {
    const travel = Math.atan2(b.vy, b.vx);
    if (t.parryT > 0) {
      t.parryT = 0; b.owner = t; b.vx = -b.vx; b.vy = -b.vy; b.left = Math.max(b.left, 420); b.spr.setRotation(travel + Math.PI);
      this.blockedHit(t, 'PARRY!'); return 'reflect';
    }
    if (t.aegisT > 0 && blockedByShield(t.aim, t.def.skill.arc, travel)) { this.blockedHit(t, null); return 'stop'; }
    return null;
  },
  blockedHit(t, word) {
    if (word) this.say(t, word, '#ffffff');
    if (t === this.player) this.tally.blocked++;
    this.emit('sparks', 6, t.x + Math.cos(t.aim) * t.r, t.y + Math.sin(t.aim) * t.r); sfx.block();
  },

  // ---------- drawing for timed states (called from render) ----------
  drawStatus(g, f, y) {
    const now = this.now;
    if (f.aegisT > 0) { const a = f.def.skill.arc / 2; for (const [w, al] of [[14, 0.25], [5, 1]]) { g.lineStyle(w, 0xffd23f, al); g.beginPath(); g.arc(f.x, y, f.r + 16, f.aim - a, f.aim + a); g.strokePath(); } }
    if (f.guardT > 0) { g.lineStyle(5, 0xff8a3d, 0.9); g.strokeCircle(f.x, y, f.r + 12); g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(f.x, y, f.r + 17); }
    if (f.parryT > 0) { g.lineStyle(4, 0xffffff, 1); g.strokeCircle(f.x, y, f.r + 10 + 10 * (f.parryT / f.def.skill.window)); }
    if (f.invulnT > 0) { g.lineStyle(2, 0x9ff3ff, 0.8); g.strokeCircle(f.x, y, f.r + 6); }
    if (f.rushT > 0) { g.lineStyle(3, 0xff3d3d, 0.5 + 0.4 * Math.sin(now * 14)); g.strokeCircle(f.x, y, f.r + 9); }
    if (f.rootT > 0) { g.lineStyle(4, 0xa8d94a, 0.95); for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.4; g.lineBetween(f.x + Math.cos(a) * (f.r + 14), y + Math.sin(a) * (f.r + 14), f.x + Math.cos(a) * f.r * 0.4, y + Math.sin(a) * f.r * 0.4); } }
    if (f.burnT > 0) for (let k = 0; k < 3; k++) { g.fillStyle(k % 2 ? 0xffd23f : 0xff5a1a, 0.9); g.fillCircle(f.x - 14 + k * 14, y - f.r * 0.4 - ((now * 60 + k * 11) % 22), 4); }
    if (f.slowT > 0 && f.slowF < 0.55) { g.lineStyle(2, 0x9ff3ff, 0.9); for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.7; g.fillStyle(0xd6f4ff, 0.9); g.fillCircle(f.x + Math.cos(a) * (f.r + 4), y + Math.sin(a) * (f.r + 4), 3); } }
  },
};
export { TurretBrain };
