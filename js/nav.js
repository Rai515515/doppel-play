// Light grid path-finding for bots. Only used when the straight line to where
// they want to go is blocked; open-field movement stays pure steering.
import { ARENA } from './data.js';

export const CELL = 40;
const COLS = Math.ceil(ARENA.w / CELL), ROWS = Math.ceil(ARENA.h / CELL);
const cache = new WeakMap(); // wall list -> blocked grid per radius

function gridFor(walls, r) {
  let byR = cache.get(walls);
  if (!byR) cache.set(walls, (byR = new Map()));
  let g = byR.get(r);
  if (g) return g;
  g = new Uint8Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (hits(walls, i * CELL + CELL / 2, j * CELL + CELL / 2, r)) g[j * COLS + i] = 1;
  byR.set(r, g);
  return g;
}
function hits(walls, x, y, r) {
  if (x < r || y < r || x > ARENA.w - r || y > ARENA.h - r) return true;
  for (const w of walls) {
    const cx = Math.max(w.x, Math.min(x, w.x + w.w)), cy = Math.max(w.y, Math.min(y, w.y + w.h));
    if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
  }
  return false;
}
// can a body of radius r walk straight from a to b?
export function clearLine(walls, ax, ay, bx, by, r) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 16);
  for (let k = 1; k <= n; k++) if (hits(walls, ax + (bx - ax) * k / n, ay + (by - ay) * k / n, r - 2)) return false;
  return true;
}
const cellOf = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
const centre = (c) => ({ x: (c % COLS) * CELL + CELL / 2, y: Math.floor(c / COLS) * CELL + CELL / 2 });
function freeNear(g, c) {
  if (!g[c]) return c;
  const i = c % COLS, j = Math.floor(c / COLS);
  for (let R = 1; R < 5; R++) for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    const x = i + di, y = j + dj;
    if (x >= 0 && y >= 0 && x < COLS && y < ROWS && !g[y * COLS + x]) return y * COLS + x;
  }
  return c;
}
const STEPS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

// A* over the grid. `cost(x, y)` adds a penalty (live traps). Returns waypoints or null.
export function findPath(walls, from, to, r, cost) {
  const g = gridFor(walls, r);
  const start = freeNear(g, cellOf(from.x, from.y)), goal = freeNear(g, cellOf(to.x, to.y));
  const best = new Int32Array(COLS * ROWS).fill(1 << 29), prev = new Int32Array(COLS * ROWS).fill(-1);
  const h = (c) => { const dx = Math.abs((c % COLS) - (goal % COLS)), dy = Math.abs(Math.floor(c / COLS) - Math.floor(goal / COLS)); return 10 * Math.max(dx, dy) + 4 * Math.min(dx, dy); };
  const heap = [[h(start), start]];
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const a = i * 2 + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  best[start] = 0;
  while (heap.length) {
    const [f, c] = pop();
    if (c === goal) break;
    if (f - h(c) > best[c]) continue; // stale entry
    const i = c % COLS, j = Math.floor(c / COLS);
    for (const [di, dj, w] of STEPS) {
      const x = i + di, y = j + dj;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const n = y * COLS + x;
      if (g[n] || (di && dj && (g[j * COLS + x] || g[y * COLS + i]))) continue; // no corner cutting
      const d = best[c] + w + (cost ? cost(x * CELL + CELL / 2, y * CELL + CELL / 2) : 0);
      if (d < best[n]) { best[n] = d; prev[n] = c; push([d + h(n), n]); }
    }
  }
  if (goal !== start && prev[goal] < 0) return null;
  const path = [];
  for (let c = goal; c !== start && c >= 0; c = prev[c]) path.push(centre(c));
  return path.reverse();
}

// The furthest waypoint we can walk straight to.
export function nextWaypoint(walls, from, path, r) {
  let pick = path[0] || null;
  for (let k = Math.min(path.length - 1, 8); k > 0; k--) if (clearLine(walls, from.x, from.y, path[k].x, path[k].y, r)) { pick = path[k]; break; }
  return pick;
}
