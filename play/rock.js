// Rock climbing. Every move says where both hands and both feet are, where his hips are and how far he leans;
// the drawing just joins the dots. [far, near] for hands and feet. The last move lets his feet go, and then he swings.
import { track } from './physics.js';

const ARMS = 52;                               // hands to hips, hanging
const PULL = 18, PUMP = 2.2, DRAG = 0.15;      // the swing: gravity, how much left/right helps, air
const ENOUGH = 0.95;                           // how big it has to be to make the lip. left, right, left does it
const { sin, cos, sqrt, max, min } = Math;
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const last = c => c.moves.length - 1;
export const swinging = (s, c) => c.kind === 'rock' && s.at === last(c) && s.to === s.at;
export const leaping = (s, c) => s.to > last(c);
export const bigEnough = s => sqrt(s.a * s.a + s.v * s.v / PULL) > ENOUGH;
export const onTime = s => s.v < 0 || s.a < -0.6 || s.a > 0.55;           // swinging out, or about to, or only just done it
const hanging = (c, a) => { const [x, y] = c.moves.at(-1).hands[0]; return [x + ARMS * sin(a), y + ARMS * cos(a)]; };

// a: angle he's hanging at, + is in under the roof. v: how fast that's changing
export function swing(s, dir, dt) {
  s.v += (-PULL * sin(s.a) + PUMP * dir * (s.v * dir > -0.4 ? 1 : 0.2) - DRAG * s.v) * dt; s.a += s.v * dt;
  if (s.a > 0.85) { s.a = 0.85; s.v = -Math.abs(s.v); }                    // kicks off the rock
  if (s.a < -1.25) { s.a = -1.25; s.v = max(0, s.v); }
  s.ready = onTime(s) && (s.ready || bigEnough(s));                        // once it's on, it's on for the whole swing
}
// What to do right now, a moment ahead so there's time to do it
export const cue = s => s.go || s.slip || s.reach ? null : s.ready && s.a < 0.35 ? 'jump!' : s.v - PULL * sin(s.a) * 0.15 < 0 ? '\u2190 swing left' : 'swing right \u2192';

// What to press to get a swing going and go. For mouse mode
export const pump = s => ({ l: s.v <= 0, r: s.v > 0, d: false, j: s.ready && s.v < 0 && !s.held });

// Everything about him right now, in level coordinates
export function rockPose(s, c) {
  if (leaping(s, c)) {
    const [x, y] = hanging(c, s.a), X = c.lip[0] - 15, Y = c.lip[1] + 63, grip = c.moves.at(-1).hands;     // out from under it, up, and back in on one hand
    return { hip: [x + (X - x) * track(s.t, [[0, 0], [.6, 1.25], [1, 1]]), y + (Y - y) * track(s.t, [[0, 0], [.1, -.06], [.72, 1.12], [1, 1]])],
      hands: s.t < .14 ? grip : [s.t > .56 ? c.lip : null, null] };
  }
  if (swinging(s, c)) {
    const hip = hanging(c, s.a), lag = max(-.7, min(.7, -s.v * .13)), foot = (q, l) => [hip[0] + l * sin(s.a + lag + q), hip[1] + l * cos(s.a + lag + q)];
    const t = .5 - s.a - lag, J = c.moves.at(-1).hands[0], r = s.reach, kick = r ? .5 * sin(r * 20) * (1 - r) : s.slip ? .25 * sin(s.a * 9) : 0;
    const out = track(r, [[0, 0], [.3, 1], [.42, 1], [.62, 0]]);            // goes for the lip, comes up short, grabs the last one again
    const chest = mix(hip, J, .5), far = Math.hypot(c.lip[0] - chest[0], c.lip[1] - chest[1]);
    return { hip, lean: -s.a, hands: [J, s.slip ? null : mix(J, mix(chest, c.lip, 40 / far), out)], feet: [foot(.1 + kick, 45), foot(-.1 - kick, 48)], toes: [t, t] };
  }
  const A = c.moves[min(s.at, s.to)], B = c.moves[max(s.at, s.to)], u = s.to === s.at ? 0 : s.to > s.at ? s.t : 1 - s.t;
  const k = (a, b) => track(u, [[a, 0], [b, 1]]), body = k(.2, .85), lean = A.lean + (B.lean - A.lean) * body;
  const away = [-cos(lean), -sin(lean)];                                   // off the rock
  const go = (a, b, q, far) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), o = 4 * q * (1 - q) * min(far, d * .4), p = mix(a, b, q); return [p[0] + away[0] * o, p[1] + away[1] * o]; };
  const w = B.late ? .3 : 0, kf = [k(w, w + .4), k(w + .22, w + .62)], kh = B.lunge ? k(.62, .8) : k(.46, .92), dip = B.lunge ? track(u, [[0, 0], [.5, 6], [.72, -4], [1, 0]]) : 0;
  const hip = mix(A.hip, B.hip, B.lunge ? k(.45, .78) : body), toes = [0, 1].map(n => A.toes[n] + (B.toes[n] - A.toes[n]) * kf[n]);
  const feet = [0, 1].map(n => {                                           // the hold's under his toes, so find his ankle
    const p = go(A.feet[n], B.feet[n], kf[n], 3), r = toes[n]; return [p[0] - 11 * cos(r) + 4 * sin(r), p[1] - 11 * sin(r) - 4 * cos(r)];
  });
  return { hip: [hip[0] + away[0] * dip * 1.5, hip[1] + dip], lean, toes, feet, hands: [0, 1].map(n => go(A.hands[n], B.hands[n], kh, 13)) };
}
