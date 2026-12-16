// Cut-out animation. Each fighter is one painted (or rendered) top-down sprite facing right, so
// the walk, strike, guard and flinch frames are built by moving its parts: the rear of the
// sprite is the legs (left and right halves step in turn), the front is arms and weapon.
const LEGS = 0.46, HANDS = 0.56; // slice edges as a share of the width

export const FRAMES = ['walk0', 'walk1', 'walk2', 'walk3', 'atk0', 'atk1', 'guard', 'hit'];

function paint(c, img, frame, melee) {
  const w = img.width, h = img.height, hh = h / 2;
  const slice = (sx, sy, sw, sh, dx = 0, dy = 0) => c.drawImage(img, sx, sy, sw, sh, sx + dx, sy + dy, sw, sh);
  if (frame.startsWith('walk')) {
    const step = [1, 0, -1, 0][+frame[4]] * w * 0.055;
    const lw = w * LEGS;
    if (!step) { c.save(); c.translate(w / 2, h / 2); c.scale(0.98, 1.035); c.drawImage(img, -w / 2, -h / 2); c.restore(); return; }
    slice(0, 0, lw, hh, step, 0); slice(0, hh, lw, hh, -step, 0);      // legs, underneath
    slice(w * 0.34, 0, w * 0.66, h, 0, 0);                              // body and arms on top
    return;
  }
  if (frame === 'atk0' || frame === 'atk1' || frame === 'guard') {
    const hx = w * HANDS;
    slice(0, 0, hx + w * 0.08, h);
    c.save(); c.translate(hx, hh);
    if (frame === 'guard') { c.translate(-w * 0.05, 0); c.scale(0.95, 0.82); }
    else if (melee) c.rotate(frame === 'atk0' ? -0.75 : 0.7);
    else c.translate(frame === 'atk0' ? w * 0.07 : -w * 0.065, 0);
    c.drawImage(img, hx, 0, w - hx, h, 0, -hh, w - hx, h);
    c.restore(); return;
  }
  c.save(); c.translate(w / 2, h / 2); c.rotate(0.1); c.scale(0.9, 1.06); c.drawImage(img, -w / 2, -h / 2); c.restore(); // hit
}

// Make br_<id>_<frame> textures for one fighter (once).
export function ensureFrames(scene, id, melee) {
  const base = 'br_' + id;
  if (!scene.textures.exists(base) || scene.textures.exists(base + '_walk0')) return;
  const img = scene.textures.get(base).getSourceImage();
  for (const f of FRAMES) {
    const tex = scene.textures.createCanvas(`${base}_${f}`, img.width, img.height);
    paint(tex.getContext(), img, f, melee);
    tex.refresh();
  }
}
