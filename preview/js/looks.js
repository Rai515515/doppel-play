// Arena identity and fighter readability art, drawn once into canvas textures.
// Everything on a floor is FLAT (no drop shadows, no bright edges) so decoration
// can never be mistaken for a wall, a trap or a fighter.
import { ARENA, ARENAS } from './data.js';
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
  surroundMargin(c, id, W, H);
  // base plating: a mid-value deck per arena, so dark-rimmed fighters and light walls both stand out
  const D = DECK[id] || DECK.classic;
  c.fillStyle = D.base; c.fillRect(0, 0, W, H);
  panels(c, W, H, D);
  if (tile) { // the painted plate art stays as faint surface grain
    c.save(); c.globalAlpha = D.grain; c.globalCompositeOperation = 'overlay';
    for (let y = 0; y < H; y += 128) for (let x = 0; x < W; x += 128) c.drawImage(tile, x, y, Math.min(128, W - x), Math.min(128, H - y));
    c.restore();
  }
  (PAINT[id] || PAINT.classic)(c, T, W, H);
  // soft vignette so the middle of the fight is the brightest part
  const v = c.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, H * 0.68);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  contactShade(c, ARENAS[id] || ARENAS.classic);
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
  for (let y = 20; y < H; y += 120) for (const x of [-MARGIN + 36, W + 56]) prop(c, id, T, x, y);
  // the same pieces turned on their side along the top and bottom edges
  for (const oy of [-48, H + 104]) for (let x = 20; x < W - 60; x += 120) { c.save(); c.translate(x, oy); c.rotate(-Math.PI / 2); prop(c, id, T, 0, 0); c.restore(); }
}
function prop(c, id, T, x, y) {
    if (id === 'foundry' || id === 'reactor') { c.fillStyle = '#241612'; c.fillRect(x, y, 56, 104); c.fillStyle = rgba(T.accent, 0.3); c.fillRect(x + 8, y + 46, 40, 8); }
    else if (id === 'frost') { c.fillStyle = 'rgba(214,244,255,0.22)'; c.beginPath(); c.moveTo(x, y + 90); c.lineTo(x + 28, y + 8); c.lineTo(x + 56, y + 90); c.fill(); }
    else if (id === 'jungle') { c.fillStyle = rgba(T.accent, 0.2); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + 10 + (i % 3) * 18, y + 20 + i * 14, 22, 9, i, 0, Math.PI * 2); c.fill(); } }
    else if (id === 'docks') { c.fillStyle = y % 240 < 120 ? '#1d3350' : '#3a2a1c'; c.fillRect(x - 6, y, 68, 108); c.fillStyle = rgba(T.accent, 0.35); c.fillRect(x, y + 10, 56, 4); }
    else if (id === 'citadel') { c.fillStyle = '#2a200a'; c.fillRect(x + 12, y, 32, 104); c.fillStyle = rgba(T.accent, 0.45); c.fillRect(x + 8, y, 40, 10); ring(c, x + 28, y + 40, 8); }
    else if (id === 'crossroads') { c.strokeStyle = rgba(T.accent, 0.26); c.lineWidth = 3; c.strokeRect(x + 6, y + 30, 44, 44); ring(c, x + 28, y + 52, 9); }
    else { c.fillStyle = '#1b2350'; c.fillRect(x + 14, y, 28, 100); c.fillStyle = rgba(T.accent, 0.5); c.fillRect(x + 25, y + 14, 6, 72); }
}

