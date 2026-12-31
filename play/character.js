// Lil me. A little skeleton posed in code, wearing drawings from art/.
// Swap any file in art/ for your own drawing (png is fine, just change the name here).
import { tilt, track, swingAt, HANG } from './physics.js';
const ART = { head: 'art/head.svg', skull: 'art/skull.svg', turtle: 'art/turtle.svg' };
const INK = '#1b1b1b', PAPER = '#fffdf6', EDGE = '#777';
const { sin, cos, PI, abs, min, max, hypot, sign } = Math;
const clamp = (v, a, b) => max(a, min(b, v));

export function loadArt(base = import.meta.url) {
  return Promise.all(Object.entries(ART).map(([k, src]) => new Promise(ok => {
    const im = new Image(); im.onload = () => ok([k, im]); im.onerror = () => ok([k, null]); im.src = new URL(src, base);
  }))).then(Object.fromEntries);
}

// A pose. Origin is the floor between his feet, x is forwards, y is down.
// hip: height of his hips. lean: torso. f1/f2: near and far foot. a/e: shoulder and elbow angles, 1 far, 2 near. nod: head.
const pose = (hip, lean, f1x, f1y, f2x, f2y, a1, e1, a2, e2, nod = .6) => ({ hip, lean, f1x, f1y, f2x, f2y, a1, e1, a2, e2, nod });
const STAND = pose(48, .02, -11, 0, 12, 0, .3, .3, -.3, .35);
// Blend through [time, pose] keys
const act = (u, keys) => Object.fromEntries(Object.keys(STAND).map(k => [k, track(u, keys.map(([t, p]) => [t, p[k]]))]));

const CROUCH = pose(27, .6, 12, 0, -10, 0, .9, .5, .5, .6);
const PULL_UP = [
  [0, pose(50, .02, 8, -3, 3, 1, 2.7, .1, 2.8, .1)],
  [.16, pose(54, -.16, -13, -12, -18, -7, 2.8, 0, 2.9, 0)],       // legs swing back
  [.36, pose(47, .3, 21, -36, 13, -22, 2.2, .7, 2.3, .7)],        // kip: knees fire up
  [.52, pose(36, .85, 17, -26, -4, -6, 1.4, .6, 1.3, .7)],        // chest over the lip
  [.7, pose(27, .85, 16, -2, -20, 10, .9, .2, .9, .2)],           // knee on top
  [.86, CROUCH], [1, STAND],
];
const HOP = [
  [0, pose(60, 0, 3, -8, -4, -4, PI, 0, PI, 0)],
  [.22, pose(62, -.2, -17, -12, -22, -7, PI, 0, PI, 0)],          // load
  [.48, pose(56, .22, 25, -38, 17, -28, 2.1, .9, 2.1, .9)],       // kip
  [.7, pose(58, .05, 12, -22, 4, -14, 2.7, .4, 2.7, .4)],
  [.9, pose(60, -.08, -8, -6, -12, -3, PI, 0, PI, 0)],
  [1, pose(60, 0, 3, -8, -4, -4, PI, 0, PI, 0)],
];
const ON_BACK = [                                                 // seconds on the floor
  [0, pose(15, -1.35, 26, -40, 18, -46, 1.7, .3, -1.5, .3, .15)],
  [.16, pose(12, -1.5, 38, -22, 32, -28, 2.4, .1, .5, .1, .1)],
  [.34, pose(12, -1.52, 46, 0, 41, 0, 2.7, .1, .25, .1, .1)],
  [.8, pose(12, -1.5, 46, 0, 41, 0, 2.7, .1, .25, .1, .1)],
  [1.02, pose(14, -.15, 33, 0, 25, 0, -.7, .1, .5, .6)],          // sits up
  [1.18, CROUCH], [1.35, STAND],
];
const ON_FACE = [
  [0, pose(15, 1.35, -26, -36, -20, -44, 2.4, .2, 2.0, .2, .2)],
  [.16, pose(12, 1.5, -38, -18, -33, -26, 2.5, .1, 2.2, .1, .1)],
  [.34, pose(12, 1.53, -46, 0, -41, 0, 2.9, .1, 2.8, .1, .1)],
  [.8, pose(12, 1.5, -46, 0, -41, 0, 2.8, .2, 2.7, .2, .1)],
  [1.02, pose(24, 1.0, -32, 0, -26, 0, 1.0, .1, 1.05, .1, .5)],   // pushes up
  [1.18, CROUCH], [1.35, STAND],
];
const LANDED = pose(27, .42, 15, 0, -15, 0, 1.5, .3, -1.3, .3);
const SLAM = [
  [0, STAND], [.14, pose(52, -.25, -8, 0, 12, 0, 2.6, .3, 3.0, .2)],
  [.26, pose(33, .75, 13, 0, -14, 0, .8, .1, .7, .1)], [.42, pose(34, .7, 13, 0, -14, 0, .8, .1, .7, .1)], [.6, STAND],
];

