// Draws the notebook, the level and the doors. Nothing in here affects movement.
const INK = '#1b1b1b', PAPER = '#fffdf6';
export const DOOR = { w: 74, h: 124 };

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
    seed = 5 + n * .0001 | 0 || 5;
    for (let i = 1; i < L.ground.length; i++) {        // hatching under the floor
      const [ax, ay] = L.ground[i - 1], [bx, by] = L.ground[i];
      for (let x = ax + 20; x < bx; x += 46) { const y = ay + (by - ay) * (x - ax) / (bx - ax); thin.moveTo(x, y + 7); thin.lineTo(x - 9 + rnd() * 6, y + 20 + rnd() * 8); }
    }
    seed = 300 + n * 11;
    for (const r of L.solids) { sketch(ink, box(r.x, r.y, r.w, r.h)); for (let y = r.y + 24; y < r.y + r.h; y += 26) sketch(thin, [[r.x + 4, y], [r.x + Math.min(r.w - 4, 34), y - 14]], 3); }
    for (const p of L.platforms) sketch(ink, [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w - 10, p.y + 12], [p.x + 10, p.y + 12], [p.x, p.y]]);
    const doors = L.doors.map(d => { const q = new Path2D(); sketch(q, box(d.x - DOOR.w / 2, d.y - DOOR.h, DOOR.w, DOOR.h)); return q; });
    return { ink, thin, doors };
  });

  return function draw(c, view, st) {
    const f = frames[st.still ? 0 : Math.floor(st.t * 5) % 3];
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = PAPER; c.fillRect(view.x, view.y, view.w, view.h);
    c.strokeStyle = '#c9dcec'; c.lineWidth = 1.2; c.beginPath();
    for (let y = Math.ceil(view.y / 32) * 32; y < view.y + view.h; y += 32) { c.moveTo(view.x, y); c.lineTo(view.x + view.w, y); }
    c.stroke();
    c.strokeStyle = '#eba9a9'; c.beginPath(); c.moveTo(70, view.y); c.lineTo(70, view.y + view.h); c.stroke();

    L.doors.forEach((d, i) => {
      const x = d.x - DOOR.w / 2, y = d.y - DOOR.h, open = st.entering === d, lit = st.near === d || st.hover === d;
      c.fillStyle = open ? INK : d.color; c.fillRect(x + 1, y + 1, DOOR.w - 2, DOOR.h - 2);
      if (open) { c.fillStyle = d.color; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y + 12); c.lineTo(x - 26, d.y + 10); c.lineTo(x, d.y); c.fill(); }
      else { c.fillStyle = INK; c.beginPath(); c.arc(x + DOOR.w - 13, y + 68, 4, 0, 7); c.fill(); }
      c.strokeStyle = INK; c.lineWidth = lit ? 5 : 3; c.stroke(f.doors[i]);
      c.fillStyle = INK; c.textAlign = 'center'; c.font = `bold 26px "Times New Roman",serif`; c.fillText(d.id, d.x, y - 14);
      if (st.near === d && st.play && !st.entering) { c.font = 'italic 18px "Times New Roman",serif'; c.fillText(st.touch ? 'tap the door' : 'press E', d.x, y - 42); }
    });
    c.fillStyle = INK; c.strokeStyle = INK; c.textAlign = 'center'; c.lineWidth = 3;
    for (const s of L.signs) { c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - 46); c.rect(s.x - 30, s.y - 80, 60, 34); c.stroke(); c.font = 'bold 22px "Times New Roman",serif'; c.fillText(s.text, s.x, s.y - 56); }
    c.lineWidth = 3.2; c.stroke(f.ink); c.lineWidth = 1.5; c.stroke(f.thin);

    if (st.goal && !st.goal.void) {                    // a red pen X where he's headed
      const { x, y } = st.goal; c.strokeStyle = '#d33'; c.lineWidth = 4; c.beginPath();
      c.moveTo(x - 9, y - 9); c.lineTo(x + 9, y + 9); c.moveTo(x + 9, y - 9); c.lineTo(x - 9, y + 9); c.stroke();
    }
  };
}