// ---------- floor materials ----------
// base colour, slab size, seam and tone strength, plate-art grain
const DECK = {
  classic:    { base: '#2c3866', w: 100, h: 100, seam: 0.30, tone: 0.05, grain: 0.13, stagger: 0 },
  foundry:    { base: '#4b3a37', w: 150, h: 140, seam: 0.34, tone: 0.06, grain: 0.14, stagger: 0 },
  crossroads: { base: '#373064', w: 90,  h: 90,  seam: 0.30, tone: 0.06, grain: 0.14, stagger: 45 },
  frost:      { base: '#426d8a', w: 180, h: 150, seam: 0.14, tone: 0.05, grain: 0.08, stagger: 90 },
  reactor:    { base: '#452b4e', w: 120, h: 120, seam: 0.34, tone: 0.05, grain: 0.14, stagger: 60 },
  jungle:     { base: '#2f523f', w: 110, h: 80,  seam: 0.26, tone: 0.09, grain: 0.08, stagger: 55 },
  docks:      { base: '#33475f', w: 46,  h: 230, seam: 0.36, tone: 0.09, grain: 0.06, stagger: 90 },
  citadel:    { base: '#5d5138', w: 100, h: 100, seam: 0.26, tone: 0.05, grain: 0.08, stagger: 0 },
};
// slabs with a lit top-left edge and a dark seam, each a slightly different tone
function panels(c, W, H, D) {
  const r = rng(29), column = D.h > D.w * 2;
  const cols = Math.ceil(W / D.w), rows = Math.ceil(H / D.h) + 1;
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  for (let j = -1; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * D.w + (column ? 0 : (j & 1) * D.stagger), y = j * D.h + (column ? (i & 1) * D.stagger : 0), k = (r() - 0.5) * 2 * D.tone;
    c.fillStyle = k > 0 ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${-k * 1.6})`; c.fillRect(x, y, D.w, D.h);
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x + 2, y + 2, D.w - 4, 2); c.fillRect(x + 2, y + 2, 2, D.h - 4);
    c.fillStyle = `rgba(0,0,0,${D.seam})`; c.fillRect(x, y + D.h - 2, D.w, 3); c.fillRect(x + D.w - 2, y, 3, D.h);
  }
  // fine speckle so large areas never read as a flat fill
  for (let i = 0; i < 2600; i++) { const s = 1 + r() * 2.5; c.fillStyle = i & 1 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)'; c.fillRect(r() * W, r() * H, s, s); }
  c.restore();
}

function rrect(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
// Some layouts build one long wall from two overlapping rectangles. Draw those as one block.
export function mergeWalls(walls) {
  const out = walls.map((w) => ({ ...w }));
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) {
      const a = out[i], b = out[j];
      const col = a.x === b.x && a.w === b.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
      const row = a.y === b.y && a.h === b.h && a.x <= b.x + b.w && b.x <= a.x + a.w;
      if (!col && !row) continue;
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
      out.splice(j, 1); changed = true;
    }
  }
  return out;
}
// soft shadow baked under walls and bushes (light from the top left); static, so it costs nothing per frame
function contactShade(c, a) {
  c.fillStyle = 'rgba(0,0,0,0.085)';
  for (const w of mergeWalls(a.walls)) for (let i = 6; i >= 1; i--) { rrect(c, w.x + 9 - i * 3, w.y + 10 - i * 3, w.w + i * 6, w.h + i * 6, 6 + i * 3); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,0.06)';
  for (const b of a.bushes) for (let i = 4; i >= 1; i--) { rrect(c, b.x + 5 - i * 4, b.y + 8 - i * 4, b.w + i * 8, b.h + i * 8, 18 + i * 4); c.fill(); }
}

// ---------- walls ----------
export const WALL_LIFT = 14, WALL_PAD = 6;
const FRONT = 20; // height of the front face
const WALL_STYLE = {
  classic:    { top: ['#a9b6ee', '#6c79bd'], side: ['#39427c', '#1d2250'], light: '#3ff0ff', kind: 'tech' },
  foundry:    { top: ['#c49a80', '#875f4c'], side: ['#5a3a2c', '#2e1b14'], light: '#ff9a3d', kind: 'steel' },
  crossroads: { top: ['#bda6ea', '#7c63bb'], side: ['#473381', '#241853'], light: '#57ffd0', kind: 'tech' },
  frost:      { top: ['#ecfbff', '#93cbe4'], side: ['#5c9cba', '#2d5c7c'], light: '#ffffff', kind: 'ice' },
  reactor:    { top: ['#d59ab8', '#8d4f74'], side: ['#5c2749', '#2e1026'], light: '#ffd23f', kind: 'tech' },
  jungle:     { top: ['#a9c4a0', '#667f64'], side: ['#3b5540', '#1c2d20'], light: '#8dff9a', kind: 'stone' },
  docks:      { top: ['#d79a48', '#96601f'], side: ['#6a4218', '#38220c'], light: '#ffe08a', kind: 'container', alt: [
    { top: ['#5a9fc4', '#2f6688'], side: ['#22485f', '#112635'] }, { top: ['#c76a5f', '#8c3a34'], side: ['#5e241f', '#31100e'] }] },
  citadel:    { top: ['#f4eac4', '#bfa96e'], side: ['#8a7240', '#4d3d1c'], light: '#ffd23f', kind: 'marble' },
};
const lg = (c, x1, y1, x2, y2, a, b) => { const g = c.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, a); g.addColorStop(1, b); return g; };

// One solid block. The picture covers exactly x..x+w, y-LIFT..y+h, the same footprint as before.
export function paintWall(c, id, w, h, variant = 0) {
  let S = WALL_STYLE[id] || WALL_STYLE.classic;
  if (S.alt && variant % 3) S = { ...S, ...S.alt[variant % 3 - 1] };
  const P = WALL_PAD, H = h + WALL_LIFT, topH = H - FRONT, r = rng(w * 13 + h + variant * 97 + 1);
  c.save(); c.translate(P, P);
  c.fillStyle = '#080a18'; rrect(c, -3, -3, w + 6, H + 6, 9); c.fill();
  c.save(); rrect(c, 0, 0, w, H, 7); c.clip();
  c.fillStyle = lg(c, 0, topH, 0, H, S.side[0], S.side[1]); c.fillRect(0, topH, w, FRONT);
  c.fillStyle = lg(c, 0, 0, w * 0.6, topH, S.top[0], S.top[1]); c.fillRect(0, 0, w, topH);
  // whole modules along the long axis, so nothing is ever cut in half
  const wide = w >= topH, len = wide ? w : topH, n = Math.max(1, Math.round(len / 62)), m = len / n;
  for (let i = 0; i < n; i++) {
    const x = wide ? i * m : 0, y = wide ? 0 : i * m, mw = wide ? m : w, mh = wide ? topH : m;
    const ix = x + 7, iy = y + 7, iw = mw - 14, ih = mh - 14;
    if (iw < 6 || ih < 6) continue;
    if (S.kind === 'container') { // corrugated roof
      for (let k = ix; k < ix + iw - 4; k += 9) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(k, iy, 4, ih); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(k + 4, iy, 2, ih); }
    } else if (S.kind === 'stone' || S.kind === 'marble') {
      c.fillStyle = 'rgba(255,255,255,0.12)'; rrect(c, ix, iy, iw, ih, 5); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 2; rrect(c, ix, iy, iw, ih, 5); c.stroke();
      c.strokeStyle = S.kind === 'marble' ? 'rgba(120,90,30,0.35)' : 'rgba(0,0,0,0.22)'; c.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) { let px = ix + r() * iw, py = iy + 2; c.beginPath(); c.moveTo(px, py); for (let s = 0; s < 3; s++) { px += r() * 16 - 8; py += ih / 3.4; c.lineTo(px, py); } c.stroke(); }
      if (S.kind === 'stone') for (let k = 0; k < 7; k++) { c.fillStyle = k & 1 ? 'rgba(70,160,80,0.65)' : 'rgba(110,210,110,0.5)'; c.beginPath(); c.ellipse(x + r() * mw, y + r() * mh * 0.45, 4 + r() * 8, 3 + r() * 4, r() * 3, 0, Math.PI * 2); c.fill(); }
      else { c.strokeStyle = S.light; c.lineWidth = 3; c.beginPath(); c.arc(x + mw / 2, y + mh / 2, Math.min(iw, ih) * 0.2, 0, Math.PI * 2); c.stroke(); }
    } else if (S.kind === 'ice') {
      c.fillStyle = 'rgba(255,255,255,0.38)'; c.beginPath(); c.moveTo(ix, iy + ih * 0.62); c.lineTo(ix + iw * 0.62, iy); c.lineTo(ix + iw * 0.86, iy); c.lineTo(ix, iy + ih * 0.86); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(40,110,150,0.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(ix + iw, iy + r() * ih); c.lineTo(ix + iw * 0.5, iy + ih * (0.4 + r() * 0.4)); c.lineTo(ix + iw * (0.2 + r() * 0.4), iy + ih); c.stroke();
    } else { // inset metal plate with rivets
      c.fillStyle = 'rgba(0,0,0,0.20)'; rrect(c, ix, iy, iw, ih, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(ix + 3, iy + ih - 2, iw - 6, 2);
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (const [dx, dy] of [[5, 5], [iw - 5, 5], [5, ih - 5], [iw - 5, ih - 5]]) { c.beginPath(); c.arc(ix + dx, iy + dy, 1.8, 0, Math.PI * 2); c.fill(); }
      if (S.kind === 'tech') { const lw = Math.min(iw - 16, 26); if (lw > 6) { c.fillStyle = S.light; c.fillRect(x + mw / 2 - lw / 2, y + mh / 2 - 3, lw, 6); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(x + mw / 2 - lw / 2 + 2, y + mh / 2 - 1.5, lw - 4, 2); } }
    }
    if (i) { c.fillStyle = 'rgba(0,0,0,0.4)'; if (wide) c.fillRect(x - 1.5, 0, 3, H); else c.fillRect(0, y - 1.5, w, 3); }
  }
  // front face detail
  if (S.kind === 'steel') stripes(c, 0, topH + 6, w, 9, 'rgba(255,200,60,0.85)');
  else if (S.kind === 'container') { c.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 6; k < w - 4; k += 10) c.fillRect(k, topH + 3, 4, FRONT - 6); }
  else { c.globalAlpha = 0.85; c.fillStyle = S.light; for (let i = 0; i < Math.max(1, Math.round(w / 62)); i++) { const m2 = w / Math.max(1, Math.round(w / 62)); rrect(c, i * m2 + m2 * 0.22, topH + 8, m2 * 0.56, 4, 2); c.fill(); } c.globalAlpha = 1; }
  // lit top edge, hard break between top and front
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(2, 1, w - 4, 2.5); c.fillRect(1, 2, 2, topH - 4);
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, topH, w, 3);
  c.restore(); c.restore();
}
export function ensureWall(scene, id, w, variant = 0) {
  const key = `wall_${id}_${w.w}x${w.h}_${variant % 3}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w.w + WALL_PAD * 2, w.h + WALL_LIFT + WALL_PAD * 2);
  paintWall(tex.getContext(), id, w.w, w.h, variant); tex.refresh();
  return key;
}

