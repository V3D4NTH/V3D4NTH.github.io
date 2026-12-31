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
  hop: 0.36, drop: 0.24,             // salmon ladder: seconds per rung, up / down
  lache: 0.42, lacheX: 330, lacheY: 620,
  pullUp: 0.6,                       // seconds to climb over the lip
  wallSlide: 150, wallJumpX: 440, wallJumpY: 850, wallLock: 0.14, wallCoyote: 0.17,
};

export const spawn = (x, y) => ({
  x, y, vx: 0, vy: 0, ground: false, slope: 0, face: 1,
  coyote: 0, buffer: 0, held: false, jumping: false,
  wall: 0, wallT: 0, lock: 0, slide: false, skid: false, event: '',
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
  s.ride = n + 1; s.a = a; s.v = v; s.h = 0; s.ground = s.jumping = s.slide = s.skid = s.brake = false; s.slope = 0; s.wall = 0; s.wallT = 0;
}
// How far he leans off the wall. Flat to it on the bend, more upright on the sheer part.
export const tilt = s => s.a - 1.25 * Math.min(1, s.h / 70);
function flipOff(s, k) {
  const sn = Math.sin(s.a), cs = Math.cos(s.a), q = tilt(s);
  s.vx = -k.dir * (T.flipX * sn - Math.min(0, s.v) * cs * 0.5);
  s.vy = -T.flipY - Math.max(0, s.v) * sn * 0.3;
  s.x -= k.dir * Math.sin(q) * 50; s.y += 50 - Math.cos(q) * 50;   // feet were on the wall, now they're under him
  s.ride = s.hold = 0; s.h = 0; s.buffer = 0; s.jumping = true;
  s.face = k.dir; s.lock = 0.25; s.event = 'backflip';
}
// The sheer part of a warped wall
function claw(s, dir, k) {
  const push = dir * k.dir;
  s.v -= T.gravity * (push > 0 && s.v > 0 ? T.curveUp : T.curveDown) * DT;
  s.h += s.v * DT; s.face = k.dir; s.vx = 0; s.vy = -s.v;
  if (s.h <= 0) { s.h = 0; s.a = Math.PI / 2 - 1e-4; }
  s.x = k.x + k.dir * (k.r - HW * Math.min(1, s.h / 70)); s.y = k.y - k.r - s.h;
  if (s.buffer > 0) return flipOff(s, k);
  if (s.h >= k.up - REACH && push > 0) {
    s.hold = 1; s.t = -0.2; s.v = s.vy = 0; s.h = k.up - REACH; s.y = k.y - k.r - s.h; s.x = k.x + k.dir * (k.r - HW); s.event = 'grab';
  }
}
function ledge(s, i, dir, L) {
  const k = L.curves[s.ride - 1], lip = k.y - k.r - k.up;
  s.vx = s.vy = 0;
  if (s.t <= 0) {                                        // hanging
    if (s.t < 0) s.t = Math.min(0, s.t + DT);
    if (s.buffer > 0 && dir * k.dir <= 0) return flipOff(s, k);
    if (i.d) { s.hold = 0; s.v = -40; s.h = k.up - REACH - 1; return; }
    if (s.t < 0 || !(dir * k.dir > 0 || s.buffer > 0)) return;
  }
  s.t += DT / T.pullUp;                                  // up and over
  const up = Math.min(1, s.t / 0.7), over = Math.max(0, (s.t - 0.6) / 0.4);
  s.y = lip + REACH * (1 - up * up * (3 - 2 * up)); s.x = k.x + k.dir * (k.r - HW + over * (HW + 28));
  if (s.t >= 1) { s.y = lip; s.hold = s.ride = 0; s.h = s.t = 0; s.buffer = 0; s.ground = true; s.slope = 0; s.vx = k.dir * 60; }
}
function bar(s, i, dir, L) {
  const R = L.ladder.rungs, top = R.length - 1, feet = n => R[n] + HANG, fresh = dir && !s.dirWas;
  s.vx = s.vy = 0; s.x += (L.ladder.x - s.x) * 0.12;
  if (s.hold === 3) {                                    // lache: swing back, swing through, let go
    s.t += DT / T.lache;
    if (s.t < 1) return;
    s.x = L.ladder.x + s.face * 48; s.y = R[s.rung] + 88;
    s.vx = s.face * T.lacheX; s.vy = -T.lacheY; s.hold = 0; s.cool = 0.4; s.jumping = false; s.lock = 0.6; s.event = 'lache'; return;
  }
  if (s.to !== s.rung) {                                 // between rungs, bar and all
    const up = s.to > s.rung; s.t += DT / (up ? T.hop : T.drop);
    const q = Math.min(1, s.t), e = up ? Math.max(0, (q - 0.25) / 0.75) : q, dip = up ? 12 * Math.sin(Math.PI * Math.min(1, q / 0.35)) : 0;
    s.y = feet(s.rung) + (feet(s.to) - feet(s.rung)) * (up ? 1 - (1 - e) ** 2 * (1 - 0.6 * e) : e * e) + dip;
    if (q >= 1) { s.rung = s.to; s.t = 0; s.y = feet(s.rung); s.event = 'clank'; }
    return;
  }
  s.y = feet(s.rung);
  if (s.rung === top && (fresh || s.buffer > 0)) { s.face = dir || s.face; s.hold = 3; s.t = 0; s.buffer = 0; }
  else if (s.buffer > 0) { s.to = s.rung + 1; s.t = 0; s.buffer = 0; }
  else if (i.d) { if (s.rung) { s.to = s.rung - 1; s.t = 0; } else { s.hold = 0; s.cool = 0.4; s.jumping = false; } }
  else if (dir) s.face = dir;
}
function ride(s, dir, L) {
  const k = L.curves[s.ride - 1], push = dir * k.dir;
  s.kd = k.dir;
  if (s.h > 0) return claw(s, dir, k);
  s.v -= T.gravity * Math.sin(s.a) * (push > 0 && s.v > 0 ? T.curveUp : T.curveDown) * DT;
  if (push > 0 && s.v < T.run) s.v += T.accel * 0.6 * Math.cos(s.a) * DT;
  if (push < 0) s.v -= T.accel * 0.6 * DT;
  if (!push && s.a < 0.35) s.v = toward(s.v, 0, T.friction * 0.4 * DT);
  s.a += s.v / k.r * DT;
  if (Math.abs(s.v) > 60) s.face = s.v > 0 ? k.dir : -k.dir;
  const sn = Math.sin(s.a), cs = Math.cos(s.a);
  s.vx = k.dir * s.v * cs; s.vy = -s.v * sn;
  if (s.a <= 0) { s.ride = 0; s.ground = true; s.slope = 0; s.x = k.x; s.y = k.y; s.vx = k.dir * s.v; s.vy = 0; return; }
  if (s.a >= Math.PI / 2 && k.up) { s.a = Math.PI / 2; s.h = 0.01; return claw(s, dir, k); }
  if (s.a >= Math.PI / 2) {                              // off the top, straight up
    s.ride = 0; s.x = k.x + k.dir * (k.r - HW); s.y = k.y - k.r; s.vx = 0; s.vy = -s.v; s.event = 'top'; return;
  }
  s.x = k.x + k.dir * k.r * sn; s.y = k.y - k.r + k.r * cs;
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
      hit = s.x < r.x + r.w / 2 ? 1 : -1;
      nx = hit > 0 ? r.x - HW : r.x + r.w + HW;
      if (s.vx * hit > 0) s.vx = 0;
    } else if (Math.abs(nx + HW - r.x) < 1) hit = 1;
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
    const b = L.ladder, grab = b.rungs[0] + HANG;            // hands cross the bar: catch it
    if (s.cool <= 0 && !i.d && Math.abs(s.x - b.x) < 42 && (oldY - grab) * (s.y - grab) <= 0 && s.y !== oldY) {
      s.hold = 2; s.rung = s.to = 0; s.t = 0; s.y = grab; s.swing = s.vx; s.vx = s.vy = 0; s.buffer = 0; s.jumping = false; s.wall = 0; s.wallT = 0; s.event = 'catch'; return;
    }
    if (s.vy < 0) {
      for (const r of L.solids) {
        const b = r.y + r.h;
        if (s.x + 12 > r.x && s.x - 12 < r.x + r.w && oldY - H >= b - 4 && s.y - H < b) { s.y = b + H; s.vy = 0; }
      }
    }
    for (let n = 0; n < L.curves.length; n++) {               // land on one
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