export class LilMe {
  constructor(art) {
    this.art = art; this.phase = 0; this.t = 0; this.squash = 0; this.squashV = 0; this.flip = null; this.rot = 0; this.pivot = 0;
    this.sway = 0; this.swayV = 0; this.sag = 0; this.sagV = 0; this.fly = 0; this.stick = 0; this.slam = 0; this.cheer = 0;
    this.bag = { x: 0, y: 0, vx: 0, vy: 0 };           // loose cloth, on a spring
    this.p = null; this.grip = null; this.air = false;
  }
  hitBuzzer() { this.slam = .6; this.cheer = 2; }
  onFace(s) { return s.falls % 2 === 0; }               // takes turns
  speed(s) { return abs(s.ride ? s.v : s.vx); }
  stride(v) { const k = min(1, v / 880); return { A: 13 + 27 * k, duty: .62 - .32 * k }; }

  pose(s) {
    const v = this.speed(s), k = min(1, v / 880), t = this.t;
    if (s.fall === 1) {                                 // coming off the wall, flailing
      const f = this.onFace(s) ? 1 : -1, u = min(1, s.t / s.air), w = 1 - u * .5;
      return pose(46 - 26 * u, f * (.1 + 1.1 * u), f * -(6 + 14 * u) + 12 * sin(t * 17) * w, -12 - 30 * u, f * -(2 + 12 * u) - 12 * sin(t * 17) * w, -18 - 26 * u,
        2.2 + sin(t * 19), .4, -2.2 + cos(t * 19), .4, .3);
    }
    if (s.fall === 2) {
      if (s.t < 1.35) return act(s.t, this.onFace(s) ? ON_FACE : ON_BACK);
      const b = sin(s.t * 19), u = sin(PI * clamp((s.t - 1.35) / .85, 0, 1)) ** .4;      // dusts himself off, one side then the other
      return pose(48 - 4 * u, .3 * u, -11, 0, 12, 0, .35 + .4 * max(0, b) * u, .3 + .3 * u, .1 + .45 * max(0, -b) * u, .3 + .3 * u, 1 - .8 * u);
    }
    if (s.hold === 1) return s.t < 0 ? { ...PULL_UP[0][1], f1x: 8 + 4 * sin(t * 14), f2x: 3 - 4 * sin(t * 14) } : act(s.t, PULL_UP);
    if (s.hold === 2) return s.to > s.rung ? act(s.t, HOP) : s.to < s.rung ? pose(60, 0, 8, -20, 2, -14, PI, 0, PI, 0) : { ...HOP[0][1], f1x: 3 - this.swayV * 5, f2x: -4 - this.swayV * 7 };
    if (s.hold === 3) {                                 // legs trail the swing, then whip through
      const w = clamp((swingAt(min(1, s.t + .02)) - swingAt(max(0, s.t - .02))) * 6, -1, 1), q = swingAt(s.t), up = max(0, w) * max(0, q + .3);
      return pose(60, .22 * w, 2 - 20 * w + 34 * up, -7 - 10 * abs(w) - 20 * up, -4 - 23 * w + 34 * up, -4 - 8 * abs(w) - 14 * up, PI, 0, PI, 0, .2);
    }
    if (!s.ground && !s.ride) {
      if (this.flip) return pose(44, .35, 14, -26, 5, -20, 1.3, 1.2, .9, 1.4);   // tucked
      if (this.fly > 0) { const u = 1 - this.fly / .75; return act(u, [[0, pose(50, -.3, 26, -18, 20, -12, 2.9, .1, 2.7, .1)], [.4, pose(50, .15, 18, -26, -12, -14, 1.9, .3, -1.6, .3)], [1, pose(48, .1, 13, -8, -8, -4, 1.7, .3, -1.9, .3)]]); }
      if (s.wall && s.wallT > 0) return pose(45, -.12, 13, -20, 12, -2, 2.3, .3, 1.5, .4);
      const f = clamp((s.vy + 200) / 700, 0, 1);        // 0 rising, 1 falling
      return pose(49, .16 * k + .05 - .1 * f, 17 - 8 * f, -24 + 14 * f, -19 + 9 * f, -8 + 4 * f,
        1.9 + .7 * f + .15 * sin(t * 22) * f, .5, -1.1 - 1.4 * f + .15 * cos(t * 22) * f, .3);
    }
    if (s.slide) return pose(17, -.55, 40, -2, 27, -7, -1, .2, 1, .4);
    if (s.skid) return pose(35, .5, -34, 0, -14, 0, 1.9, .3, -1.2, .2);
    if (this.slam > 0) return act(.6 - this.slam, SLAM);
    if (this.stick > 0 && v < 260) return LANDED;
    if (s.brake) { const q = min(1, v / 300); return pose(48 - 9 * q, -.3 * q, 10 + 16 * q, 0, -8 + 14 * q, 0, .3 + 1.1 * q, .4, -.3 - .9 * q, .4); }
    if (v < 12) {
      const b = sin(t * 2.4);
      if (this.cheer > 0) { const j = abs(sin(t * 9)); return pose(46 + 6 * j, .02, -11, -9 * j, 12, -9 * j, 2.6 + .3 * sin(t * 18), .2, -2.6 + .3 * sin(t * 18), .2, -1); }
      return { ...STAND, hip: 48 + b * .6, a1: .3 + b * .03, a2: -.3 - b * .03 };
    }
    // Run: each foot is on the floor for `duty` of the cycle. Under half means both feet leave the ground.
    const { A, duty } = this.stride(v), lift = 8 + 26 * k, w = 2 * PI * this.phase, amp = .45 + .95 * k;
    const foot = q => {
      q -= Math.floor(q);
      if (q < duty) return [A * (1 - 2 * q / duty), 0];
      const u = (q - duty) / (1 - duty);
      return [-A + 2 * A * u * u * (3 - 2 * u), -lift * sin(PI * u ** .7)];   // heel kicks up behind, knee drives through
    };
    const f1 = foot(this.phase), f2 = foot(this.phase + .5), bob = cos(2 * (w - PI * duty));    // lowest mid-step, highest mid-flight
    if (s.h > 0) {                                      // sheer wall: big driving steps, reaching hand over hand
      const u = clamp(s.h / 55, 0, 1), r = cos(w);
      return pose(46 + 5 * r * r, .28 - .2 * u, 13 + 5 * r, -14 - 20 * r, 13 - 5 * r, -14 + 20 * r, 2.35 - .65 * r, .5 + .4 * r, 2.35 + .65 * r, .5 - .4 * r, .2);
    }
    return pose(47 - 3 * k - bob * 4.5 * k, .06 + .4 * k, ...f1, ...f2, cos(w) * amp + .15, .4 + 1.3 * k, -cos(w) * amp + .15, .4 + 1.3 * k);
  }

