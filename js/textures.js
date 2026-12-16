// All sprites are drawn in code (Kenney's site blocks automated downloads).
// Drawn at 2x and displayed at 0.5 scale so they stay sharp on phones.

export const TEX_SCALE = 0.5;
const S = 2;
const OUT = 0x14142a;

export function makeTextures(scene) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const gen = (key, w, h, draw) => { g.clear(); draw(g); g.generateTexture(key, w * S, h * S); };

  // soft shadow
  gen('shadow', 64, 32, (g) => {
    for (let i = 6; i >= 1; i--) { g.fillStyle(0x000000, 0.06); g.fillEllipse(32 * S, 16 * S, (20 + i * 4) * S, (8 + i * 2) * S); }
  });
  // ground markers under each fighter. Team is told apart by SHAPE as well as colour:
  // mine = solid double ring, ally = thin ring, enemy = notched diamond.
  const disc = (g, col, a) => { g.fillStyle(0x02030a, 0.55); g.fillCircle(36 * S, 36 * S, 33 * S); g.fillStyle(col, a); g.fillCircle(36 * S, 36 * S, 30 * S); };
  gen('mk_me', 72, 72, (g) => {
    disc(g, 0x29e3ff, 0.34);
    g.lineStyle(5 * S, 0x29e3ff, 1); g.strokeCircle(36 * S, 36 * S, 31 * S);
    g.lineStyle(2 * S, 0xffffff, 1); g.strokeCircle(36 * S, 36 * S, 26.5 * S);
  });
  gen('mk_ally', 72, 72, (g) => { disc(g, 0x2f9bff, 0.2); g.lineStyle(3 * S, 0x2f9bff, 0.95); g.strokeCircle(36 * S, 36 * S, 30 * S); });
  for (const [key, col] of [['mk_foe', 0xff2f55], ['mk_foeHC', 0xffc400]]) {
    gen(key, 80, 80, (g) => {
      const c = 40 * S, R = 39 * S;
      const pts = [{ x: c, y: c - R }, { x: c + R, y: c }, { x: c, y: c + R }, { x: c - R, y: c }];
      g.fillStyle(0x02030a, 0.5); g.fillPoints(pts, true);
      g.fillStyle(col, 0.3); g.fillPoints(pts, true);
      g.lineStyle(4 * S, col, 1); g.strokePoints(pts, true, true);
    });
  }
  gen('mk_ready', 88, 88, (g) => { // "their Super is charged"
    g.lineStyle(4 * S, 0xffd23f, 1);
    for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(44 * S, 44 * S, 40 * S, k * Math.PI / 4, k * Math.PI / 4 + 0.45); g.strokePath(); }
  });
  // bullets
  for (const [key, col, len] of [['bul_blue', 0x29e3ff, 22], ['bul_red', 0xff3d8b, 22], ['bul_blue_long', 0x7dff5a, 40], ['bul_red_long', 0xff7a3d, 40]]) {
    gen(key, len + 16, 24, (g) => {
      g.fillStyle(col, 0.12); g.fillRoundedRect(0, 0, (len + 16) * S, 24 * S, 12 * S);
      g.fillStyle(col, 0.3); g.fillRoundedRect(3 * S, 5 * S, (len + 10) * S, 14 * S, 7 * S);
      g.fillStyle(col, 0.9); g.fillRoundedRect(6 * S, 8 * S, (len + 4) * S, 8 * S, 4 * S);
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(9 * S, 10 * S, (len - 2) * S, 4 * S, 2 * S);
    });
  }
  for (const [key, col] of [['bul_blue_orb', 0x29e3ff], ['bul_red_orb', 0xff5a1a]]) {
    gen(key, 44, 44, (g) => {
      for (const [r, a] of [[21, 0.14], [16, 0.3], [11, 0.85]]) { g.fillStyle(col, a); g.fillCircle(22 * S, 22 * S, r * S); }
      g.fillStyle(0xffd23f, 0.95); g.fillCircle(24 * S, 21 * S, 7 * S); g.fillStyle(0xffffff, 1); g.fillCircle(25 * S, 20 * S, 3.5 * S);
    });
  }
  // the Engineer's sentry, facing right like every fighter sprite (128 px, not scaled by TEX_SCALE)
  g.clear();
  g.fillStyle(0x02030a, 1); g.fillCircle(64, 64, 42);
  g.fillStyle(0x3a3560, 1); g.fillCircle(64, 64, 37);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.6; g.fillStyle(0x02030a, 1); g.fillCircle(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40, 13); g.fillStyle(0xffa726, 1); g.fillCircle(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40, 8); }
  g.fillStyle(0x02030a, 1); g.fillRect(58, 50, 66, 28);
  g.fillStyle(0x9aa3d6, 1); g.fillRect(62, 54, 58, 8); g.fillRect(62, 66, 58, 8);
  g.fillStyle(0x02030a, 1); g.fillCircle(60, 64, 24); g.fillStyle(0xffa726, 1); g.fillCircle(60, 64, 19); g.fillStyle(0x29e3ff, 1); g.fillCircle(66, 64, 9); g.fillStyle(0xffffff, 1); g.fillCircle(68, 61, 3);
  g.generateTexture('br_turret', 128, 128);
  gen('grenade', 36, 36, (g) => {
    g.fillStyle(OUT, 1); g.fillCircle(18 * S, 19 * S, 13 * S);
    g.fillStyle(0x4d6b2e, 1); g.fillCircle(18 * S, 19 * S, 10.5 * S);
    g.fillStyle(0x7fa84a, 1); g.fillCircle(15 * S, 16 * S, 5 * S);
    g.fillStyle(0xcccccc, 1); g.fillRect(15 * S, 3 * S, 6 * S, 6 * S);
    g.fillStyle(0xffd23f, 1); g.fillCircle(24 * S, 4 * S, 3 * S);
  });
  gen('spark', 16, 16, (g) => { g.fillStyle(0xffffff, 0.35); g.fillCircle(8 * S, 8 * S, 8 * S); g.fillStyle(0xffffff, 1); g.fillCircle(8 * S, 8 * S, 4 * S); });
  gen('smoke', 32, 32, (g) => { for (let i = 5; i >= 1; i--) { g.fillStyle(0xffffff, 0.12); g.fillCircle(16 * S, 16 * S, i * 3 * S); } });
  gen('leaf', 12, 8, (g) => { g.fillStyle(0x7dff5a, 1); g.fillEllipse(6 * S, 4 * S, 12 * S, 7 * S); g.fillStyle(0xd4ffb0, 1); g.fillEllipse(5 * S, 3.5 * S, 7 * S, 3 * S); });
  gen('chip', 10, 10, (g) => { g.fillStyle(0x29e3ff, 1); g.fillRect(0, 0, 10 * S, 10 * S); g.fillStyle(0xffffff, 1); g.fillRect(S, S, 5 * S, 5 * S); });

  // soft radial glow (for neon lights)
  gen('glow', 64, 64, (g) => { for (let i = 16; i >= 1; i--) { g.fillStyle(0xffffff, 0.035 + (16 - i) * 0.004); g.fillCircle(32 * S, 32 * S, i * 2 * S); } });
  // faint grid lines + a moving scan band for the arena floor
  g.clear(); g.lineStyle(2, 0x29e3ff, 0.55); g.strokeRect(0, 0, 100, 100); g.generateTexture('grid', 100, 100);
  g.clear(); for (let i = 0; i < 32; i++) { g.fillStyle(0x29e3ff, 0.05 * Math.sin(Math.PI * i / 31)); g.fillRect(0, i * 4, 8, 4); } g.generateTexture('scan', 8, 128);
  g.destroy();
}
