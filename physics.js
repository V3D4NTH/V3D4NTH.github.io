import { rockPose, swinging, leaping, swing, bigEnough } from './rock.js';
// Movement. Pure and deterministic: mouse mode plans by running this same step().
export const DT = 1 / 120, HW = 15, H = 100;
export const HANG = 112, REACH = 95;         // feet to hands: hanging off a bar / off a ledge

// ---- the feel. tweak these ----
export const T = {
  run: 540, accel: 1500,             // quick to a run...
  sprint: 880, build: 340,           // ...then keep going and it builds
  skid: 1900, friction: 2400,        // turning around / letting go
  airAccel: 1500, gravity: 2200, maxFall: 1100,
  jump: 880, jumpRun: 0.09, cut: 2.2,              // cut: extra gravity when jump is let go early
  coyote: 0.09, buffer: 0.12,
  slope: 0.45, slideSlope: 1.0, slideFriction: 220,
  curveUp: 0.45, curveDown: 0.95,    // gravity on a warped wall: running up it / not
  flipX: 520, flipY: 760,            // backflip off a warped wall
  hop: 0.5, drop: 0.24,              // salmon ladder: seconds per rung, up / down
  dive: 1300,                        // gravity during a swanton. low, for the drama
  soak: 0.6,                         // seconds on top of the ladder before he'll jump
  lache: 0.85, lacheX: 330, lacheY: 620,
  ledgeSide: 12, ledgeAbove: 6, ledgeBelow: 18,    // how close his hands have to be to catch an edge
  pullUp: 0.95,                      // seconds to climb over the lip
  wallSlide: 150, wallJumpX: 440, wallJumpY: 850, wallLock: 0.14, wallCoyote: 0.17,
};

export const spawn = (x, y) => ({
  x, y, vx: 0, vy: 0, ground: false, slope: 0, face: 1,
  coyote: 0, buffer: 0, held: false, jumping: false,
  wall: 0, wallT: 0, lock: 0, slide: false, skid: false, event: '', bump: '',
  fall: 0, falls: 0, air: 0, v0: 0, bar: 0, lx: 0, ly: 0,               // fall: 1 sliding down a wall, 2 on the floor, 3 swanton, 4 through the table, 5 off the rock
  on: 0, at: 0, one: false,                                // climbing L.climbs[on], on hold number `at`. one: hanging by one hand
  h: 0, hold: 0, rung: 0, to: 0, t: 0, dirWas: 0, downWas: false, cool: 0, swing: 0,   // hold: 1 ledge, 2 bar, 3 swinging off the bar, 4 climbing, 5 pole
  ready: false, go: false, slip: false, reach: 0,          // on the last swing: big enough, about to jump, lost his grip, reaching (0 to 1)
  brake: false, kd: 0, ride: 0, a: 0, v: 0,                // on warped wall number ride-1, at angle a, speed v (+ is up)
});

// Highest surface at x with top <= y <= bottom
export function surface(L, x, top, bottom) {
  let best = null;
  const p = L.ground;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if (x < a[0] || x > b[0]) continue;
    const slope = (b[1] - a[1]) / (b[0] - a[0]), y = a[1] + slope * (x - a[0]);
    if (y >= top && y <= bottom) best = { y, slope };
    break;
  }
  for (const list of [L.solids, L.platforms]) for (const r of list)
    if (x > r.x - 10 && x < r.x + r.w + 10 && r.y >= top && r.y <= bottom && (!best || r.y < best.y))
      best = { y: r.y, slope: 0 };
  return best;
}

