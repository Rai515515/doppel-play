// What a weapon sidegrade does beyond its numbers. Mixed into ArenaScene.
import { ARENA, WALLS } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How each trait's shot looks, so both players can read it in flight.
const LOOK = {
  pierce: { tint: 0xffffff, sx: 1.7, sy: 0.85 }, bounce: { tint: 0xffe066, sx: 1, sy: 1 }, splash: { tint: 0xff8a3d, sx: 1.45, sy: 1.45 },
  slow: { tint: 0x9fe8ff, sx: 1.15, sy: 1.15 }, leech: { tint: 0xd07bff, sx: 1.1, sy: 1.1 }, mend: { tint: 0x8dff70, sx: 1.2, sy: 1.2 },
  knock: { tint: 0xffc04d, sx: 1.2, sy: 1.3 }, ramp: { tint: 0xfff2b0, sx: 1.3, sy: 0.9 }, jumps: { tint: 0x7df9ff, sx: 1.2, sy: 1.2 },
};
export const shotLook = (trait) => (trait ? LOOK[Object.keys(trait)[0]] : null);

// Damage multiplier for a shot that has covered \`frac\` of its range.
export const rampMult = (ramp, frac) => 1 - ramp * 0.5 + ramp * clamp(frac, 0, 1);

export const WEAPON_TRAITS = {
  // turn the shot off the wall (or arena edge) it just entered
  bounceShot(b, wall) {
    const vertical = wall ? b.px <= wall.x || b.px >= wall.x + wall.w : b.x < 0 || b.x > ARENA.w;
    if (vertical) b.vx = -b.vx; else b.vy = -b.vy;
    b.x = b.px; b.y = b.py; b.bounces--;
    b.spr.setRotation(Math.atan2(b.vy, b.vx));
    this.emit('sparks', 3, b.x, b.y);
  },
  splashAt(owner, x, y, dmg, S, skip) {
    this.ringFx(x, y, S.r, 0xff8a3d); this.emit('fire', 6, x, y);
    for (const o of this.enemiesOf(owner)) {
      if (o === skip || o.dropT > 0 || Math.hypot(o.x - x, o.y - y) > S.r + o.r || !this.hasLOS(x, y, o.x, o.y)) continue;
      this.damage(o, dmg * S.mult, owner, Math.atan2(o.y - y, o.x - x));
    }
  },
  // everything that happens to the victim and the shooter after a weapon hit that did \`dealt\` damage
  applyTrait(trait, src, t, dealt, angle, attackId) {
    if (!trait) return;
    // one shove per attack: a burst or a spread must not hold the target in place
    if (trait.knock && t.shovedBy !== attackId) { t.shovedBy = attackId; this.push(t, angle, trait.knock, 0.12); }
    if (trait.slow && t.alive && !(t.slowT > 0 && t.slowF < trait.slow.f)) { t.slowT = trait.slow.t; t.slowF = trait.slow.f; }
    if (trait.leech && src.alive) this.mendBy(src, dealt * trait.leech);
    if (trait.mend && src.alive) {
      let ally = null, worst = 1;
      for (const o of this.fighters) {
        if (o === src || o.team !== src.team || !o.alive || o.kind === 'decoy' || Math.hypot(o.x - src.x, o.y - src.y) > trait.mend.r) continue;
        const frac = o.hp / o.maxHp;
        if (frac < worst) { worst = frac; ally = o; }
      }
      if (ally) { this.mendBy(ally, dealt * trait.mend.frac); this.zap(src.x, src.y, ally.x, ally.y); }
      else this.mendBy(src, dealt * trait.mend.frac * 0.4); // alone, only a trickle
    }
  },
  mendBy(f, amount) {
    const heal = Math.min(f.maxHp - f.hp, amount);
    if (heal <= 0) return;
    f.hp += heal;
    if (f === this.player) this.tally.healed += heal;
  },
  // step into the nearest enemy inside the swing's arc before it lands
  lungeInto(f, angle, A) {
    let best = null, bd = A.range + A.trait.lunge;
    for (const o of this.enemiesOf(f)) {
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < bd && this.hasLOS(f.x, f.y, o.x, o.y) && Math.abs(Math.atan2(Math.sin(Math.atan2(o.y - f.y, o.x - f.x) - angle), Math.cos(Math.atan2(o.y - f.y, o.x - f.x) - angle))) <= A.arc / 2) { best = o; bd = d; }
    }
    if (!best || f.rootT > 0 || bd <= A.range * 0.6) return;
    const p = this.clearPoint(f, Math.atan2(best.y - f.y, best.x - f.x), Math.min(A.trait.lunge, bd - A.range * 0.5));
    this.emit('smoke', 4, f.x, f.y);
    f.x = p.x; f.y = p.y;
  },
  wallAt(x, y) { return WALLS.find((w) => x > w.x && x < w.x + w.w && y > w.y - 8 && y < w.y + w.h); },
};