  update(s, dt) {
    this.t += dt; this.face = s.wall && s.wallT > 0 && !s.ground ? s.wall : s.face;
    const v = this.speed(s), { A, duty } = this.stride(v), up = !s.ground && !s.ride && !s.hold;
    if ((s.ground && !s.brake && !s.skid) || s.ride) this.phase += v * dt * duty / (2 * A);
    for (const k of ['fly', 'stick', 'slam', 'cheer']) this[k] = max(0, this[k] - dt);
    if (v > 60) this.cheer = 0;
    const spin = (to, len, from = 0) => { this.flip = { from, to, t: 0, len }; };
    switch (s.event) {
      case 'land': this.squashV = -7; break;
      case 'splat': this.squashV = -9; break;
      case 'jump': this.squashV = 5; if (v > 700) spin(s.face * 2 * PI, .6); break;                    // full speed: somersault
      case 'walljump': this.squashV = 5; spin(s.face * 2 * PI, .42); break;
      case 'backflip': spin(-s.face * 2 * PI, .62, this.rot); break;
      case 'throw': spin(-s.face * (s.v0 > 850 ? 4 : 2) * PI, s.air * .86, this.rot); break;           // fastest one is a double
      case 'tumble': if (this.onFace(s)) spin(-s.face * 2 * PI, s.air, this.rot); break;
      case 'lache': this.fly = .75; break;
      case 'catch': this.swayV = -s.swing * .011; this.sagV = 90; break;
      case 'grab': this.sagV = 110; break;
      case 'clank': this.sagV = 95; this.swayV += s.face * .9; break;
    }
    if (this.air && s.ground && !s.fall && (this.fly > 0 || this.threw)) this.stick = .4;               // sticks the landing
    this.threw = s.event === 'throw' || (this.threw && up); this.air = up; if (!up) this.fly = 0;
    this.swayV += (-60 * this.sway - 3.5 * this.swayV) * dt; this.sway += this.swayV * dt;
    this.sagV += (-420 * this.sag - 20 * this.sagV) * dt; this.sag += this.sagV * dt; if (!s.hold) this.sag = this.sagV = 0;

    this.pivot = s.hold > 1 ? HANG + (s.bar + HANG - s.y) * -1 : s.ground || s.ride ? 0 : this.flip || s.fall || this.fly || this.pivot > 60 ? 50 : this.pivot;
    if (this.flip && (s.ground || s.ride || s.hold || (this.flip.t += dt / this.flip.len) >= 1)) { this.flip = null; this.rot %= 2 * PI; if (abs(this.rot) > PI) this.rot -= sign(this.rot) * 2 * PI; if (s.fall) this.rot = 0; }
    if (this.flip) { const q = this.flip.t; this.rot = this.flip.from + (this.flip.to - this.flip.from) * (q * .5 + q * q * (3 - 2 * q) * .5); }
    else if (s.hold === 2) this.rot = this.sway - (s.to > s.rung ? s.face * .2 * sin(2 * PI * min(1, s.t * 1.15)) : 0);
    else if (s.hold === 3) { this.rot = -s.face * swingAt(s.t); this.sway = this.swayV = 0; }
    else this.rot += ((s.hold ? 0 : s.ride ? -s.kd * tilt(s) : s.ground ? Math.atan(s.slope) * .25 : 0) - this.rot) * (1 - Math.exp(-dt * (s.ride ? 45 : this.fly ? 5 : s.fall ? 9 : 14)));

    this.squashV += (-420 * this.squash - 22 * this.squashV) * dt; this.squash += this.squashV * dt;
    const b = this.bag, sw = s.hold === 3 ? this.p?.f1x * .3 || 0 : 0, tx = clamp(-v * sign(s.vx || 1) * this.face * .013 + sw, -9, 9), ty = clamp(-(s.ride ? 0 : s.vy) * .012, -9, 7);
    b.vx += ((tx - b.x) * 260 - b.vx * 13) * dt; b.x += b.vx * dt;
    b.vy += ((ty - b.y) * 260 - b.vy * 13) * dt; b.y += b.vy * dt;
    const to = this.pose(s), q = 1 - Math.exp(-dt * (s.hold || s.fall || this.fly || this.slam ? 26 : this.stick ? 20 : 45));
    if (!this.p) this.p = to; else for (const k in to) this.p[k] += (to[k] - this.p[k]) * q;
    this.slope = s.ground ? s.slope * this.face : 0;
    // what his hands are holding, seen from his feet
    this.grip = s.hold > 1 ? [[8, s.bar - s.y], [-8, s.bar - s.y]]
      : s.hold === 1 && s.t < .62 ? [[(s.lx - s.x) * s.face + 5, s.ly - s.y - 1], s.t < -.16 ? null : [(s.lx - s.x) * s.face + 1, s.ly - s.y - 1]] : null;
    this.dizzy = s.fall === 2 && s.t < .95;
  }

