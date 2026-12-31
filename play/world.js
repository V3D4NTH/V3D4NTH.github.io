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
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];

export function makeWorld(L) {
  const frames = [0, 1, 2].map(n => {                  // three takes of every line, so it "boils"
    seed = 99 + n * 7; const ink = new Path2D(), thin = new Path2D();
    sketch(ink, L.ground); const [ex, ey] = L.ground.at(-1); sketch(ink, [[ex, ey], [ex - 14, ey + 260], [ex + 6, ey + 900]]);
    seed = 200 + n * 13;
    for (const k of L.curves) {                         // warped walls
      const p = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * (k.max || Math.PI / 2); p.push([k.x + k.dir * k.r * Math.sin(a), k.y - k.r + k.r * Math.cos(a)]); }
      if (k.outline) p.push(...k.outline);
      sketch(ink, p, 1.4);
    }
    for (const r of L.rocks || []) { sketch(ink, r, 2.5); for (let i = 1; i < r.length - 2; i++) { const [x, y] = r[i]; sketch(thin, [[x + 16, y + 6], [x + 34, y - 8 + rnd() * 20], [x + 50, y + 12]], 5); } }
    for (const k of L.climbs || []) if (k.kind === 'ladder') {
      for (const m of [-1, 1]) { sketch(ink, [[k.x + m * 27, k.y], [k.x + m * 17, k.top]], 1.2); sketch(thin, [[k.x + m * 40, k.y - 8], [k.x + m * 17, k.top]], 1.2); }
      for (let y = k.y - 24; y > k.top + 6; y -= 24) { const w = 17 + 10 * (y - k.top) / (k.y - k.top); sketch(ink, [[k.x - w, y], [k.x + w, y]], 1); }
      sketch(ink, box(k.x - 21, k.top, 42, 7), 1);
    }
    seed = 5;
    for (const k of L.curves) for (let i = 1; i < 14; i++) { const a = i / 14 * (k.max || Math.PI / 2), sn = Math.sin(a), cs = Math.cos(a); thin.moveTo(k.x + k.dir * (k.r + 7) * sn, k.y - k.r + (k.r + 7) * cs); thin.lineTo(k.x + k.dir * ((k.r + 21) * sn + 5), k.y - k.r + (k.r + 21) * cs); }
    for (let i = 1; i < L.ground.length; i++) {        // hatching under the floor
      const [ax, ay] = L.ground[i - 1], [bx, by] = L.ground[i];
      for (let x = ax + 20; x < bx; x += 46) { if (L.curves.some(k => (x - k.x) * k.dir > 0 && (x - k.x) * k.dir < k.r + 150)) continue; const y = ay + (by - ay) * (x - ax) / (bx - ax); thin.moveTo(x, y + 7); thin.lineTo(x - 9 + rnd() * 6, y + 20 + rnd() * 8); }
    }
    seed = 300 + n * 11;
    for (const r of L.solids) if (!r.hidden && !r.slab) { sketch(ink, box(r.x, r.y, r.w, r.h)); for (let y = r.y + 24; y < r.y + r.h; y += 26) sketch(thin, [[r.x + 4, y], [r.x + Math.min(r.w - 4, 34), y - 14]], 3); }
    for (const p of L.platforms) sketch(ink, [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w - 10, p.y + 12], [p.x + 10, p.y + 12], [p.x, p.y]]);
    const b = L.ladder, hi = b?.rungs.at(-1) - 45, lo = b?.rungs[0] + 45;
    if (b) for (const m of [-1, 1]) {                         // salmon ladder: two posts with hooks
      sketch(ink, [[b.x + m * 68, lo], [b.x + m * 68, hi]], 1.5);
      for (const y of b.rungs) sketch(ink, [[b.x + m * 68, y + 12], [b.x + m * 54, y + 4], [b.x + m * 48, y - 7]], 1);
    }
    const doors = L.doors.map(d => { const q = new Path2D(); sketch(q, box(d.x - DOOR.w / 2, d.y - DOOR.h, DOOR.w, DOOR.h)); return q; });
    return { ink, thin, doors };
  });

  return function draw(c, view, st, drawMe) {
    const f = frames[st.still ? 0 : Math.floor(st.t * 5) % 3];
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = PAPER; c.fillRect(view.x, view.y, view.w, view.h);
    c.strokeStyle = '#c9dcec'; c.lineWidth = 1.2; c.beginPath();
    for (let y = Math.ceil(view.y / 32) * 32; y < view.y + view.h; y += 32) { c.moveTo(view.x, y); c.lineTo(view.x + view.w, y); }
    c.stroke();
    c.strokeStyle = '#eba9a9'; c.beginPath(); c.moveTo(70, view.y); c.lineTo(70, view.y + view.h); c.stroke();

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
    L.doors.forEach((d, i) => {
      const x = d.x - DOOR.w / 2, y = d.y - DOOR.h;
      c.fillStyle = '#c9bda6'; c.fillRect(x + 1, y + 1, DOOR.w - 2, DOOR.h - 2);
      c.strokeStyle = INK; c.lineWidth = 3; c.stroke(f.doors[i]);
      c.fillStyle = INK; c.textAlign = 'center'; c.font = `bold 26px "Times New Roman",serif`; c.fillText(d.label || d.id, d.x, y - 14);
      if (st.near === d && st.play && !st.act) { c.font = 'italic 18px "Times New Roman",serif'; c.fillText(st.touch ? 'tap the door' : 'press E', d.x, y - 42); }
      if (st.act?.d !== d || !st.act.inside) panel(d);
    });
    c.fillStyle = INK; c.strokeStyle = INK; c.textAlign = 'center'; c.lineWidth = 3;
    for (const s of L.signs) { c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - 46); c.rect(s.x - 30, s.y - 80, 60, 34); c.stroke(); c.font = 'bold 22px "Times New Roman",serif'; c.fillText(s.text, s.x, s.y - 56); }
    c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke(f.ink); c.lineWidth = 1.5; c.stroke(f.thin);
    if (L.pole) for (const [w, col] of [[10, INK], [5, '#c3c8cf']]) pipe(w, col, [L.pole.x, L.pole.top], [L.pole.x, L.pole.href ? 1500 : L.ground[0][1]]);
    if (L.pole?.href) { c.fillStyle = '#c3c8cf'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(L.pole.x, L.pole.top - 6, 11, 0, 7); c.fill(); c.stroke(); }
    for (const k of L.climbs || []) {
      if (k.kind === 'rope') {
        const sway = Math.sin(st.t * 1.6) * (st.roped ? 2 : 7), at = y => [k.x + sway * Math.max(0, (y - k.top) / (k.y - k.top)) ** 2, y], pts = []; for (let y = k.top - 500; y <= k.y - 14; y += 40) pts.push(at(y)); pts.push(at(k.y - 14));
        pipe(9, INK, ...pts); pipe(5, '#c9a56b', ...pts);
        c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); for (let y = Math.max(view.y - 10, k.top - 500) | 0; y < k.y - 20; y += 11) { const [x] = at(y - y % 11); c.moveTo(x - 3, y - y % 11); c.lineTo(x + 3, y - y % 11 + 5); } c.stroke();
      }
      if (k.kind === 'rock') [...k.holds, { x: k.lip[0] + 6, y: k.lip[1] + 5 }].forEach((h, i) => {
        c.fillStyle = h.dyno || i === k.holds.length ? '#e02020' : ['#4a90c2', '#f2c14e', '#5f9e6e'][i % 3]; c.strokeStyle = INK; c.lineWidth = 2;
        c.beginPath(); c.ellipse(h.x + 3 + j(i) * .5, h.y, 11, 7, h.roof ? .5 : -.6, 0, 7); c.fill(); c.stroke();
      });
    }
    if (L.table) table(c, L.table, st.table);

    for (const r of L.solids) if (r.slab) {             // the wardrobe
      const y = r.y - r.up; c.beginPath(); [[r.x, y], [r.x + r.w, y], [r.x + r.w, y + r.h], [r.x, y + r.h]].forEach(([px, py], i) => c.lineTo(px + j(i + r.x), py + j(i + 9))); c.closePath();
      c.fillStyle = '#f2c14e'; c.fill(); c.strokeStyle = INK; c.lineWidth = st.hover === r ? 4.5 : 3.2; c.stroke();
      c.fillStyle = INK; c.textAlign = 'center'; c.font = 'bold 22px "Times New Roman",serif'; c.fillText(r.slab, r.x + r.w / 2, y + 26);
      if (r.say > 0) { c.globalAlpha = Math.min(1, r.say * 3); c.font = 'italic 22px "Times New Roman",serif'; c.fillText(r.name, r.x + r.w / 2, r.y - 16 - (1 - Math.min(1, (2 - r.say) * 6)) * -10); c.globalAlpha = 1; }
    }
    if (st.goal && !st.goal.pole) {                    // a red pen X where he's headed
      const { x, y } = st.goal; c.strokeStyle = '#d33'; c.lineWidth = 4; c.beginPath();
      c.moveTo(x - 9, y - 9); c.lineTo(x + 9, y + 9); c.moveTo(x + 9, y - 9); c.lineTo(x - 9, y + 9); c.stroke();
    }
    if (L.ladder) bar(c, st); if (L.buzzer) buzzer(c, st);
    drawMe();
    if (st.tip) { c.fillStyle = INK; c.textAlign = 'center'; c.font = 'italic 18px "Times New Roman",serif'; c.fillText(...st.tip); }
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
    c.strokeStyle = '#d33'; c.lineWidth = 6; c.beginPath(); c.moveTo(b.x - 64, y - r); c.lineTo(b.x + 64, y + r); c.stroke();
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