// ---------- bushes ----------
export const BUSH_PAD = 12;
const BUSH_HUE = { foundry: '#c9963f', reactor: '#7d3f94', frost: '#6fc4e0', crossroads: '#3fbfa8' };
// The painted clump art, scattered with overlap over a leafy base that covers the whole hiding area.
export function paintBush(c, clump, id, tint, w, h, seed = 1) {
  const P = BUSH_PAD, r = rng(seed * 131 + w * 7 + h + 3), col = css(tint);
  const tinted = c.canvas.ownerDocument.createElement('canvas'); tinted.width = clump.width; tinted.height = clump.height;
  const t = tinted.getContext('2d'); t.drawImage(clump, 0, 0);
  if (BUSH_HUE[id]) { t.globalCompositeOperation = 'color'; t.fillStyle = BUSH_HUE[id]; t.fillRect(0, 0, clump.width, clump.height); // new hue, painted light and shade kept
    if (id === 'reactor') { t.globalCompositeOperation = 'multiply'; t.fillStyle = '#a58cbc'; t.fillRect(0, 0, clump.width, clump.height); } } // else it reads as grey static
  else { t.globalCompositeOperation = 'multiply'; t.fillStyle = col; t.fillRect(0, 0, clump.width, clump.height); }
  t.globalCompositeOperation = 'destination-in'; t.drawImage(clump, 0, 0);
  c.fillStyle = 'rgba(8,30,28,0.82)'; rrect(c, P - 2, P - 2, w + 4, h + 4, 20); c.fill();
  const S = 48, nx = Math.max(2, Math.ceil((w - S * 0.55) / 32) + 1), ny = Math.max(2, Math.ceil((h - S * 0.55) / 28) + 1);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s = S * (0.86 + r() * 0.34);
    const x = P + S * 0.45 + (w - S * 0.9) * (i / (nx - 1)) + (r() - 0.5) * 8;
    const y = P + S * 0.43 + (h - S * 0.86) * (j / (ny - 1)) + (r() - 0.5) * 6;
    c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.6); if (r() < 0.5) c.scale(-1, 1);
    c.drawImage(tinted, -s / 2, -s / 2, s, s); c.restore();
  }
}
export function ensureBush(scene, id, b, i) {
  const key = `bush_${id}_${i}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, b.w + BUSH_PAD * 2, b.h + BUSH_PAD * 2);
  paintBush(tex.getContext(), scene.textures.get('tile_bush').getSourceImage(), id, themeFor(id).bush, b.w, b.h, i + 1); tex.refresh();
  return key;
}

// ---------- ground beyond the arena ----------
// A small repeating tile for whatever the camera shows past the border, instead of a flat fill.
// Also painted into the floor's own margin (aligned to world 0,0), so the two join without a step.
function surroundTile(c, id) {
  const T = themeFor(id), r = rng(id.length * 41 + 5);
  c.fillStyle = T.outer; c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 128) for (let x = 0; x < 256; x += 128) {
    const ox = (y / 128) * 64;
    for (const dx of [0, -256]) { c.fillStyle = 'rgba(255,255,255,0.035)'; rrect(c, x + ox + dx + 5, y + 5, 118, 118, 12); c.fill(); }
  }
  for (let i = 0; i < 14; i++) { c.fillStyle = rgba(i % 3 ? T.accent : T.accent2, 0.1 + r() * 0.22); const x = 8 + r() * 232, y = 8 + r() * 232; if (i % 3) c.fillRect(x, y, 10 + r() * 12, 3); else { c.beginPath(); c.arc(x, y, 2.5, 0, Math.PI * 2); c.fill(); } }
}
function surroundMargin(c, id, W, H) {
  for (let y = -256; y < H + MARGIN; y += 256) for (let x = -256; x < W + MARGIN; x += 256) {
    if (x >= 0 && y >= 0 && x + 256 <= W && y + 256 <= H) continue; // hidden under the deck
    c.save(); c.translate(x, y); surroundTile(c, id); c.restore();
  }
}
// one strip of it, baked at half size; x, y, w, h are world units
export function ensureSurround(scene, id, x, y, w, h) {
  const key = `surround_${id}_${x}_${y}`, k = 0.5;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k)), c = tex.getContext();
  c.scale(k, k); c.translate(-x, -y);
  for (let ty = Math.floor(y / 256) * 256; ty < y + h; ty += 256) for (let tx = Math.floor(x / 256) * 256; tx < x + w; tx += 256) { c.save(); c.translate(tx, ty); surroundTile(c, id); c.restore(); }
  tex.refresh();
  return key;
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
