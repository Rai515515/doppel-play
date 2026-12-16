// Arena identity and fighter readability art, drawn once into canvas textures.
// Everything on a floor is FLAT (no drop shadows, no bright edges) so decoration
// can never be mistaken for a wall, a trap or a fighter.
import { ARENA } from './data.js';
import { ARENA_DATA } from './arenas.js';

export const THEMES = Object.fromEntries(Object.entries(ARENA_DATA).map(([id, a]) => [id, a.theme]));
export const themeFor = (id) => THEMES[id] || THEMES.classic;
export const MARGIN = 150; // decorated apron outside the walls

const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const css = (n) => '#' + n.toString(16).padStart(6, '0');

export function ensureFloor(scene, id, scale = 1) {
  const key = `floor_${id}_${scale}`;
  if (scene.textures.exists(key)) return key;
  for (const k of scene.textures.getTextureKeys()) if (k.startsWith('floor_')) scene.textures.remove(k); // keep one arena in memory
  const W = ARENA.w + MARGIN * 2, H = ARENA.h + MARGIN * 2;
  const tex = scene.textures.createCanvas(key, Math.round(W * scale), Math.round(H * scale));
  const c = tex.getContext();
  paintFloor(c, id, scale, scene.textures.get('tile_floor').getSourceImage());
  tex.refresh();
  return key;
}

export function paintFloor(c, id, scale, tile) {
  const T = themeFor(id), W = ARENA.w, H = ARENA.h, M = MARGIN;
  c.save(); c.scale(scale, scale);
  c.fillStyle = T.outer; c.fillRect(0, 0, W + M * 2, H + M * 2);
  c.translate(M, M);
  // base plating
  if (tile) for (let y = 0; y < H; y += 128) for (let x = 0; x < W; x += 128) c.drawImage(tile, x, y, Math.min(128, W - x), Math.min(128, H - y));
  else { c.fillStyle = '#777'; c.fillRect(0, 0, W, H); }
  c.globalCompositeOperation = 'multiply'; c.fillStyle = T.floor; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  (PAINT[id] || PAINT.classic)(c, T, W, H);
  // soft vignette so the middle of the fight is the brightest part
  const v = c.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, H * 0.68);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.42)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  // border
  c.lineWidth = 22; c.strokeStyle = '#10132a'; c.strokeRect(-11, -11, W + 22, H + 22);
  for (const [w, a] of [[10, 0.14], [3, 0.9]]) { c.lineWidth = w; c.strokeStyle = rgba(T.accent, a); c.strokeRect(-2, -2, W + 4, H + 4); }
  apron(c, id, T, W, H);
  c.restore();
}

const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const ring = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); };
function chevron(c, x, y, dir, s) { c.beginPath(); c.moveTo(x - s, y + s * 0.6 * dir); c.lineTo(x, y - s * 0.4 * dir); c.lineTo(x + s, y + s * 0.6 * dir); c.stroke(); }

