// Draws the notebook, the level and the doors. Nothing in here affects movement.
const INK = '#1b1b1b', PAPER = '#fffdf6';
export const DOOR = { w: 74, h: 124 };
// A point on a door as it swings on its left edge towards you. u: across, v: down
export function onDoor(d, u, v) {
  const a = d.open * 1.95, cs = Math.cos(a), sn = Math.sin(a);
  return [d.x - DOOR.w / 2 + DOOR.w * u * cs, d.y - DOOR.h - 9 * sn * u + v * (DOOR.h + 24 * sn * u)];
}
export const KNOB = [.85, .54];

let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
function sketch(path, pts, amp = 2.2) {                // a wobbly hand-drawn line
  pts.forEach(([x, y], i) => {
    if (!i) return path.moveTo(x + rnd() * amp, y + rnd() * amp);
    const [px, py] = pts[i - 1], n = Math.max(1, Math.round(Math.hypot(x - px, y - py) / 45));
    for (let k = 1; k <= n; k++) path.lineTo(px + (x - px) * k / n + rnd() * amp, py + (y - py) * k / n + rnd() * amp);
  });
}
export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

// Three takes of a drawing, for things that aren't the level. build gets draw(points, fill, line width)
export const boil = build => [0, 1, 2].map(n => { seed = 41 + n * 7; const ops = []; build((pts, fill, w) => { const p = new Path2D(); sketch(p, pts); ops.push([p, fill, w]); }); return ops; });
let pen = INK;
export function paint(c, takes, st, fill) {
  c.lineCap = c.lineJoin = 'round';
  for (const [p, f, w] of takes[st.still ? 0 : Math.floor(st.t * 5) % 3]) { if (f) { c.fillStyle = fill || f; c.fill(p); } if (w) { c.strokeStyle = pen; c.lineWidth = w; c.stroke(p); } }
}

// A long drawing cut into strips, so only the bit on screen gets drawn
const STRIP = 300;
class Strips {
  all = new Map(); at = null; was = null;
  moveTo(x, y) { this.at = [x, y]; this.was = null; }
  lineTo(x, y) {
    const n = Math.floor((this.at[0] + x) / 2 / STRIP); let p = this.all.get(n); if (!p) this.all.set(n, p = new Path2D());
    if (n !== this.was) p.moveTo(...this.at); p.lineTo(x, y); this.at = [x, y]; this.was = n;
  }
  stroke(c, view) { for (let n = Math.floor(view.x / STRIP) - 1; n <= (view.x + view.w) / STRIP + 1; n++) { const p = this.all.get(n); if (p) c.stroke(p); } }
}

