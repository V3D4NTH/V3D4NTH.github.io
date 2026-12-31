// Lil me. A little skeleton posed in code, wearing drawings from art/.
// Swap any file in art/ for your own drawing (png is fine, just change the name here).
const ART = { head: 'art/head.svg', skull: 'art/skull.svg', turtle: 'art/turtle.svg' };
const INK = '#1b1b1b', PAPER = '#fffdf6', CREAM = '#eadfb8';
const { sin, cos, PI, abs, min, max, hypot } = Math;
const clamp = (v, a, b) => max(a, min(b, v));

export function loadArt(base = import.meta.url) {
  return Promise.all(Object.entries(ART).map(([k, src]) => new Promise(ok => {
    const im = new Image(); im.onload = () => ok([k, im]); im.onerror = () => ok([k, null]); im.src = new URL(src, base);
  }))).then(Object.fromEntries);
}

export class LilMe {
  constructor(art) {
    this.art = art; this.phase = 0; this.t = 0; this.squash = 0; this.squashV = 0; this.spin = 0;
    this.bag = { x: 0, y: 0, vx: 0, vy: 0 };           // loose cloth, on a spring
    this.p = null;
  }
  pose(s) {
    const v = abs(s.vx), k = min(1, v / 540), t = this.t;
    if (!s.ground) {
      if (s.wall && s.wallT > 0) return { hip: 45, lean: -.12, f1x: 13, f1y: -20, f2x: 12, f2y: -2, a1: 2.3, e1: .3, a2: 1.5, e2: .4 };
      const f = clamp((s.vy + 200) / 700, 0, 1);        // 0 rising, 1 falling
      return { hip: 49, lean: .12 * k + .05 - .1 * f, f1x: 15 - 6 * f, f1y: -22 + 12 * f, f2x: -15 + 5 * f, f2y: -6 + 2 * f,
        a1: 1.9 + .7 * f + .15 * sin(t * 22) * f, e1: .5, a2: -1.1 - 1.4 * f + .15 * cos(t * 22) * f, e2: .3 };
    }
    if (s.slide) return { hip: 17, lean: -.55, f1x: 40, f1y: -2, f2x: 27, f2y: -7, a1: -1.0, e1: .2, a2: 1.0, e2: .4 };
    if (s.skid) return { hip: 41, lean: .38, f1x: -24, f1y: 0, f2x: -9, f2y: 0, a1: 1.7, e1: .3, a2: -.9, e2: .2 };
    if (v < 12) { const b = sin(t * 2.4); return { hip: 48 + b * .6, lean: .02, f1x: -9, f1y: 0, f2x: 10, f2y: 0, a1: .3 + b * .03, e1: .3, a2: -.3 - b * .03, e2: .35 }; }
    const A = 12 + 23 * k, lift = 5 + 15 * k, a = this.phase, b = a + PI;
    return { hip: 46 + 3 * k * abs(sin(a)), lean: .06 + .26 * k,
      f1x: cos(a) * A - 3 * k, f1y: min(0, sin(a)) * lift, f2x: cos(b) * A - 3 * k, f2y: min(0, sin(b)) * lift,
      a1: -cos(a) * (.4 + .8 * k), e1: .4 + 1.1 * k, a2: cos(a) * (.4 + .8 * k), e2: .4 + 1.1 * k };
  }
  update(s, dt) {
    this.t += dt; this.face = s.wall && s.wallT > 0 && !s.ground ? s.wall : s.face;
    const v = abs(s.vx), A = 12 + 23 * min(1, v / 540);
    if (s.ground) this.phase += v * dt * PI / (2 * A);
    if (s.event === 'land') this.squashV = -7;
    if (s.event === 'jump') this.squashV = 5;
    if (s.event === 'walljump') { this.squashV = 5; this.spin = 1; }
    this.spin = s.ground ? 0 : max(0, this.spin - dt / .42);
    this.squashV += (-420 * this.squash - 22 * this.squashV) * dt; this.squash += this.squashV * dt;
    const b = this.bag, tx = clamp(-s.vx * this.face * .014, -8, 8), ty = clamp(-s.vy * .012, -9, 7);
    b.vx += ((tx - b.x) * 260 - b.vx * 13) * dt; b.x += b.vx * dt;
    b.vy += ((ty - b.y) * 260 - b.vy * 13) * dt; b.y += b.vy * dt;
    const to = this.pose(s), q = 1 - Math.exp(-dt * 38);
    if (!this.p) this.p = to; else for (const k in to) this.p[k] += (to[k] - this.p[k]) * q;
    this.slope = s.ground ? s.slope * this.face : 0;
  }
  // origin = the point on the floor between his feet
  draw(c, x, y) {
    const p = this.p, near = 5, far = -5, slope = this.slope;
    c.save(); c.translate(x, y); c.scale(this.face, 1);
    c.scale(1 - this.squash * .7, 1 + this.squash);
    if (this.spin) { c.translate(0, -50); c.rotate((1 - this.spin) * 2 * PI); c.translate(0, 50); }
    c.lineJoin = c.lineCap = 'round';
    const hy = -p.hip, foot = (fx, fy) => ({ x: fx, y: fy + clamp(fx * slope, -16, 16) - 5 });
    const f1 = foot(p.f1x, p.f1y), f2 = foot(p.f2x, p.f2y);
    this.upper(c, hy, p, () => this.arm(c, 8, p.a1, p.e1));
    this.shoe(c, f2); this.leg(c, far, hy, f2, false);
    this.gusset(c, hy, f1, f2);
    this.shoe(c, f1); this.leg(c, near - 6, hy, f1, true);
    this.upper(c, hy, p, () => { this.shirt(c); this.head(c); this.arm(c, -10, p.a2, p.e2); });
    c.restore();
  }
  upper(c, hy, p, f) { c.save(); c.translate(0, hy); c.rotate(p.lean); f(); c.restore(); }
  head(c) {
    c.save(); c.translate(2, -31); c.rotate(-this.p.lean * .6 + this.bag.y * .012);
    if (this.art.head) c.drawImage(this.art.head, -16, -31, 32, 34); c.restore();
  }
  shirt(c) {
    const b = this.bag.x * .35;
    c.beginPath(); c.moveTo(-9, -31); c.quadraticCurveTo(0, -27, 8, -31); c.lineTo(13, -26);
    c.quadraticCurveTo(12, -12, 13 + b * .3, 3); c.quadraticCurveTo(0, 6, -13 + b, 3);
    c.quadraticCurveTo(-11, -14, -13, -26); c.closePath(); c.fillStyle = INK; c.fill();
    if (this.art.skull) c.drawImage(this.art.skull, -6, -27, 18, 25);
  }
  arm(c, x, a, e) {
    const y = -26, ex = x + sin(a) * 13, ey = y + cos(a) * 13, hx = ex + sin(a + e) * 13, hyy = ey + cos(a + e) * 13;
    const l = (w, col, ...pts) => { c.beginPath(); pts.forEach(q => c.lineTo(...q)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    l(6.5, INK, [ex, ey], [hx, hyy]); l(3.6, PAPER, [ex, ey], [hx, hyy]);
    l(9.5, '#777', [x, y + 1], [ex, ey]); l(8, INK, [x, y + 1], [ex, ey]);
  }
  shoe(c, f) {
    c.beginPath(); c.moveTo(f.x - 5, f.y - 3); c.lineTo(f.x - 6, f.y + 5); c.lineTo(f.x + 12, f.y + 5);
    c.quadraticCurveTo(f.x + 12, f.y - 1, f.x + 4, f.y - 3); c.closePath();
    c.fillStyle = PAPER; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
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
  leg(c, hx, hy, f, printed) {
    const k = this.knee(hx, hy, f), b = this.bag, a = { x: f.x, y: f.y - 5 };
    const dx = a.x - hx, dy = a.y - hy, d = hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d, w = 27 + abs(b.y) * .8;
    const front = [k.x + nx * w * .8 + b.x * .5, k.y + ny * w * .8 + b.y + 6], back = [k.x - nx * w + b.x * 1.4, k.y - ny * w + b.y + 9];
    c.beginPath(); c.moveTo(hx + nx * 11, hy - 1); c.quadraticCurveTo(...front, a.x + nx * 5, a.y + ny * 5);
    c.lineTo(a.x - nx * 5, a.y - ny * 5); c.quadraticCurveTo(...back, hx - nx * 10, hy - 1); c.closePath();
    c.fillStyle = INK; c.fill();
    c.save(); c.clip(); c.translate(hx, hy); c.rotate(Math.atan2(-dx, dy));
    if (printed && this.art.turtle) c.drawImage(this.art.turtle, -17 + b.x * .4, 2, 36, 46);
    if (!printed) { c.rotate(.2); c.fillStyle = '#c62f2f'; c.fillRect(1, 6, 14, 6); c.fillStyle = '#6d1616'; for (let i = 0; i < 4; i++) c.fillRect(3 + i * 3, 6, 1, 6); }
    c.restore();
    c.lineWidth = 1.2; c.strokeStyle = '#777'; c.stroke();
    c.beginPath(); c.moveTo(a.x + nx * 5, a.y + ny * 5); c.lineTo(a.x - nx * 5, a.y - ny * 5); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  }
}