const PAINT = {
  // Neon Yard: a futuristic training court
  classic(c, T, W, H) {
    c.lineWidth = 3; c.strokeStyle = rgba(T.accent, 0.16);
    for (const x of [W * 0.2, W * 0.8]) line(c, x, 40, x, H - 40);
    c.setLineDash([26, 22]); line(c, W / 2, 40, W / 2, H - 40); c.setLineDash([]);
    c.lineWidth = 5; c.strokeStyle = rgba(T.accent2, 0.3); line(c, 0, H / 2, W, H / 2);
    for (const r of [120, 190]) { c.strokeStyle = rgba(T.accent2, r === 120 ? 0.34 : 0.14); ring(c, W / 2, H / 2, r); }
    c.lineWidth = 8; c.strokeStyle = rgba(T.accent, 0.2);
    for (let i = 0; i < 3; i++) { chevron(c, W / 2, H - 330 - i * 44, 1, 46); c.strokeStyle = rgba(T.accent2, 0.2); chevron(c, W / 2, 330 + i * 44, -1, 46); c.strokeStyle = rgba(T.accent, 0.2); }
  },
  // Foundry: riveted steel plates, hazard stripes, molten vents
  foundry(c, T, W, H) {
    for (let y = 0; y < H; y += 140) for (let x = 0; x < W; x += 150) {
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.34)'; c.strokeRect(x + 2, y + 2, 146, 136);
      c.lineWidth = 2; c.strokeStyle = 'rgba(255,220,190,0.07)'; line(c, x + 6, y + 6, x + 144, y + 6);
      c.fillStyle = 'rgba(255,215,180,0.16)';
      for (const [dx, dy] of [[14, 14], [136, 14], [14, 126], [136, 126]]) { c.beginPath(); c.arc(x + dx, y + dy, 4, 0, Math.PI * 2); c.fill(); }
    }
    for (const y of [H / 2 - 190, H / 2 + 168]) stripes(c, W / 2 - 200, y, 400, 22, rgba(T.accent2, 0.3));
    for (const [x, y] of [[70, H / 2], [W - 70, H / 2], [W / 2, 90], [W / 2, H - 90]]) {
      const g = c.createRadialGradient(x, y, 4, x, y, 90); g.addColorStop(0, rgba(T.accent, 0.3)); g.addColorStop(1, rgba(T.accent, 0));
      c.fillStyle = g; c.fillRect(x - 90, y - 90, 180, 180);
      c.fillStyle = rgba('#000000', 0.55); for (let i = -2; i <= 2; i++) c.fillRect(x - 34, y + i * 13 - 3, 68, 6);
    }
    c.lineWidth = 10; c.strokeStyle = rgba(T.accent, 0.22); ring(c, W / 2, H / 2, 130);
  },
  // Crossroads: two paved roads meeting at a plaza, pointing to the core
  crossroads(c, T, W, H) {
    c.fillStyle = 'rgba(190,170,255,0.13)';
    c.fillRect(W / 2 - 105, 0, 210, H); c.fillRect(0, H / 2 - 105, W, 210);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3;
    for (let y = 0; y < H; y += 70) line(c, W / 2 - 105, y, W / 2 + 105, y);
    for (let x = 0; x < W; x += 70) line(c, x, H / 2 - 105, x, H / 2 + 105);
    c.strokeStyle = rgba(T.accent, 0.3); c.lineWidth = 4;
    for (const s of [-105, 105]) { line(c, W / 2 + s, 0, W / 2 + s, H); line(c, 0, H / 2 + s, W, H / 2 + s); }
    c.beginPath(); c.arc(W / 2, H / 2, 200, 0, Math.PI * 2); c.fillStyle = 'rgba(20,12,46,0.45)'; c.fill();
    for (const [r, a] of [[200, 0.36], [160, 0.16]]) { c.strokeStyle = rgba(T.accent, a); ring(c, W / 2, H / 2, r); }
    c.lineWidth = 9; c.strokeStyle = rgba(T.accent2, 0.26);
    for (let i = 0; i < 2; i++) { chevron(c, W / 2, H / 2 + 290 + i * 46, 1, 40); chevron(c, W / 2, H / 2 - 290 - i * 46, -1, 40); }
    for (const [x, y] of [[150, 190], [W - 150, 190], [150, H - 190], [W - 150, H - 190]]) { c.lineWidth = 4; c.strokeStyle = rgba(T.accent2, 0.2); c.strokeRect(x - 45, y - 45, 90, 90); line(c, x - 45, y - 45, x + 45, y + 45); line(c, x + 45, y - 45, x - 45, y + 45); }
  },
  // Frost Relay: drifted snow, ice sheets, antenna dishes
  frost(c, T, W, H) {
    const r = rng(7);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(214,244,255,${0.03 + r() * 0.07})`; c.beginPath(); c.ellipse(r() * W, r() * H, 20 + r() * 90, 8 + r() * 30, r() * 3, 0, Math.PI * 2); c.fill(); }
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 46; i++) { let x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += r() * 60 - 30; y += r() * 60 - 30; c.lineTo(x, y); } c.stroke(); }
    c.lineWidth = 6; c.strokeStyle = rgba(T.accent, 0.2); for (const rr of [90, 170, 250]) ring(c, W / 2, H / 2, rr);
    for (let a = 0; a < 6; a++) line(c, W / 2, H / 2, W / 2 + Math.cos(a * 1.047) * 250, H / 2 + Math.sin(a * 1.047) * 250);
  },
  // Reactor Core: concentric conduits around a live core
  reactor(c, T, W, H) {
    for (let rr = 420; rr > 90; rr -= 82) { c.lineWidth = 16; c.strokeStyle = 'rgba(0,0,0,0.28)'; ring(c, W / 2, H / 2, rr); c.lineWidth = 3; c.strokeStyle = rgba(T.accent, 0.22); ring(c, W / 2, H / 2, rr); }
    const g = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 150); g.addColorStop(0, rgba(T.accent2, 0.55)); g.addColorStop(1, rgba(T.accent, 0));
    c.fillStyle = g; c.beginPath(); c.arc(W / 2, H / 2, 150, 0, Math.PI * 2); c.fill();
    c.lineWidth = 8; c.strokeStyle = rgba(T.accent2, 0.25);
    for (let a = 0; a < 8; a++) line(c, W / 2 + Math.cos(a * 0.785) * 110, H / 2 + Math.sin(a * 0.785) * 110, W / 2 + Math.cos(a * 0.785) * 640, H / 2 + Math.sin(a * 0.785) * 640);
    for (const y of [70, H - 92]) stripes(c, 60, y, W - 120, 20, rgba(T.accent2, 0.22));
  },
  // Overgrowth: moss, roots and broken server slabs
  jungle(c, T, W, H) {
    const r = rng(11);
    for (let i = 0; i < 34; i++) { c.fillStyle = 'rgba(8,24,14,0.3)'; c.fillRect(r() * W, r() * H, 60 + r() * 60, 40 + r() * 40); }
    c.strokeStyle = 'rgba(20,60,34,0.75)';
    for (let i = 0; i < 26; i++) { let x = r() < 0.5 ? 0 : W, y = r() * H; c.lineWidth = 9 + r() * 8; c.beginPath(); c.moveTo(x, y); const dir = x ? -1 : 1; for (let k = 0; k < 3; k++) { x += dir * (50 + r() * 80); y += r() * 120 - 60; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 260; i++) { c.fillStyle = rgba(i % 3 ? T.accent : T.accent2, 0.08 + r() * 0.12); c.beginPath(); c.ellipse(r() * W, r() * H, 3 + r() * 8, 2 + r() * 4, r() * 3, 0, Math.PI * 2); c.fill(); }
    c.lineWidth = 7; c.strokeStyle = rgba(T.accent, 0.2); ring(c, W / 2, H / 2, 150);
  },
  // Night Docks: planks, painted lanes, wet reflections
  docks(c, T, W, H) {
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 3;
    for (let x = 0; x < W; x += 46) line(c, x, 0, x, H);
    const r = rng(5);
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, g = c.createRadialGradient(x, y, 2, x, y, 40 + r() * 50); g.addColorStop(0, rgba(i % 2 ? T.accent : T.accent2, 0.12)); g.addColorStop(1, rgba(T.accent, 0)); c.fillStyle = g; c.fillRect(x - 90, y - 90, 180, 180); }
    for (const x of [W * 0.25, W * 0.75]) stripes(c, x - 14, 60, 28, H - 120, rgba(T.accent, 0.16));
    c.lineWidth = 6; c.strokeStyle = rgba(T.accent, 0.34); c.setLineDash([40, 30]); line(c, W / 2, 0, W / 2, H); line(c, 0, H / 2, W, H / 2); c.setLineDash([]);
  },
  // Champion Citadel: a marble ring with a laurel
  citadel(c, T, W, H) {
    for (let y = 0; y < H; y += 100) for (let x = 0; x < W; x += 100) if ((x + y) % 200 === 0) { c.fillStyle = 'rgba(255,240,190,0.055)'; c.fillRect(x, y, 100, 100); }
    c.beginPath(); c.arc(W / 2, H / 2, 260, 0, Math.PI * 2); c.fillStyle = 'rgba(40,28,4,0.45)'; c.fill();
    for (const [rr, w, a] of [[260, 9, 0.5], [225, 3, 0.35], [110, 6, 0.45]]) { c.lineWidth = w; c.strokeStyle = rgba(T.accent, a); ring(c, W / 2, H / 2, rr); }
    c.fillStyle = rgba(T.accent, 0.28);
    for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; c.save(); c.translate(W / 2 + Math.cos(a) * 185, H / 2 + Math.sin(a) * 185); c.rotate(a + 2); c.beginPath(); c.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.lineWidth = 8; c.strokeStyle = rgba(T.accent2, 0.24); chevron(c, W / 2, H / 2 + s * (340 + i * 46), s, 46); }
  },
};
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function stripes(c, x, y, w, h, col) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = col;
  for (let i = -h; i < w; i += 36) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); c.lineTo(x + i + h + 18, y); c.lineTo(x + i + 18, y + h); c.fill(); }
  c.restore();
}
// Scenery outside the arena: pipes, light strips, crates. Purely decorative.
function apron(c, id, T, W, H) {
  for (let y = 20; y < H; y += 120) for (const x of [-MARGIN + 36, W + 56]) {
    if (id === 'foundry' || id === 'reactor') { c.fillStyle = '#241612'; c.fillRect(x, y, 56, 104); c.fillStyle = rgba(T.accent, 0.3); c.fillRect(x + 8, y + 46, 40, 8); }
    else if (id === 'frost') { c.fillStyle = 'rgba(214,244,255,0.22)'; c.beginPath(); c.moveTo(x, y + 90); c.lineTo(x + 28, y + 8); c.lineTo(x + 56, y + 90); c.fill(); }
    else if (id === 'jungle') { c.fillStyle = rgba(T.accent, 0.2); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + 10 + (i % 3) * 18, y + 20 + i * 14, 22, 9, i, 0, Math.PI * 2); c.fill(); } }
    else if (id === 'docks') { c.fillStyle = y % 240 < 120 ? '#1d3350' : '#3a2a1c'; c.fillRect(x - 6, y, 68, 108); c.fillStyle = rgba(T.accent, 0.35); c.fillRect(x, y + 10, 56, 4); }
    else if (id === 'citadel') { c.fillStyle = '#2a200a'; c.fillRect(x + 12, y, 32, 104); c.fillStyle = rgba(T.accent, 0.45); c.fillRect(x + 8, y, 40, 10); ring(c, x + 28, y + 40, 8); }
    else if (id === 'crossroads') { c.strokeStyle = rgba(T.accent, 0.26); c.lineWidth = 3; c.strokeRect(x + 6, y + 30, 44, 44); ring(c, x + 28, y + 52, 9); }
    else { c.fillStyle = '#121735'; c.fillRect(x + 14, y, 28, 100); c.fillStyle = rgba(T.accent, 0.34); c.fillRect(x + 25, y + 14, 6, 72); }
  }
}

// ---------- fighter outlines ----------
export const OUTLINE_PAD = 12;
export const TEAM = {
  me:    { col: 0x9ffcff, px: 5 },
  ally:  { col: 0x2f9bff, px: 4 },
  foe:   { col: 0xff2f55, px: 5 },
  foeHC: { col: 0xffc400, px: 6 }, // high-contrast / colour-blind setting
};
// A crisp team-coloured rim with a dark keyline around it, built from the sprite's alpha.
export function ensureOutline(scene, brawler, team) {
  const key = `ol_${brawler}_${team}`;
  if (scene.textures.exists(key)) return key;
  const img = scene.textures.get('br_' + brawler).getSourceImage();
  const P = OUTLINE_PAD, w = img.width + P * 2, h = img.height + P * 2;
  const { col, px } = TEAM[team];
  const sil = (color) => {
    const s = document.createElement('canvas'); s.width = img.width; s.height = img.height;
    const x = s.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, s.width, s.height);
    return s;
  };
  const tex = scene.textures.createCanvas(key, w, h), c = tex.getContext();
  for (const [shape, r] of [[sil('#02030a'), px + 4], [sil(css(col)), px]]) {
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; c.drawImage(shape, P + Math.cos(a) * r, P + Math.sin(a) * r); }
  }
  tex.refresh();
  return key;
}
