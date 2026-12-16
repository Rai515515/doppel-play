// Procedural fighter animation. The fighters are single top-down sprites facing
// their aim, so every state is a transform: scale, sway and a push along or
// across the aim. Pure functions of time (no Phaser), so they can be unit tested.
//
// Each fighter has its own numbers, so they move differently, not just look different.

export const MOTION = {
  blaster: { breathe: [2.6, 0.018], walk: [14, 0.06, 0.06], recoil: [9, 0.16],  lunge: 0,  lean: 0.02, jitter: 0,   ko: 'spin' },
  lancer:  { breathe: [1.8, 0.012], walk: [12, 0.04, 0.03], recoil: [15, 0.38], lunge: 0,  lean: 0.05, jitter: 0,   ko: 'fall' },
  brute:   { breathe: [1.6, 0.035], walk: [9, 0.11, 0.11],  recoil: [6, 0.24],  lunge: 11, lean: 0.01, jitter: 0,   ko: 'topple' },
  volt:    { breathe: [6.0, 0.02],  walk: [18, 0.05, 0.035], recoil: [7, 0.14], lunge: 0,  lean: 0.03, jitter: 1.1, ko: 'flicker' },
  phantom: { breathe: [2.2, 0.025], walk: [20, 0.03, 0.02], recoil: [5, 0.12],  lunge: 8,  lean: 0.11, jitter: 0,   ko: 'dissolve' },
  medic:   { breathe: [1.9, 0.04],  walk: [11, 0.055, 0.05], recoil: [6, 0.2],  lunge: 0,  lean: 0,    jitter: 0,   ko: 'rise' },
  guardian:     { breathe: [1.4, 0.022], walk: [8, 0.08, 0.09],  recoil: [3, 0.26],  lunge: 14, lean: 0.015, jitter: 0,   ko: 'topple' },
  duelist:      { breathe: [3.1, 0.02],  walk: [17, 0.035, 0.03], recoil: [4, 0.13], lunge: 15, lean: 0.09,  jitter: 0,   ko: 'spin' },
  engineer:     { breathe: [2.3, 0.022], walk: [12, 0.07, 0.04],  recoil: [8, 0.18], lunge: 0,  lean: 0.02,  jitter: 0.25, ko: 'flicker' },
  berserker:    { breathe: [4.0, 0.035], walk: [13, 0.09, 0.08],  recoil: [2, 0.22], lunge: 18, lean: 0.07,  jitter: 0.3, ko: 'fall' },
  trapper:      { breathe: [2.0, 0.016], walk: [15, 0.045, 0.05], recoil: [12, 0.3], lunge: 0,  lean: 0.08,  jitter: 0,   ko: 'dissolve' },
  elementalist: { breathe: [2.9, 0.045], walk: [10, 0.03, 0.025], recoil: [7, 0.28], lunge: 4,  lean: 0.01,  jitter: 0.5, ko: 'rise' },
};

