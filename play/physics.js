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
  lache: 0.85, lacheX: 330, lacheY: 620,
  ledgeSide: 12, ledgeAbove: 6, ledgeBelow: 18,    // how close his hands have to be to catch an edge
  pullUp: 0.95,                      // seconds to climb over the lip
  wallSlide: 150, wallJumpX: 440, wallJumpY: 850, wallLock: 0.14, wallCoyote: 0.17,
};

export const spawn = (x, y) => ({
  x, y, vx: 0, vy: 0, ground: false, slope: 0, face: 1,
  coyote: 0, buffer: 0, held: false, jumping: false,
  wall: 0, wallT: 0, lock: 0, slide: false, skid: false, event: '',
  fall: 0, falls: 0, air: 0, v0: 0, bar: 0, lx: 0, ly: 0,               // fall: 1 sliding down a wall, 2 on the floor
  h: 0, hold: 0, rung: 0, to: 0, t: 0, dirWas: 0, cool: 0, swing: 0,   // hold: 1 ledge, 2 bar, 3 swinging off the bar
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
function lob(s, x, y, over) {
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
    s.hold = 1; s.t = -0.3; s.v = s.vy = 0; s.h = k.up - REACH; s.y = k.y - k.r - s.h; s.x = k.x + k.dir * (k.r - HW);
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
    s.hold = 1; s.t = -0.16; s.lx = edge; s.ly = r.y; s.kd = s.face = dir; s.vx = s.vy = 0; s.wall = s.wallT = s.buffer = 0; s.jumping = false; s.event = 'grab';
    return true;
  }
  return false;
}
// Hanging off an edge, then: legs back, kip, chest over, knee up, stand
function ledge(s, i, dir, L) {
  const k = s.ride ? L.curves[s.ride - 1] : null, d = s.kd;
  s.vx = s.vy = 0;
  if (s.t <= 0) {
    s.x += (s.lx - d * HW - s.x) * 0.2; s.y += (s.ly + REACH - s.y) * 0.2;
    if (s.t < 0) s.t = Math.min(0, s.t + DT);
    if (s.buffer > 0 && dir * d < 0) {
      if (k) return flipOff(s, k);
      s.hold = s.t = 0; s.vx = -d * T.wallJumpX; s.vy = -T.wallJumpY; s.face = -d; s.lock = T.wallLock; s.buffer = 0; s.jumping = true; s.event = 'walljump'; return;
    }
    if (i.d) { if (k) slip(s, k); else { s.hold = s.t = 0; s.cool = 0.35; } return; }
    if (s.t < 0 || !(dir * d > 0 || s.buffer > 0)) return;
  }
  s.t += DT / T.pullUp;
  s.y = s.ly + REACH - track(s.t, [[0, 0], [.16, -7], [.36, 44], [.52, 80], [.66, REACH]]);
  s.x = s.lx + d * track(s.t, [[0, -HW], [.42, -HW], [.8, 26], [1, 30]]);
  if (s.t >= 1) { s.y = s.ly; s.hold = s.ride = 0; s.h = s.t = 0; s.buffer = 0; s.ground = true; s.slope = 0; s.vx = d * 60; }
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
  s.coyote -= DT; s.wallT -= DT; s.lock -= DT;

  s.cool -= DT;
  if (s.fall === 2) { s.dirWas = dir; return floored(s, i, dir, L); }
  if (s.fall === 1) { s.dirWas = dir; return slideDown(s, L); }
  if (s.hold) { if (s.hold === 1) ledge(s, i, dir, L); else bar(s, i, dir, L); s.dirWas = dir; return; }
  s.dirWas = dir;
  if (s.ride) return ride(s, dir, L);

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
  s.x = nx;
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
    const b = L.ladder, grab = b && b.rungs[0] + HANG;            // hands cross the bar: catch it
    if (b && s.cool <= 0 && !i.d && Math.abs(s.x - b.x) < 42 && (oldY - grab) * (s.y - grab) <= 0 && s.y !== oldY) {
      s.hold = 2; s.rung = s.to = 0; s.t = 0; s.y = grab; s.bar = b.rungs[0]; s.swing = s.vx; s.vx = s.vy = 0; s.buffer = 0; s.jumping = false; s.wall = 0; s.wallT = 0; s.event = 'catch'; return;
    }
    if (s.vy < 0) {
      for (const r of L.solids) {
        const b = r.y + r.h;
        if (s.x + 12 > r.x && s.x - 12 < r.x + r.w && oldY - H >= b - 4 && s.y - H < b) { s.y = b + H; s.vy = 0; }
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