  draw(c, x, y) {
    const p = this.p, slope = this.slope, right = this.face > 0;
    c.save(); c.translate(x, y);
    c.translate(0, -this.pivot); c.rotate(this.rot); c.translate(0, this.pivot + this.sag);
    c.scale(this.face, 1); c.scale(1 - this.squash * .7, 1 + this.squash);
    c.lineJoin = c.lineCap = 'round';
    const hy = -p.hip, foot = (fx, fy) => ({ x: fx, y: fy + clamp(fx * slope, -16, 16) - 5 });
    const f1 = foot(p.f1x, p.f1y), f2 = foot(p.f2x, p.f2y), g = this.grip;
    // The pants aren't symmetrical: turtle on his left leg, red trim on his right. Whichever faces you is in front.
    this.upper(c, hy, p, () => this.arm(c, 8, p.a1, p.e1, this.reach(p, g?.[0], 8)));
    this.shoe(c, f2, p.f2x, p.f2y); this.leg(c, 3, hy, f2, right);
    this.gusset(c, hy, f1, f2);
    this.shoe(c, f1, p.f1x, p.f1y); this.leg(c, -3, hy, f1, !right);
    this.upper(c, hy, p, () => { this.shirt(c); this.head(c); this.arm(c, -10, p.a2, p.e2, this.reach(p, g?.[1], -10)); });
    c.restore();
  }
  upper(c, hy, p, f) { c.save(); c.translate(0, hy); c.rotate(p.lean); f(); c.restore(); }
  // Where a gripped point is, from the shoulder. null if it's out of reach.
  reach(p, at, sx) {
    if (!at) return null;
    const dx = at[0], dy = at[1] - this.sag + p.hip, x = dx * cos(p.lean) + dy * sin(p.lean) - sx, y = -dx * sin(p.lean) + dy * cos(p.lean) + 26;
    return hypot(x, y) < 40 ? { x, y } : null;
  }
  head(c) {
    c.save(); c.translate(2, -31); c.rotate(-this.p.lean * this.p.nod + this.bag.y * .012);
    if (this.art.head) c.drawImage(this.art.head, -16, -31, 32, 34);
    if (this.dizzy) for (let i = 0; i < 3; i++) {       // seeing stars
      const a = this.t * 6 + i * 2.1, x = 24 * cos(a), y = -18 + 9 * sin(a);
      c.strokeStyle = '#e0a800'; c.lineWidth = 2; c.beginPath();
      for (let k = 0; k < 3; k++) { const q = k * PI / 3 + a; c.moveTo(x - 4 * cos(q), y - 4 * sin(q)); c.lineTo(x + 4 * cos(q), y + 4 * sin(q)); } c.stroke();
    }
    c.restore();
  }
  shirt(c) {
    const b = this.bag.x * .35;
    c.beginPath(); c.moveTo(-9, -31); c.quadraticCurveTo(0, -27, 8, -31); c.lineTo(13, -26);
    c.quadraticCurveTo(12, -12, 13 + b * .3, 3); c.quadraticCurveTo(0, 6, -13 + b, 3);
    c.quadraticCurveTo(-11, -14, -13, -26); c.closePath(); c.fillStyle = INK; c.fill();
    if (this.art.skull) c.drawImage(this.art.skull, -6, -27, 18, 25);
  }
  arm(c, x, a, e, hold) {
    const y = -26; let L = 13;
    if (hold) {                                         // bend the elbow so the hand lands exactly on it
      const d = max(4, hypot(hold.x, hold.y)); L = max(13, d / 2 + .01);
      const h = Math.acos(d / (2 * L)); a = Math.atan2(hold.x, hold.y) - h; e = 2 * h;
    }
    const ex = x + sin(a) * L, ey = y + cos(a) * L, hx = ex + sin(a + e) * L, hyy = ey + cos(a + e) * L;
    const l = (w, col, ...pts) => { c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    l(6.5, INK, [ex, ey], [hx, hyy]); l(3.6, PAPER, [ex, ey], [hx, hyy]);
    l(9.5, EDGE, [x, y + 1], [ex, ey]); l(8, INK, [x, y + 1], [ex, ey]);
  }
  shoe(c, f, fx, fy) {                                  // toe points down behind him, up in front
    const up = clamp(-fy / 26, 0, 1);
    c.save(); c.translate(f.x, f.y); c.rotate(up * (fx < 8 ? 1.05 : -.35)); c.translate(-f.x, -f.y);
    c.beginPath(); c.moveTo(f.x - 5, f.y - 3); c.lineTo(f.x - 6, f.y + 5); c.lineTo(f.x + 12, f.y + 5);
    c.quadraticCurveTo(f.x + 12, f.y - 1, f.x + 4, f.y - 3); c.closePath();
    c.fillStyle = PAPER; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore();
  }
  knee(hx, hy, f) {                                     // two-bone leg, knee forward
    const L = 25, dx = f.x - hx, dy = f.y - hy, d = min(2 * L - .1, hypot(dx, dy) || 1), h = Math.sqrt(L * L - d * d / 4);
    return { x: hx + dx / 2 + dy / d * h * .8, y: hy + dy / 2 - dx / d * h * .8 };
  }
  gusset(c, hy, f1, f2) {                               // the low harem crotch
    const k1 = this.knee(0, hy, f1), k2 = this.knee(0, hy, f2), b = this.bag;
    c.beginPath(); c.moveTo(-13, hy); c.lineTo(13, hy); c.lineTo(max(k1.x, k2.x), max(k1.y, k2.y) + 3);
    c.quadraticCurveTo((f1.x + f2.x) / 2 + b.x, (f1.y + f2.y) / 2 - 6 + b.y, min(k1.x, k2.x), max(k1.y, k2.y) + 3);
    c.closePath(); c.fillStyle = INK; c.fill();
  }
  leg(c, hx, hy, f, turtle) {
    const k = this.knee(hx, hy, f), b = this.bag, a = { x: f.x, y: f.y - 5 };
    const dx = a.x - hx, dy = a.y - hy, d = hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d, w = 27 + abs(b.y) * .8;
    const front = [k.x + nx * w * .8 + b.x * .5, k.y + ny * w * .8 + b.y + 6], back = [k.x - nx * w + b.x * 1.4, k.y - ny * w + b.y + 9];
    const cloth = new Path2D(); cloth.moveTo(hx + nx * 11, hy - 1); cloth.quadraticCurveTo(...front, a.x + nx * 5, a.y + ny * 5);
    cloth.lineTo(a.x - nx * 5, a.y - ny * 5); cloth.quadraticCurveTo(...back, hx - nx * 10, hy - 1); cloth.closePath();
    c.fillStyle = INK; c.fill(cloth);
    c.save(); c.clip(cloth); c.translate(hx, hy); c.rotate(Math.atan2(-dx, dy));
    if (turtle) { if (this.art.turtle) c.drawImage(this.art.turtle, -17 + b.x * .4, 2, 36, 46); }
    else {                                              // woven red trim over a slanted pocket
      c.strokeStyle = '#555'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-15, 15); c.quadraticCurveTo(-3, 30, 7, 9); c.stroke();
      c.rotate(-.22); c.fillStyle = '#d23a35'; c.fillRect(-18, 3, 25, 9);
      c.fillStyle = '#7d1717'; for (const [x, wd] of [[-14, 1], [-11, 2], [-7, 1], [-4, 1], [-1, 3], [4, 1]]) c.fillRect(x, 3, wd, 9);
      c.fillStyle = '#f08a78'; c.fillRect(-18, 5, 25, .9); c.fillRect(-18, 9, 25, .9);
    }
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = EDGE; c.stroke(cloth);
    c.beginPath(); c.moveTo(a.x + nx * 5, a.y + ny * 5); c.lineTo(a.x - nx * 5, a.y - ny * 5); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  }
}