// Height of a warped wall's surface at x, or null
export function curveAt(k, x) {
  const u = (x - k.x) * k.dir;
  return u > 0 && u < k.r ? { a: Math.asin(u / k.r), y: k.y - k.r + Math.sqrt(k.r * k.r - u * u) } : null;
}
function board(s, n, a, v) {
  s.ride = n + 1; s.a = a; s.v = s.v0 = v; s.h = 0; s.ground = s.jumping = s.slide = s.skid = s.brake = false; s.slope = 0; s.wall = 0; s.wallT = 0;
}
const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// Smooth path through [time, value] points
export function track(u, pts) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [t0, a] = pts[i - 1], [t1, b] = pts[i]; return a + (b - a) * smooth((u - t0) / (t1 - t0)); }
  return pts.at(-1)[1];
}
// How far he leans off the wall. Flat to it on the bend, more upright on the sheer part.
export const tilt = s => s.a - 1.25 * smooth(s.h / 70);
// Swing off the bar: a little forward, a big back, a bigger forward. + is the way he's going.
export const swingAt = t => -(0.2 + 0.85 * t) * Math.sin(Math.PI + 2.35 * Math.PI * t);

// Stop being on a wall: his feet were on it, now they're under him
function peelOff(s, k) {
  const q = tilt(s); s.x -= k.dir * Math.sin(q) * 50; s.y += 50 - Math.cos(q) * 50;
  s.ride = s.hold = 0; s.h = 0; s.buffer = 0; s.face = k.dir;
}
function flipOff(s, k) {
  const sn = Math.sin(s.a), cs = Math.cos(s.a);
  s.vx = -k.dir * (T.flipX * sn - Math.min(0, s.v) * cs * 0.5);
  s.vy = -T.flipY - Math.max(0, s.v) * sn * 0.3;
  peelOff(s, k); s.jumping = true; s.lock = 0.25; s.event = 'backflip';
}
// Velocity that lands him on x,y after rising `over` above the higher end
export function lob(s, x, y, over) {
  const top = Math.min(s.y, y) - over, t = Math.sqrt(2 * (s.y - top) / T.gravity) + Math.sqrt(2 * (y - top) / T.gravity);
  s.vy = -Math.sqrt(2 * T.gravity * (s.y - top)); s.vx = (x - s.x) / t; return t;
}
// Ran out of steam: flops against the wall, on his belly or his back, and slides down it
function slip(s, k) {
  s.fall = 1; s.falls++; s.t = s.hold = 0; s.v = s.vx = s.vy = 0; s.buffer = 0; s.kd = k.dir;
  s.face = s.falls % 2 ? -k.dir : k.dir; s.event = 'slip';
}
function slideDown(s, L) {
  const k = L.curves[s.ride - 1]; s.t += DT;
  s.v = toward(s.v, -400, (s.t < 0.3 ? 150 : 800) * DT);
  const d = (s.v + (s.t < 0.3 ? 130 : 0)) * DT;            // his feet were on it, now his middle is: shuffle up to match
  if (s.h > 0) s.h = Math.max(0, s.h + d); else s.a += d / k.r;
  s.x = k.x + k.dir * (k.r * Math.sin(s.a) - HW * Math.min(1, s.h / 70) * Math.max(0, 1 - s.t / 0.3)); s.y = k.y - k.r + k.r * Math.cos(s.a) - s.h;
  s.vx = k.dir * s.v * Math.cos(s.a);
  if (s.a <= 0) { s.ride = 0; s.fall = 2; s.t = 0.5; s.ground = true; s.slope = 0; s.x = k.x; s.y = k.y; s.vx = k.dir * s.v; s.event = 'flop'; }
}
// Lying on the floor, then up, then dusting himself off. Press anything to hurry him.
function floored(s, i, dir, L) {
  const hurry = dir || i.j; s.t += DT * (hurry && s.t > 0.3 ? 2.2 : 1);
  s.vx = toward(s.vx, 0, 900 * DT); s.x += s.vx * DT;
  const g = surface(L, s.x, s.y - 14, s.y + 14); if (g) { s.y = g.y; s.slope = g.slope; }
  if ((s.t > 1.35 && hurry) || s.t > 2.3) { s.fall = 0; s.t = 0; s.buffer = 0; }
}
// The sheer part of a warped wall
function claw(s, dir, k) {
  const push = dir * k.dir;
  s.v -= T.gravity * (push > 0 ? T.curveUp : T.curveDown) * DT;
  s.h += s.v * DT; s.face = k.dir; s.vx = 0; s.vy = -s.v;
  s.x = k.x + k.dir * (k.r - HW * Math.min(1, s.h / 70)); s.y = k.y - k.r - s.h;
  if (s.buffer > 0) return flipOff(s, k);
  if (s.v <= 0) return slip(s, k);
  if (s.h >= k.up - REACH && push > 0) {
    s.hold = 1; s.one = false; s.t = -0.3; s.v = s.vy = 0; s.h = k.up - REACH; s.y = k.y - k.r - s.h; s.x = k.x + k.dir * (k.r - HW);
    s.lx = k.x + k.dir * k.r; s.ly = k.y - k.r - k.up; s.event = 'grab';
  }
}
// Falling past the edge of something while pushing towards it: his hands catch it.
// They have to be within `below` under the edge or `above` over it, and he has to be right beside it.
function catchLedge(s, dir, L) {
  if (!dir || s.vy < 0 || s.cool > 0) return false;
  for (const list of [L.solids, L.platforms]) for (const r of list) {
    if (r.slick) continue;
    const edge = dir > 0 ? r.x : r.x + r.w, gap = (edge - s.x) * dir, hands = s.y - REACH - r.y;
    if (gap < -2 || gap > HW + T.ledgeSide || hands < -T.ledgeAbove || hands > T.ledgeBelow) continue;
    s.hold = 1; s.one = false; s.t = -0.16; s.lx = edge; s.ly = r.y; s.kd = s.face = dir; s.vx = s.vy = 0; s.wall = s.wallT = s.buffer = 0; s.jumping = false; s.event = 'grab';
    return true;
  }
  return false;
}
// Hanging off an edge, then: legs back, kip, chest over, knee up, stand
function ledge(s, i, dir, L) {
  const k = s.ride ? L.curves[s.ride - 1] : null, d = s.kd, low = s.one ? 18 : 0;           // one arm: he hangs lower
  s.vx = s.vy = 0;
  if (s.t <= 0) {
    s.x += (s.lx - d * HW - s.x) * 0.2; s.y += (s.ly + REACH + low - s.y) * 0.2;
    if (s.t < 0) s.t = Math.min(0, s.t + DT);
    if (s.buffer > 0 && dir * d < 0) {
      if (k) return flipOff(s, k);
      s.hold = s.t = 0; s.vx = -d * T.wallJumpX; s.vy = -T.wallJumpY; s.face = -d; s.lock = T.wallLock; s.buffer = 0; s.jumping = true; s.event = 'walljump'; return;
    }
    if (i.d) { if (k) slip(s, k); else { s.hold = s.t = 0; s.cool = 0.35; } return; }
    if (s.t < 0 || !(dir * d > 0 || s.buffer > 0)) return;
  }
  s.t += DT / T.pullUp;
  s.y = s.ly + REACH - track(s.t, [[0, -low], [.16, -7], [.36, 44], [.52, 80], [.66, REACH]]);
  s.x = s.lx + d * track(s.t, [[0, -HW], [.42, -HW], [.8, 26], [1, 30]]);
  if (s.t >= 1) { s.y = s.ly; s.hold = s.ride = 0; s.h = s.t = 0; s.buffer = 0; s.ground = true; s.slope = 0; s.vx = d * 60; }
}
// ---- ladders, ropes, rocks and poles ----
export const HEAVE = 34;                     // how far up the rope each go gets him
export const heave = t => smooth((t - 0.32) / 0.42);   // t: 0 to 1 through one go. knees up, then stand up, then reach
const stair = u => Math.floor(u) + smooth((u % 1 - 0.55) / 0.45);      // stays put, then moves up one
function grabClimb(s, L) {
  if (!(s.buffer > 0 || !s.ground) || Math.abs(s.vx) > 300) return false;
  for (let n = 0; n < L.climbs.length; n++) {
    const c = L.climbs[n];
    if (c.kind === 'rock') { if (Math.abs(s.x - c.x) > 34 || Math.abs(s.y - c.y) > 40) continue; }
    else if (Math.abs(s.x - c.x) > 28 || s.y > c.y + 4 || s.y < c.top + 20) continue;
    s.hold = 4; s.on = n; s.at = s.to = 0; s.t = 0; s.vx = s.vy = 0; s.buffer = 0; s.ground = s.jumping = s.slide = s.skid = s.brake = false; s.slope = s.wall = s.wallT = 0; s.face = 1;
    return true;
  }
  return false;
}
function letGo(s, vx, vy) { s.hold = 0; s.t = 0; s.cool = 0.4; s.vx = vx; s.vy = vy; s.jumping = false; }
function climb(s, i, dir, L) {
  const c = L.climbs[s.on]; if (c.kind === 'rock') return rock(s, i, dir, c);
  const rope = c.kind === 'rope'; s.x += (c.x - (rope ? 11 * s.face : 0) - s.x) * 0.15;
  if (s.y <= c.top) {
    if (rope) { s.event = 'out'; return; }
    if (!c.dive) { letGo(s, 0, 0); s.y = c.top; s.ground = true; return; }
    s.t += DT; if (s.t > T.soak && s.buffer > 0) return swanton(s, c);       // not till he's had his moment
  } else if (!rope) s.t = 0;
  if (dir && !s.dirWas) { s.face = dir; return letGo(s, dir * 220, -200); }
  let dy = i.d ? 380 * DT : i.j ? -170 * DT : 0; const on = i.j || s.t > 0 || s.y < c.top + 130;      // rope: a tap is one whole pull, and the last few he does himself
  if (rope && i.d) s.t = 0;
  else if (rope && on) { const was = heave(s.t); s.t += DT / 0.36; dy = -HEAVE * (heave(s.t) - was); if (s.t >= 1) s.t -= 1; }
  s.y = Math.max(c.top, s.y + dy);
  if (i.d && s.y >= c.y) { letGo(s, 0, 0); s.y = c.y; s.ground = true; }
}
// Off the top of the ladder, arms out, onto his back
function swanton(s, c) {
  s.hold = 0; s.fall = 3; s.falls |= 1; s.t = s.buffer = 0; s.face = Math.sign(c.dive - c.x); s.y = c.top;
  s.vy = -Math.sqrt(2 * T.dive * 100); s.air = -s.vy / T.dive + Math.sqrt(2 * (c.y - c.top + 100) / T.dive); s.vx = (c.dive - s.x) / s.air; s.event = 'swanton';
}
function diving(s, L) {
  const c = L.climbs[s.on]; s.t += DT; s.x += s.vx * DT;
  s.vy += (s.fall === 3 ? T.dive : T.gravity) * DT; s.y += s.vy * DT;
  if (s.y < c.y) return;
  if (s.fall === 3) { s.fall = 4; s.y = c.y - 38; s.vy = 100; s.vx *= 0.2; s.event = 'crash'; }       // back hits the table
  else { if (s.fall === 5) { s.event = 'flop'; s.vx *= 0.5; } s.t = s.fall === 5 ? 0 : -0.9; s.fall = 2; s.y = c.y; s.vy = 0; s.ground = true; s.slope = 0; }
}
// Move by move, then a swing, then one big throw for the lip
function rock(s, i, dir, c) {
  const end = c.moves.length - 1; s.face = 1;
  if (leaping(s, c)) {
    s.t += DT / 0.66;
    if (s.t >= 1) { s.hold = 1; s.one = true; s.t = -0.7; s.a = s.v = 0; s.kd = 1; [s.lx, s.ly] = c.lip; s.x = s.lx - HW; s.y = s.ly + REACH + 18; s.buffer = 0; s.event = 'grab'; return; }
  } else if (swinging(s, c)) {
    swing(s, s.slip || s.reach ? 0 : dir, DT);
    if (s.reach) { const was = s.reach; s.reach += DT / 0.8; s.v -= s.v * 1.2 * DT; if (was < 0.62 && s.reach >= 0.62) s.event = 'slap'; if (s.reach >= 1) s.reach = 0; }
    else if (s.buffer > 0 && !s.go && !s.slip) { if (s.ready) s.go = true; else if (bigEnough(s)) s.slip = true; else s.reach = DT; s.buffer = 0; }
    if (s.go && s.a < -0.3) { s.to = end + 1; s.t = s.buffer = 0; s.go = false; s.event = 'dyno'; }
    else if (s.slip && s.v < 0 && s.a < -0.4) {                    // got it wrong: swings out and off he comes
      s.hold = 0; s.fall = 5; s.falls |= 1; s.t = s.buffer = 0; s.slip = false; s.vx = 52 * s.v * Math.cos(s.a); s.vy = -52 * s.v * Math.sin(s.a); s.event = 'slipped'; return;
    } else if (i.d) { s.y = Math.max(s.y, 400); return letGo(s, 52 * s.v * Math.cos(s.a), 0); }
  } else if (s.to !== s.at) {
    s.t += DT / c.moves[Math.max(s.at, s.to)].time;
    if (s.t >= 1) { s.at = s.to; s.t = 0; if (s.at === end) { s.a = 0.66; s.v = s.reach = s.buffer = 0; s.ready = s.go = s.slip = false; } }       // feet come off
  } else if (i.j) { s.to = s.at + 1; s.t = 0; }
  else if (i.d) { if (s.at) { s.to = s.at - 1; s.t = 0; } else return letGo(s, 0, 0); }
  const [x, y] = rockPose(s, c).hip; s.x += (x - s.x) * 0.25; s.y += (y + 50 - s.y) * 0.25;
}
function slidePole(s, L) {
  const old = s.y; s.x += (L.pole.x - s.face * 9 - s.x) * 0.2; s.vx = 0;
  s.vy = toward(s.vy, 640, 1500 * DT); s.y += s.vy * DT;
  const g = surface(L, s.x, old - 2, s.y); if (g) { letGo(s, 0, 0); s.y = g.y; s.ground = true; s.event = 'land'; }
}
// Where his hands are, when they're on something you climb
export function hands(s, L) {
  if (s.hold === 5) return [[L.pole.x, s.y - 104], [L.pole.x, s.y - 88]];
  if (s.hold !== 4) return null;
  const c = L.climbs[s.on];
  if (c.kind === 'rock') {
    return rockPose(s, c).hands;
  }
  if (s.y <= c.top) return null;
  if (c.kind === 'rope') {                               // pulled down past his chest, then up again one at a time
    const y = s.y - 113 + HEAVE * heave(s.t), reach = (a, b) => HEAVE * smooth((s.t - a) / (b - a));
    return [[c.x, y - reach(0.74, 0.9)], [c.x, y + 11 - reach(0.84, 1)]];
  }
  if (s.y < c.top + 58) return null;                      // nothing left to hold, he's stepping up onto the top
  const n = (c.y - s.y + 112) / 24, y = k => Math.max(c.top + 3, c.y - k * 24);     // rung by rung
  return [[c.x + 9, y(2 * stair(n / 2))], [c.x - 9, y(2 * stair((n - 1) / 2) + 1)]];
}
function bar(s, i, dir, L) {
  const R = L.ladder.rungs, top = R.length - 1, fresh = dir && !s.dirWas;
  s.vx = s.vy = 0; s.x += (L.ladder.x - s.x) * 0.12;
  if (s.hold === 3) {                                    // lache
    s.t += DT / T.lache;
    if (s.t < 1) return;
    const q = swingAt(1);
    s.x = L.ladder.x + s.face * Math.sin(q) * 62; s.y = R[s.rung] + Math.cos(q) * 62 + 50;
    s.vx = s.face * T.lacheX; s.vy = -T.lacheY; s.hold = 0; s.cool = 0.4; s.jumping = false; s.lock = 0.6; s.event = 'lache'; return;
  }
  if (s.to !== s.rung) {                                 // he throws himself up first, the bar follows
    const up = s.to > s.rung, from = R[s.rung], gap = R[s.to] - from; s.t += DT / (up ? T.hop : T.drop);
    if (up) {
      s.y = from + HANG + gap * track(s.t, [[0, 0], [.22, -.07], [.55, .34], [.82, 1.06], [1, 1]]);
      s.bar = from + gap * track(s.t, [[0, 0], [.46, 0], [.82, 1.07], [.92, 1]]);
    } else { s.y = from + HANG + gap * Math.min(1, s.t) ** 2; s.bar = s.y - HANG; }
    if (s.t >= 1) { s.rung = s.to; s.t = 0; s.y = R[s.rung] + HANG; s.bar = R[s.rung]; s.event = 'clank'; }
    return;
  }
  s.bar = R[s.rung]; s.y = s.bar + HANG;
  if (s.rung === top) {                                  // up here you have to pick a side
    if (fresh || (dir && s.buffer > 0)) { s.face = dir; s.hold = 3; }
    else if (i.d) s.to = top - 1;
    s.t = 0; s.buffer = 0;
  }
  else if (s.buffer > 0) { s.to = s.rung + 1; s.t = 0; s.buffer = 0; }
  else if (i.d) { if (s.rung) { s.to = s.rung - 1; s.t = 0; } else { s.hold = 0; s.cool = 0.4; s.jumping = false; } }
  else if (dir) s.face = dir;
}
function ride(s, dir, L) {
  const k = L.curves[s.ride - 1], push = dir * k.dir, max = k.max || Math.PI / 2;
  s.kd = k.dir;
  if (s.h > 0) return claw(s, dir, k);
  s.v -= T.gravity * Math.sin(s.a) * (push > 0 && s.v > 0 ? k.g || T.curveUp : T.curveDown) * DT;
  if (push > 0 && s.v < T.run && s.a < 1) s.v += T.accel * 0.6 * Math.cos(s.a) * DT;
  if (push < 0) s.v -= T.accel * 0.6 * DT;
  if (!push && s.a < 0.35) s.v = toward(s.v, 0, T.friction * 0.4 * DT);
  s.a += s.v / k.r * DT;
  if (Math.abs(s.v) > 60) s.face = s.v > 0 ? k.dir : -k.dir;
  const sn = Math.sin(s.a), cs = Math.cos(s.a);
  s.vx = k.dir * s.v * cs; s.vy = -s.v * sn;
  if (s.a <= 0) { s.ride = 0; s.ground = true; s.slope = 0; s.x = k.x; s.y = k.y; s.vx = k.dir * s.v; s.vy = 0; return; }
  s.x = k.x + k.dir * k.r * sn; s.y = k.y - k.r + k.r * cs;
  if (s.a >= max) {
    if (k.up) { s.a = max; s.h = 0.01; return claw(s, dir, k); }
    const to = k.throws.find(q => s.v0 < q.under);       // thrown off the end of the overhang
    peelOff(s, k); s.air = lob(s, to.x, to.y, 90); s.lock = s.air; s.jumping = false; s.event = 'throw'; return;
  }
  if ((s.v <= 0 && s.a > 1.25) || (s.v < 140 && s.a > Math.PI / 2)) return slip(s, k);
  if (s.buffer > 0) {
    if (s.a > 0.6) flipOff(s, k);                       // steep enough: backflip
    else { s.ride = 0; s.buffer = 0; s.jumping = true; s.vx += -k.dir * T.jump * sn * 0.6; s.vy -= T.jump * cs; s.event = 'jump'; }
  }
}

