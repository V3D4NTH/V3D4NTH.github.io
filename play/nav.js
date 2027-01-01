// Mouse mode. A* over the real physics: try inputs, keep the fastest that gets there.
import { swinging, pump } from './rock.js';
import { step, surface, DT } from './physics.js';

const MOVES = [];
for (const d of [1, -1, 0]) for (const j of [false, true]) MOVES.push({ l: d < 0, r: d > 0, d: false, j });

export function goalAt(L, x, y) {
  const end = L.ground.at(-1)[0];
  if (!L.pole?.href) x = Math.min(end - 20, x);
  if (x > end) return { x: L.pole.x, y: 550, pole: true };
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
  const done = s => goal.pole ? s.hold === 5
    : s.ground && !s.fall && Math.abs(s.x - goal.x) < 16 && Math.abs(s.y - goal.y) < 12 && Math.abs(s.vx) < 230;
  const h = s => W * Math.max(Math.abs(goal.x - s.x) / 700, goal.pole ? 0 : (s.y - goal.y) / 480);
  const key = s => (((((s.x / cell | 0) * 512 + ((s.y + 800) / cell | 0)) * 32 + Math.round(s.vx / cvx) + 16) * 64
    + (s.ground ? 63 : Math.round(s.vy / cvy) + 30)) * 8 + (s.wall + 1) * 2 + +s.held) * 1024 + (s.fall ? 512 + Math.max(0, Math.min(63, s.t * 20 | 0)) : s.hold === 4 ? 256 + s.at * 16 + (s.to !== s.at) * 8 + Math.min(7, s.t * 8 | 0) : s.hold ? s.hold * 16 + Math.max(0, Math.min(15, (s.t + 0.7) * 9 | 0)) : 0);
  // slabs change his clothes, so keep off them unless that's where he's going
  const slabs = L.solids.filter(r => r.slab && r.y !== goal.y), only = s => s.hold === 4 && L.climbs[s.on].only, on = s => s.ground && slabs.some(r => r.y === s.y && s.x > r.x - 10 && s.x < r.x + r.w + 10);
  const open = new Heap(), seen = new Set();
  open.push({ s: { ...from }, g: 0, f: h(from), prev: null });
  for (let n = 0; n < limit && open.a.length; n++) {
    const node = open.pop(), k = key(node.s);
    if (seen.has(k)) { n--; continue; }
    seen.add(k);
    if (node.end) return unwind(node);
    if (node.s.hold === 4 && swinging(node.s, L.climbs[node.s.on])) {        // no point trying things here, there's a knack to it
      const s = { ...node.s }, moves = []; while (swinging(s, L.climbs[s.on]) && moves.length < 1500) { const m = pump(s); moves.push(m); step(s, m, L); }
      const g = node.g + moves.length * DT; open.push({ s, g, f: g + h(s), moves, prev: node }); continue;
    }
    for (const move of MOVES) {
      const s = { ...node.s }; let t = 0, end = false, touched = false; const was = on(node.s), was4 = only(node.s);
      while (!end && (t < HOLD || (t < HOLD * 3 && t % HOLD === 0 && key(s) === k) || t % HOLD)) {     // keep at it until something's changed
        step(s, move, L); t++; end = done(s); touched ||= s.event === 'bump' || (!was && on(s)) || (!was4 && only(s));
      }
      if (touched) continue;
      if (s.y > 900) continue;
      if (end) return unwind({ move, t, prev: node });
      if (!seen.has(key(s))) { const g = node.g + t * DT; open.push({ s, g, f: g + h(s), move, t, prev: node }); }
    }
  }
  return null;
}
// Straight there if he can, otherwise by way of one of the level's detours
export function plan(from, goal, L) {
  const inside = (x, [a, b]) => x >= a && x <= b;
  const d = L.detours.find(d => inside(from.x, d.from) && inside(goal.x, d.to));
  const straight = search(from, goal, L, { limit: d ? 6000 : 30000 });
  if (straight || !d) return straight;
  const first = search(from, { x: d.via[0], y: d.via[1] }, L); if (!first) return null;
  const s = { ...from }; for (const m of first) step(s, m, L);
  const rest = search(s, goal, L);
  return rest && first.concat(rest);
}
function unwind(n) {
  const out = [];
  for (; n.prev; n = n.prev) if (n.moves) out.push(...[...n.moves].reverse()); else for (let i = 0; i < n.t; i++) out.push(n.move);
  return out.reverse();
}
