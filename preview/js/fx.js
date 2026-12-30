// Effects budget and quality tiers. Pure data + small helpers (unit tested).
//
// Priority 1: combat feedback (hits, damage). Never culled.
// Priority 2: Supers, KOs, major attacks. Trimmed only on Low.
// Priority 3: ambience and decoration. Trimmed first, and dropped when the screen is busy.
// Layers: anything that blooms (fire, smoke, rings) draws on the GROUND, under the
// fighters, so an explosion can never hide a combatant.

export const FX = {
  sparks: { priority: 1, max: 60, life: 260, alpha: 0.9, blend: 'ADD', depth: 4500 },
  chips:  { priority: 1, max: 24, life: 340, alpha: 1, blend: 'NORMAL', depth: 4300 },
  fire:   { priority: 2, max: 48, life: 360, alpha: 0.7, blend: 'ADD', depth: -1 },
  smoke:  { priority: 3, max: 40, life: 600, alpha: 0.32, blend: 'NORMAL', depth: -1.5 },
  leaves: { priority: 3, max: 24, life: 500, alpha: 1, blend: 'NORMAL', depth: 3100 },
};

export const TIERS = {
  //        canvas pixel ratio cap, particle share, additive overlays, ambient animation, extra flourishes
  low:    { dprMax: 1,   particles: 0.35, bloom: false, ambient: false, flourish: false },
  medium: { dprMax: 1.5, particles: 0.7,  bloom: true,  ambient: false, flourish: true },
  high:   { dprMax: 2,   particles: 1,    bloom: true,  ambient: true,  flourish: true },
};
export const TIER_ORDER = ['low', 'medium', 'high'];

// First guess from what the browser tells us; the frame-rate governor corrects it.
export function autoTier(nav = {}) {
  const mem = nav.deviceMemory, cores = nav.hardwareConcurrency;
  if ((mem != null && mem <= 2) || (cores != null && cores <= 2)) return 'low';
  if ((mem != null && mem <= 4) || (cores != null && cores <= 4)) return 'medium';
  return 'high';
}
export const resolveTier = (setting, nav) => (TIERS[setting] ? setting : autoTier(nav));

// How many particles to really emit. `alive` is what is already on screen across all emitters.
export function burstCount(kind, n, tier, alive = 0) {
  const spec = FX[kind], q = TIERS[tier] || TIERS.high;
  if (!spec) return 0;
  if (spec.priority === 1) return Math.max(1, Math.round(n * Math.max(0.6, q.particles)));
  if (spec.priority === 3 && alive > 60 * q.particles) return 0; // busy screen: skip decoration
  return Math.round(n * q.particles * (alive > 90 ? 0.5 : 1));
}

// Watches real frame times in "auto" quality and asks to step down once it is
// clearly struggling. It only ever steps down, so it cannot oscillate.
export class FpsGovernor {
  constructor({ floor = 44, window = 4, grace = 3 } = {}) { this.floor = floor; this.window = window; this.grace = grace; this.reset(); }
  reset() { this.t = 0; this.n = 0; this.warm = this.grace; }
  sample(dtMs) {
    const dt = dtMs / 1000;
    if (!(dt > 0) || dt > 0.5) return false; // tab switches and breakpoints are not frame drops
    if (this.warm > 0) { this.warm -= dt; return false; }
    this.t += dt; this.n++;
    if (this.t < this.window) return false;
    const fps = this.n / this.t;
    this.t = 0; this.n = 0;
    return fps < this.floor;
  }
}
export const stepDown = (tier) => TIER_ORDER[Math.max(0, TIER_ORDER.indexOf(tier) - 1)];
