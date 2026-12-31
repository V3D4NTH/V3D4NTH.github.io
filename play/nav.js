// Mouse mode. A* over the real physics: try inputs, keep the fastest that gets there.
import { step, surface, DT } from './physics.js';

const MOVES = [];
for (const d of [1, -1, 0]) for (const j of [false, true]) MOVES.push({ l: d < 0, r: d > 0, d: false, j });

export function goalAt(L, x, y) {
  const end = L.ground.at(-1)[0];
  if (x > end) return { x: end + 80, y: L.void.y, void: true };
  x = Math.max(L.left + 20, x);
  for (const k of L.curves) if ((x - k.x) * k.dir > -20 && (x - k.x) * k.dir < k.r + 5 && y > k.y - k.r) x = k.x - k.dir * 20;
  const g = surface(L, x, y - 30, 1e4) || surface(L, x, -1e4, 1e4);
  return g && { x, y: g.y };
}

class Heap {
  a = [];
  push(n) { const a = this.a; let i = a.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (a[p].f <= n.f) break; a[i] = a[p]; i = p; } a[i] = n; }
  pop() {
    const a = this.a, top = a[0], n = a.pop(); if (!a.length) return top;
    let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].f < a[c].f) c++; if (a[c].f >= n.f) break; a[i] = a[c]; i = c; }
    a[i] = n; return top;
  }
}

// HOLD: ticks per decision. cell/cvx/cvy: how coarsely states are lumped together. W: greed.
// Returns a list of inputs, one per physics tick, or null
function search(from, goal, L, { limit = 30000, HOLD = 10, cell = 28, cvx = 220, cvy = 260, W = 1.7 } = {}) {
  const done = s => goal.void ? s.y > 900 && s.x > L.ground.at(-1)[0]
    : s.ground && Math.abs(s.x - goal.x) < 16 && Math.abs(s.y - goal.y) < 12 && Math.abs(s.vx) < 230;
  const h = s => W * Math.max(Math.abs(goal.x - s.x) / 700, goal.void ? 0 : (s.y - goal.y) / 480);
  const key = s => (((((s.x / cell | 0) * 512 + ((s.y + 800) / cell | 0)) * 32 + Math.round(s.vx / cvx) + 16) * 64
    + (s.ground ? 63 : Math.round(s.vy / cvy) + 30)) * 8 + (s.wall + 1) * 2 + +s.held) * 64 + (s.hold ? s.hold * 16 + Math.min(15, (s.t + 0.2) * 12 | 0) : 0);
  const open = new Heap(), seen = new Set();
  open.push({ s: { ...from }, g: 0, f: h(from), prev: null });
  for (let n = 0; n < limit && open.a.length; n++) {
    const node = open.pop(), k = key(node.s);
    if (seen.has(k)) { n--; continue; }
    seen.add(k);
    if (node.end) return unwind(node);
    for (const move of MOVES) {
      const s = { ...node.s }; let t = 0, end = false;
      while (t < HOLD && !end) { step(s, move, L); t++; end = done(s); }
      if (!goal.void && s.y > 900) continue;
      if (end) return unwind({ move, t, prev: node });
      if (!seen.has(key(s))) { const g = node.g + t * DT; open.push({ s, g, f: g + h(s), move, t, prev: node }); }
    }
  }
  return null;
}
// Straight there if he can. If it's on top of a warped wall, back up first and take a run at it.
export function plan(from, goal, L) {
  const straight = search(from, goal, L);
  if (straight || goal.void) return straight;
  for (const k of L.curves) {
    const top = k.x + k.dir * k.r;
    if ((goal.x - top) * k.dir < 0 || Math.abs(goal.x - top) > 260 || goal.y > k.y - k.r) continue;
    const x = k.x - k.dir * 480, g = surface(L, x, k.y - 200, k.y + 200), back = g && search(from, { x, y: g.y }, L);
    if (!back) continue;
    const s = { ...from }; for (const m of back) step(s, m, L);
    const run = search(s, goal, L); if (run) return back.concat(run);
  }
  return null;
}
function unwind(n) {
  const out = [];
  for (; n.prev; n = n.prev) for (let i = 0; i < n.t; i++) out.push(n.move);
  return out.reverse();
}