const toward = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);

// i = { l, r, d, j } booleans
export function step(s, i, L) {
  const dir = (i.r ? 1 : 0) - (i.l ? 1 : 0);
  s.event = '';
  s.buffer = i.j && !s.held ? T.buffer : s.buffer - DT;
  s.held = i.j;
  const down = i.d && !s.downWas; s.downWas = !!i.d;
  s.coyote -= DT; s.wallT -= DT; s.lock -= DT;

  s.cool -= DT;
  if (s.fall === 2) { s.dirWas = dir; return floored(s, i, dir, L); }
  if (s.fall === 1) { s.dirWas = dir; return slideDown(s, L); }
  if (s.fall > 2) return diving(s, L);
  if (s.hold) { [, ledge, bar, bar, climb, slidePole][s.hold](...(s.hold === 5 ? [s, L] : [s, i, dir, L])); s.dirWas = dir; return; }
  s.dirWas = dir;
  if (s.ride) return ride(s, dir, L);
  if (L.climbs && i.j && s.cool <= 0 && grabClimb(s, L)) return;

  // in the rooms, down drops him to the shelf below. one press, one shelf
  if (L.room && down && s.ground && L.platforms.some(r => Math.abs(r.y - s.y) < 1 && s.x > r.x - 10 && s.x < r.x + r.w + 10)) {
    s.y += 9; s.vy = 60; s.vx *= 0.4; s.cool = 0.35; s.coyote = 0; s.ground = s.jumping = s.slide = false;      // 9: just past where he'd land on it again
  }

  // horizontal
  s.skid = false; s.brake = s.ground && !dir && !i.d && Math.abs(s.vx) > 50;
  if (s.ground) {
    s.slide = i.d && (s.slide || Math.abs(s.vx) > 60 || Math.abs(s.slope) > 0.1);
    s.vx += T.gravity * s.slope / (1 + s.slope * s.slope) * (s.slide ? T.slideSlope : dir ? T.slope : 0) * DT;
    if (s.slide) s.vx = toward(s.vx, 0, T.slideFriction * DT);
    else if (!dir) s.vx = toward(s.vx, 0, T.friction * DT);
    else if (s.vx * dir < 0) { s.skid = Math.abs(s.vx) > 140; s.vx += dir * T.skid * DT; }
    else if (Math.abs(s.vx) < T.run) s.vx = toward(s.vx, dir * T.run, T.accel * DT);
    else if (Math.abs(s.vx) < T.sprint) s.vx = toward(s.vx, dir * T.sprint, T.build * DT);
    else s.vx = toward(s.vx, dir * T.sprint, 260 * DT);   // keep downhill speed for a while
  } else {
    s.slide = false;
    if (dir && s.lock <= 0 && (s.vx * dir < T.run)) s.vx = toward(s.vx, dir * T.run, T.airAccel * DT);
  }
  if (dir && s.lock <= 0) s.face = dir;

  // jumps
  if (s.buffer > 0) {
    if (s.ground || s.coyote > 0) {
      s.vy = -T.jump - Math.abs(s.vx) * T.jumpRun + Math.min(0, s.slope * s.vx * 0.6);
      s.ground = false; s.coyote = s.buffer = 0; s.jumping = true; s.event = 'jump';
    } else if (s.wallT > 0) {
      s.vy = -T.wallJumpY; s.vx = -s.wall * T.wallJumpX; s.face = -s.wall;
      s.lock = T.wallLock; s.wallT = s.buffer = 0; s.jumping = true; s.event = 'walljump';
    }
  }

  // move x, hit walls
  const oldY = s.y;
  let nx = s.x + s.vx * DT, hit = 0;
  if (nx < L.left + HW) { nx = L.left + HW; s.vx = 0; }
  for (const r of L.solids) {
    if (s.y <= r.y + 8 || s.y - H >= r.y + r.h - 4) continue;
    if (nx + HW > r.x && nx - HW < r.x + r.w) {
      const side = s.x < r.x + r.w / 2 ? 1 : -1;
      nx = side > 0 ? r.x - HW : r.x + r.w + HW;
      if (s.vx * side > 0) s.vx = 0;
      if (!r.slick) hit = side;
    } else if (r.slick) continue;
    else if (Math.abs(nx + HW - r.x) < 1) hit = 1;
    else if (Math.abs(nx - HW - r.x - r.w) < 1) hit = -1;
  }
  const oldX = s.x, p = L.pole; s.x = nx;
  if (p && !s.ground && s.cool <= 0 && oldX !== nx && (oldX - p.x) * (nx - p.x) <= 0 && s.y > p.top) { s.hold = 5; s.t = 0; s.jumping = false; s.wall = s.wallT = 0; s.vy = Math.max(0, s.vy * 0.5); s.event = 'pole'; return; }
  if (s.ground) for (let n = 0; n < L.curves.length; n++) {   // run onto a warped wall
    const k = L.curves[n], q = curveAt(k, s.x);
    if (q && q.a < 0.3 && Math.abs(s.y - k.y) < 6) { board(s, n, q.a, s.vx * k.dir); return; }
  }

  // move y
  if (s.ground) {
    const g = surface(L, s.x, s.y - 14, s.y + 14);
    const crest = g && g.slope - s.slope > 0.25 && s.slope * s.vx < -150;
    if (g && !crest) { s.y = g.y; s.slope = g.slope; s.vy = 0; }
    else { s.ground = false; s.coyote = T.coyote; s.vy = Math.min(0, s.slope * s.vx); s.slope = 0; }
  } else {
    s.vy += T.gravity * (s.jumping && !i.j && s.vy < 0 ? T.cut : 1) * DT;
    if (hit && s.vy > T.wallSlide && dir === hit) s.vy = T.wallSlide;
    s.vy = Math.min(s.vy, T.maxFall);
    s.y += s.vy * DT;
    if (!i.d && catchLedge(s, dir, L)) return;
    const l = L.climbs?.findIndex(c => c.dive && Math.abs(s.x - c.x) < 24 && oldY <= c.top && s.y >= c.top);      // came down on top of the ladder
    if (l >= 0 && s.vy > 0) { s.hold = 4; s.on = l; s.at = s.to = 0; s.t = 0; s.x = L.climbs[l].x; s.y = L.climbs[l].top; s.vx = s.vy = s.buffer = 0; s.jumping = false; s.wall = s.wallT = 0; s.event = 'land'; return; }
    const b = L.ladder, grab = b && b.rungs[0] + HANG;            // hands cross the bar: catch it
    if (b && s.cool <= 0 && !i.d && Math.abs(s.x - b.x) < 42 && (oldY - grab) * (s.y - grab) <= 0 && s.y !== oldY) {
      s.hold = 2; s.rung = s.to = 0; s.t = 0; s.y = grab; s.bar = b.rungs[0]; s.swing = s.vx; s.vx = s.vy = 0; s.buffer = 0; s.jumping = false; s.wall = 0; s.wallT = 0; s.event = 'catch'; return;
    }
    if (s.vy < 0) {
      for (const r of L.solids) {
        const b = r.y + r.h;
        if (s.x + 12 > r.x && s.x - 12 < r.x + r.w && oldY - H >= b - 4 && s.y - H < b) { s.y = b + H; s.vy = 0; if (r.slab) { s.event = 'bump'; s.bump = r.slab; } }
      }
    }
    for (let n = 0; n < L.curves.length; n++) {  // land on one
      const k = L.curves[n], q = curveAt(k, s.x);
      if (!q || s.y < q.y || s.y > k.y + 40) continue;
      const sn = Math.sin(q.a), cs = Math.cos(q.a);
      if (-s.vx * k.dir * sn - s.vy * cs > 0) continue;       // already leaving it
      board(s, n, q.a, s.vx * k.dir * cs - s.vy * sn); s.y = q.y; return;
    }
    if (s.vy >= 0) {
      const g = surface(L, s.x, oldY - 8, s.y);
      if (g) {
        s.event = s.vy > 350 ? 'land' : '';
        s.y = g.y; s.slope = g.slope; s.vy = 0; s.ground = true; s.jumping = false;
      }
    }
  }
  if (s.ground) { s.wall = 0; s.wallT = 0; }
  else if (hit) { s.wall = hit; s.wallT = T.wallCoyote; }
  else if (s.wallT <= 0) s.wall = 0;
}
