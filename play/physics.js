// Movement. Pure and deterministic: mouse mode plans by running this same step().
export const DT = 1 / 120, HW = 15, H = 100;

// ---- the feel. tweak these ----
export const T = {
  run: 540, accel: 1500, skid: 3000, friction: 1500,
  airAccel: 1500, gravity: 2200, maxFall: 1100,
  jump: 880, cut: 2.2,               // cut: extra gravity when jump is let go early
  coyote: 0.09, buffer: 0.12,
  slope: 0.45, slideSlope: 1.0, slideFriction: 220,
  wallSlide: 150, wallJumpX: 440, wallJumpY: 850, wallLock: 0.14,
};

export const spawn = (x, y) => ({
  x, y, vx: 0, vy: 0, ground: false, slope: 0, face: 1,
  coyote: 0, buffer: 0, held: false, jumping: false,
  wall: 0, wallT: 0, lock: 0, slide: false, skid: false, event: '',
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

const toward = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);

// i = { l, r, d, j } booleans
export function step(s, i, L) {
  const dir = (i.r ? 1 : 0) - (i.l ? 1 : 0);
  s.event = '';
  s.buffer = i.j && !s.held ? T.buffer : s.buffer - DT;
  s.held = i.j;
  s.coyote -= DT; s.wallT -= DT; s.lock -= DT;

  // horizontal
  s.skid = false;
  if (s.ground) {
    s.slide = i.d && (s.slide || Math.abs(s.vx) > 60 || Math.abs(s.slope) > 0.1);
    s.vx += T.gravity * s.slope / (1 + s.slope * s.slope) * (s.slide ? T.slideSlope : dir ? T.slope : 0) * DT;
    if (s.slide) s.vx = toward(s.vx, 0, T.slideFriction * DT);
    else if (!dir) s.vx = toward(s.vx, 0, T.friction * DT);
    else if (s.vx * dir < 0) { s.skid = Math.abs(s.vx) > 140; s.vx += dir * T.skid * DT; }
    else if (Math.abs(s.vx) < T.run) s.vx = toward(s.vx, dir * T.run, T.accel * DT);
    else s.vx = toward(s.vx, dir * T.run, 260 * DT);   // keep downhill speed for a while
  } else {
    s.slide = false;
    if (dir && s.lock <= 0 && (s.vx * dir < T.run)) s.vx = toward(s.vx, dir * T.run, T.airAccel * DT);
  }
  if (dir && s.lock <= 0) s.face = dir;

  // jumps
  if (s.buffer > 0) {
    if (s.ground || s.coyote > 0) {
      s.vy = -T.jump + Math.min(0, s.slope * s.vx * 0.6);
      s.ground = false; s.coyote = s.buffer = 0; s.jumping = true; s.event = 'jump';
    } else if (s.wallT > 0) {
      s.vy = -T.wallJumpY; s.vx = -s.wall * T.wallJumpX; s.face = -s.wall;
      s.lock = T.wallLock; s.wallT = s.buffer = 0; s.jumping = true; s.event = 'walljump';
    }
  }

  // move x, hit walls
  const oldY = s.y;
  let nx = s.x + s.vx * DT, hit = 0;
  if (nx < HW) { nx = HW; s.vx = 0; }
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
    if (s.vy < 0) {
      for (const r of L.solids) {
        const b = r.y + r.h;
        if (s.x + 12 > r.x && s.x - 12 < r.x + r.w && oldY - H >= b - 4 && s.y - H < b) { s.y = b + H; s.vy = 0; }
      }
    } else {
      const g = surface(L, s.x, oldY - 8, s.y);
      if (g) {
        s.event = s.vy > 350 ? 'land' : '';
        s.y = g.y; s.slope = g.slope; s.vy = 0; s.ground = true; s.jumping = false;
      }
    }
  }
  if (s.ground) { s.wall = 0; s.wallT = 0; }
  else if (hit) { s.wall = hit; s.wallT = 0.1; }
  else if (s.wallT <= 0) s.wall = 0;
}