export function makeWorld(L) {
  const INK = pen = L.ink || '#1b1b1b', PAPER = L.paper || '#fffdf6';
  const frames = [0, 1, 2].map(n => {                  // three takes of every line, so it "boils"
    seed = 99 + n * 7; const ink = new Strips(), thin = new Strips(), steps = new Path2D();
    sketch(ink, L.ground); const [ex, ey] = L.ground.at(-1); sketch(ink, [[ex, ey], [ex - 14, ey + 260], [ex + 6, ey + 900]]);
    seed = 200 + n * 13;
    for (const k of L.curves) {                         // warped walls
      const p = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * (k.max || Math.PI / 2); p.push([k.x + k.dir * k.r * Math.sin(a), k.y - k.r + k.r * Math.cos(a)]); }
      if (k.outline) p.push(...k.outline);
      sketch(ink, p, 1.4);
    }
    for (const r of L.rocks || []) { sketch(ink, r, 2.5); for (let i = 1; i < r.length - 2; i++) { const [x, y] = r[i]; sketch(thin, [[x + 16, y + 6], [x + 34, y - 8 + rnd() * 20], [x + 50, y + 12]], 5); } }
    for (const k of L.climbs || []) if (k.kind === 'ladder' && !k.dive) {          // leaning on a shelf
      for (const m of [-1, 1]) sketch(steps, [[k.x + m * 19, k.y], [k.x + m * 19, k.top - 26]], 1.2);
      for (let y = k.y - 24; y > k.top - 20; y -= 24) sketch(steps, [[k.x - 19, y], [k.x + 19, y]], 1);
    } else if (k.kind === 'ladder') {
      for (const m of [-1, 1]) { sketch(steps, [[k.x + m * 27, k.y], [k.x + m * 17, k.top]], 1.2); sketch(thin, [[k.x + m * 40, k.y - 8], [k.x + m * 17, k.top]], 1.2); }
      for (let y = k.y - 24; y > k.top + 6; y -= 24) { const w = 17 + 10 * (y - k.top) / (k.y - k.top); sketch(steps, [[k.x - w, y], [k.x + w, y]], 1); }
      sketch(steps, box(k.x - 21, k.top, 42, 7), 1);
    }
    seed = 5;
    for (const k of L.curves) for (let i = 1; i < 14; i++) { const a = i / 14 * (k.max || Math.PI / 2), sn = Math.sin(a), cs = Math.cos(a); thin.moveTo(k.x + k.dir * (k.r + 7) * sn, k.y - k.r + (k.r + 7) * cs); thin.lineTo(k.x + k.dir * ((k.r + 21) * sn + 5), k.y - k.r + (k.r + 21) * cs); }
    if (!L.floor) for (let i = 1; i < L.ground.length; i++) {        // hatching under the floor
      const [ax, ay] = L.ground[i - 1], [bx, by] = L.ground[i];
      for (let x = ax + 20; x < bx; x += 46) { if (L.curves.some(k => (x - k.x) * k.dir > 0 && (x - k.x) * k.dir < k.r + 150)) continue; const y = ay + (by - ay) * (x - ax) / (bx - ax); thin.moveTo(x, y + 7); thin.lineTo(x - 9 + rnd() * 6, y + 20 + rnd() * 8); }
    }
    seed = 300 + n * 11;
    for (const r of L.solids) if (!r.hidden && !r.slab) { sketch(ink, box(r.x, r.y, r.w, r.h)); for (let y = r.y + 24; y < r.y + r.h; y += 26) sketch(thin, [[r.x + 4, y], [r.x + Math.min(r.w - 4, 34), y - 14]], 3); }
    for (const p of L.platforms) if (!p.hidden) sketch(ink, [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w - 10, p.y + 12], [p.x + 10, p.y + 12], [p.x, p.y]]);
    const b = L.ladder, hi = b?.rungs.at(-1) - 45, lo = b?.rungs[0] + 45;
    if (b) for (const m of [-1, 1]) {                         // salmon ladder: two posts with hooks
      sketch(ink, [[b.x + m * 68, lo], [b.x + m * 68, hi]], 1.5);
    }
    const doors = L.doors.map(d => { const q = new Path2D(); sketch(q, box(d.x - DOOR.w / 2, d.y - DOOR.h, DOOR.w, DOOR.h)); return q; });
    const mast = new Path2D(), p = L.pole;
    if (p?.mast) {                                       // what the pole and the rope hang off
      const [x, y] = p.mast, t = p.top - 34, e = p.rope + 34;
      sketch(mast, [[x - 9, y], [x - 9, t], [e, t], [e, t + 18], [x + 9, t + 18], [x + 9, y + 2]], 1.6);
      sketch(mast, [[x + 9, t + 84], [x + 76, t + 18]], 1.4); sketch(mast, [[x + 9, t + 102], [x + 94, t + 18]], 1.4);
      for (const q of [p.x, p.rope]) sketch(mast, box(q - 11, t + 18, 22, 9), 1);
    }
    const hooks = new Path2D(); if (b) for (const m of [-1, 1]) for (const y of b.rungs) sketch(hooks, [[b.x + m * 68, y + 12], [b.x + m * 54, y + 4], [b.x + m * 48, y - 7]], 1);
    return { ink, thin, steps, doors, mast, hooks };
  });

  const arrow = boil(d => { d([[-17, -9], [7, -9], [7, 10]], null, 3.5); d([[-1, 3], [7, 11], [15, 3]], null, 3.5); });      // along, then down
  return function draw(c, view, st, drawFists, drawMe) {
    const f = frames[st.still ? 0 : Math.floor(st.t * 5) % 3];
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = PAPER; c.fillRect(view.x, view.y, view.w, view.h);
    if (!L.paper) {
    c.strokeStyle = '#c9dcec'; c.lineWidth = 1.2; c.beginPath();
    for (let y = Math.ceil(view.y / 32) * 32; y < view.y + view.h; y += 32) { c.moveTo(view.x, y); c.lineTo(view.x + view.w, y); }
    c.stroke();
    c.strokeStyle = '#eba9a9'; c.beginPath(); c.moveTo(70, view.y); c.lineTo(70, view.y + view.h); c.stroke();
    }
    L.behind?.(c, st);

    for (const r of L.rocks || []) { c.fillStyle = '#ece4d4'; c.beginPath(); r.forEach(p => c.lineTo(...p)); c.lineTo(r.at(-1)[0], r[0][1]); c.fill(); }
    const pipe = (w, col, ...pts) => { c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const j = n => st.still ? 0 : Math.sin(n * 12.9 + Math.floor(st.t * 5) % 3 * 4.1) * 1.1;
    const panel = d => {                               // the door itself
      const a = d.open * 1.95, cs = Math.cos(a), sn = Math.sin(a), at = (u, v) => onDoor(d, u, v);
      const quad = (u0, v0, u1, v1) => { c.beginPath(); [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => { const [px, py] = at(u, v); c.lineTo(px + j(i + u0), py + j(i + 4 + v0)); }); c.closePath(); };
      quad(0, 0, 1, 1); c.fillStyle = d.color; c.fill(); c.fillStyle = `rgba(27,27,27,${.28 * Math.min(1, sn)})`; c.fill();
      c.strokeStyle = INK; c.lineWidth = st.near === d || st.hover === d ? 4.5 : 3; c.stroke();
      c.lineWidth = 1.5; quad(.2, .1, .8, .44); c.stroke(); quad(.2, .62, .8, .92); c.stroke();
      const [kx, ky] = at(...KNOB); c.fillStyle = INK; c.beginPath(); c.ellipse(kx, ky, Math.max(1.5, 4 * Math.abs(cs)), 4, 0, 0, 7); c.fill();
    };
    const seen = (x, r) => x + r > view.x && x - r < view.x + view.w;
    L.doors.forEach((d, i) => {
      if (!seen(d.x, 160)) return;
      const x = d.x - DOOR.w / 2, y = d.y - DOOR.h;
      c.fillStyle = '#c9bda6'; c.fillRect(x + 1, y + 1, DOOR.w - 2, DOOR.h - 2);
      c.strokeStyle = INK; c.lineWidth = 3; c.stroke(f.doors[i]);
      c.fillStyle = INK; c.textAlign = 'center'; c.font = `bold 26px "Times New Roman",serif`; c.fillText(d.label || d.id, d.x, y - 14);
      if (st.near === d && st.play && !st.act) { c.font = 'italic 18px "Times New Roman",serif'; c.fillText(st.touch ? 'tap the door' : 'press E', d.x, y - 42); }
      if (st.act?.d !== d || !st.act.inside) panel(d);
    });
    c.fillStyle = INK; c.strokeStyle = INK; c.textAlign = 'center'; c.lineWidth = 3;
    for (const s of L.signs) { c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - 46); c.rect(s.x - 30, s.y - 80, 60, 34); c.stroke(); c.save(); c.translate(s.x, s.y - 63); paint(c, arrow, st); c.restore(); }
    c.strokeStyle = INK; c.lineWidth = 3.2; f.ink.stroke(c, view); c.lineWidth = 1.5; f.thin.stroke(c, view);
    c.strokeStyle = '#d33'; c.lineWidth = 4.5; c.stroke(f.hooks); c.strokeStyle = INK;
    if (L.pole) for (const [w, col] of [[10, INK], [5, '#c3c8cf']]) pipe(w, col, [L.pole.x, L.pole.top], [L.pole.x, L.pole.href ? 1500 : L.ground[0][1]]);
    if (L.pole?.mast) {
      const { rope: x, top, mast: [mx, my] } = L.pole; strand(x, top - 7, 1500, 5);
      c.fillStyle = '#c99a63'; c.fillRect(mx - 9, top - 34, 18, my - top + 34); c.fillRect(mx - 9, top - 34, x + 43 - mx, 18);
      c.strokeStyle = INK; c.lineWidth = 3; c.stroke(f.mast);
    }
    function strand(x, top, y, swing) {                 // a rope
      const sway = Math.sin(st.t * 1.6) * swing, at = v => [x + sway * Math.max(0, (v - top) / (y - top)) ** 2, v], pts = []; for (let v = top; v < y; v += 40) pts.push(at(v)); pts.push(at(y));
      pipe(9, INK, ...pts); pipe(5, '#c9a56b', ...pts);
      c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); for (let v = Math.ceil(Math.max(view.y - 10, top) / 11) * 11; v < Math.min(y - 6, view.y + view.h + 10); v += 11) { const [q] = at(v); c.moveTo(q - 3, v); c.lineTo(q + 3, v + 5); } c.stroke();
    }
    const climbable = k => {                            // drawn behind him, or in front when he's on it
      if (k.kind === 'ladder') { c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(f.steps); }
      if (k.kind === 'rope') strand(k.x, k.top - 1900, k.y - 14, k === st.on ? 0 : 12);
    };
    for (const k of L.climbs || []) {
      if (!seen(k.x, 260)) continue;
      if (k !== st.on) climbable(k);
      if (k.kind === 'rock') [...k.holds, [k.lip[0] + 3, k.lip[1] + 5]].forEach(([x, y], i) => {
        c.fillStyle = i >= k.holds.length - 1 ? '#e02020' : ['#4a90c2', '#f2c14e', '#5f9e6e'][i % 3]; c.strokeStyle = INK; c.lineWidth = 2;
        c.beginPath(); c.ellipse(x + 3 + j(i) * .5, y, 10, 6.5, y < 375 ? .5 : -.6, 0, 7); c.fill(); c.stroke();
      });
    }
    if (L.table && seen(L.table.x, 90)) table(c, L.table, st.table);

    for (const r of L.solids) if (r.slab && seen(r.x, 200)) {             // the wardrobe
      const y = r.y - r.up; c.beginPath(); [[r.x, y], [r.x + r.w, y], [r.x + r.w, y + r.h], [r.x, y + r.h]].forEach(([px, py], i) => c.lineTo(px + j(i + r.x), py + j(i + 9))); c.closePath();
      c.fillStyle = '#f2c14e'; c.fill(); c.strokeStyle = INK; c.lineWidth = st.hover === r ? 4.5 : 3.2; c.stroke();
      c.fillStyle = INK; c.textAlign = 'center'; c.font = 'bold 22px "Times New Roman",serif'; c.fillText(r.slab, r.x + r.w / 2, y + 26);
      if (r.say > 0) { c.globalAlpha = Math.min(1, r.say * 3); c.font = 'italic 22px "Times New Roman",serif'; c.fillText(r.name, r.x + r.w / 2, r.y - 16 - (1 - Math.min(1, (2 - r.say) * 6)) * -10); c.globalAlpha = 1; }
    }
    const t = st.thing || (L.things?.includes(st.hover) && st.hover);
    if (t && t !== st.open) {                         // what he's standing by
      const y = Math.min(t.hit[1] - 14, t === st.thing ? t.y - 112 : 1e9); c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = PAPER; c.fillStyle = INK; c.font = 'bold 24px "Times New Roman",serif'; c.strokeText(t.title, t.x, y); c.fillText(t.title, t.x, y);
      if (st.play && t === st.thing) { const say = st.touch ? 'tap it' : 'press E'; c.font = 'italic 18px "Times New Roman",serif'; c.strokeText(say, t.x, y - 26); c.fillText(say, t.x, y - 26); }
    }
    if (st.goal && !st.goal.pole) {                    // a red pen X where he's headed
      const { x, y } = st.goal; c.strokeStyle = '#d33'; c.lineWidth = 4; c.beginPath();
      c.moveTo(x - 9, y - 9); c.lineTo(x + 9, y + 9); c.moveTo(x + 9, y - 9); c.lineTo(x - 9, y + 9); c.stroke();
    }
    if (L.ladder) bar(c, st); if (L.buzzer) buzzer(c, st);
    drawMe();
    if (st.on) { climbable(st.on); drawFists(); }      // he's behind it, fingers round it
    if (st.tip) { c.fillStyle = INK; c.textAlign = 'center'; c.font = st.shout ? 'bold 44px "Times New Roman",serif' : 'italic 18px "Times New Roman",serif'; if (st.shout) c.fillStyle = '#e02020'; c.fillText(...st.tip); }
    if (st.act?.inside) panel(st.act.d);                // he's behind it
  };
  function table(c, { x, y }, hit) {                   // hit: seconds since he went through it, 0 if it's fine
    const top = (x0, x1, y0, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x1, y1 + 8); c.lineTo(x0, y0 + 8); c.closePath(); c.fillStyle = '#c99a63'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); };
    const leg = (a, b) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); };
    if (!hit) { for (const m of [-1, 1]) { leg([x + m * 44, y - 44], [x + m * 52, y]); leg([x + m * 44, y - 44], [x + m * 32, y]); } return top(x - 62, x + 62, y - 50, y - 50); }
    const k = Math.min(1, hit / .09);
    for (const m of [-1, 1]) { leg([x + m * 50, y - 44], [x + m * (52 + 10 * k), y]); top(x + m * 62, x + m * 4, y - 50 + 4 * k, y - 50 + 41 * k); }
  }
  function bar(c, st) {
    const b = L.ladder, y = st.bar, r = st.barTilt;
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(b.x - 64, y - r); c.lineTo(b.x + 64, y + r); c.stroke();
  }
  function buzzer(c, st) {
    const z = L.buzzer, dn = st.buzz.down;             // the big red buzzer
    c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 3.2;
    c.fillStyle = '#e02020'; c.beginPath(); c.ellipse(z.x, z.y - 38 + dn * 13, 23, 20, 0, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#ff9d8f'; c.beginPath(); c.arc(z.x - 3, z.y - 37 + dn * 13, 13, 3.6, 4.5); c.stroke();
    c.fillStyle = PAPER; c.strokeStyle = INK; c.beginPath(); c.rect(z.x - 31, z.y - 38 + 12 * .3, 62, 12); c.rect(z.x - 21, z.y - 22, 42, 22); c.fill(); c.stroke();
    if (st.buzz.t > 0) {
      const u = st.buzz.t; c.strokeStyle = '#e02020'; c.lineWidth = 4; c.beginPath();
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8), r = 40 + 26 * Math.abs(Math.sin(st.t * 14 + i)); c.moveTo(z.x + 34 * Math.cos(a), z.y - 34 + 34 * Math.sin(a)); c.lineTo(z.x + r * Math.cos(a), z.y - 34 + r * Math.sin(a)); } c.stroke();
      c.save(); c.translate(z.x + 60 + Math.sin(st.t * 70) * 3, z.y - 160); c.rotate(-.08 + Math.sin(st.t * 50) * .03); c.fillStyle = '#e02020'; c.textAlign = 'center'; c.globalAlpha = Math.min(1, u * 2); c.font = 'bold 54px "Times New Roman",serif'; c.fillText('BZZZZT!', 0, 0); c.restore();
    }
  }
}