export const ATTACK_WINDUP = 0.05; // brief stretch before the kick-back
const HIT_T = 0.14, CAST_T = 0.34, SPAWN_T = 0.3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// state: { brawler, t, speed (0..1 of top speed), attackAge, hitAge, castAge, spawnAge, stunned, seed }
// returns: { sx, sy, rot (added to aim), fwd, side (world px along / across the aim), alpha }
export function pose(s, reduced = false) {
  const M = MOTION[s.brawler] || MOTION.blaster;
  const t = s.t + (s.seed || 0);
  const out = { sx: 1, sy: 1, rot: 0, fwd: 0, side: 0, alpha: 1 };
  const k = reduced ? 0.4 : 1;
  const moving = clamp((s.speed || 0) * 1.6, 0, 1);

  // idle breathing fades out as the walk cycle fades in
  const b = Math.sin(t * M.breathe[0]) * M.breathe[1] * (1 - moving);
  out.sx += b * k; out.sy += b * k;

  if (moving > 0) {
    const [f, bob, sway] = M.walk, step = Math.sin(t * f);
    out.sx += (Math.abs(step) * bob - bob / 2) * moving * k;
    out.sy -= (Math.abs(step) * bob - bob / 2) * moving * k;
    out.rot += step * sway * moving * k;
    out.side += step * sway * 26 * moving * k;
    out.sx += M.lean * moving * k; // stretch into the run
  }
  if (M.jitter && !reduced) { out.fwd += Math.sin(t * 47) * M.jitter * 0.5; out.side += Math.cos(t * 39) * M.jitter; }

  const [kick, rec] = M.recoil;
  if (s.attackAge != null && s.attackAge >= 0 && s.attackAge < rec) {
    if (s.attackAge < ATTACK_WINDUP) {
      const p = s.attackAge / ATTACK_WINDUP;
      out.fwd += M.lunge * p; out.sx += 0.1 * p * k; out.sy -= 0.06 * p * k;
    } else {
      const p = 1 - (s.attackAge - ATTACK_WINDUP) / (rec - ATTACK_WINDUP); // 1 -> 0 recovery
      out.fwd += (M.lunge * 0.5 - kick) * p * p; out.sx -= 0.09 * p * k; out.sy += 0.07 * p * k;
    }
  }
  if (s.hitAge != null && s.hitAge >= 0 && s.hitAge < HIT_T) {
    const p = 1 - s.hitAge / HIT_T;
    out.sx -= 0.16 * p * k; out.sy += 0.16 * p * k; out.fwd -= 5 * p * k;
  }
  if (s.castAge != null && s.castAge >= 0 && s.castAge < CAST_T) { // Super: crouch then burst
    const p = s.castAge / CAST_T;
    const pulse = p < 0.25 ? -0.14 * (p / 0.25) : 0.34 * Math.sin(Math.PI * (p - 0.25) / 0.75);
    out.sx += pulse * k; out.sy += pulse * k;
  }
  if (s.spawnAge != null && s.spawnAge >= 0 && s.spawnAge < SPAWN_T) { // deploy / respawn pop with overshoot
    const p = s.spawnAge / SPAWN_T, e = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
    out.sx *= 0.4 + 0.6 * e; out.sy *= 0.4 + 0.6 * e;
    out.alpha = Math.min(1, p * 2.5);
  }
  if (s.stunned) { out.rot += Math.sin(t * 24) * 0.09 * k; out.sx *= 0.96; }
  return out;
}

// Knockout animation per fighter: progress 0..1 -> offsets for the fallen sprite.
export function koPose(brawler, p) {
  const style = (MOTION[brawler] || MOTION.blaster).ko;
  const e = 1 - (1 - p) * (1 - p);
  const fade = p < 0.45 ? 1 : 1 - (p - 0.45) / 0.55;
  const base = { sx: 1, sy: 1, rot: 0, dy: 0, back: 26 * e, alpha: fade, dur: 0.75, style };
  if (style === 'spin') return { ...base, rot: e * Math.PI * 2.2, sx: 1 - 0.35 * e, sy: 1 - 0.35 * e };
  if (style === 'fall') return { ...base, rot: e * 0.7, sx: 1 + 0.25 * e, sy: 1 - 0.55 * e, back: 46 * e };
  if (style === 'topple') return { ...base, rot: -e * 1.35, sx: 1 + 0.12 * e, sy: 1 - 0.3 * e, back: 14 * e, dur: 1.05 };
  if (style === 'flicker') return { ...base, alpha: fade * (Math.sin(p * 60) > -0.2 ? 1 : 0.2), sx: 1 - 0.2 * e, sy: 1 - 0.2 * e };
  if (style === 'dissolve') return { ...base, sx: 1 + 0.9 * e, sy: 1 - 0.8 * e, back: 0, alpha: 1 - e };
  return { ...base, dy: -54 * e, sx: 1 - 0.25 * e, sy: 1 - 0.25 * e, back: 0 }; // rise (medic)
}

// Victory hop for the winning side.
export function cheerPose(t, seed = 0, style = 'hop') {
  if (style === 'spin') { const h = Math.min(1, t * 2); return { dy: -12 * Math.abs(Math.sin(t * 6)), sx: 1 + 0.1 * h, sy: 1 + 0.1 * h, rot: (t * 9) % (Math.PI * 2) }; }
  if (style === 'flex') { const k = Math.max(0, Math.sin(Math.min(t, 1.2) * Math.PI * 1.7)); return { dy: -6 * k, sx: 1 + 0.45 * k, sy: 1 + 0.45 * k, rot: 0 }; }
  const h = Math.abs(Math.sin((t * 7) + seed));
  return { dy: -18 * h, sx: 1 + 0.14 * h, sy: 1 + 0.14 * h, rot: Math.sin(t * 14 + seed) * 0.22 };
}
