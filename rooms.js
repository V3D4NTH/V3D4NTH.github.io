// The rooms full of things i like. Every thing is a text file in that room's things/ folder: stuff/HOW.md
import { safe, words, text, list } from './words.js';
import { boil, paint, box } from './world.js';
const INK = '#1b1b1b', PAPER = '#fffdf6', WOOD = '#c99a63', SERIF = '"Times New Roman",serif';
const COLS = ['#d8434b', '#4a90c2', '#f2c14e', '#5f9e6e', '#e4572e', '#8e6bbf', '#b9b3a8'];

async function read(f) {                        // title, who made it, why, then any of blog: photo: hear:
  const [title, by = '', ...rest] = (await text('things/' + f)).split('\n'), t = { id: f, title: title.trim(), by: by.trim() };
  const why = rest.filter(l => { const m = l.match(/^(blog|photo|hear):\s*(\S+)\s*$/); if (m) t[m[1]] = m[2]; return !m; });
  t.why = why.join('\n').trim().split(/\n\s*\n/); return t;
}
const BLANK = { library: '', projector: 'nothing on this reel yet.', jukebox: 'no record in this one yet.', arcade: 'out of order.' };
// What opens up, as html, so it can be read, copied and scrolled
function page(t, room) {
  if (t.blank) return `<div class="cover" style="background:${t.col}"><h2>blank</h2></div><div class="why"><p>${BLANK[room]}</p></div>`;
  const cover = t.photo && /^[\w.-]+$/.test(t.photo) ? `<div class="cover"><img src="things/${t.photo}" alt=""><h2>${safe(t.title)}</h2><i>${safe(t.by)}</i></div>`
    : `<div class="cover" style="background:${t.col}"><h2>${safe(t.title)}</h2><i>${safe(t.by)}</i></div>`;
  return cover + `<div class="why">${t.why.map(p => `<p>${words(p)}</p>`).join('')}${t.hear && /^https:/.test(t.hear) ? `<p><a href="${safe(t.hear)}" target="_blank" rel="noopener">hear it</a></p>` : ''}${t.blog && /^[\w-]+$/.test(t.blog) ? `<p><a href="../../blog/?${t.blog}">more in i write</a></p>` : ''}</div>`;
}
const write = (c, t, x, y, font, col = INK) => { c.fillStyle = col; c.textAlign = 'center'; c.font = font + ' ' + SERIF; c.fillText(t, x, y); };
const wrap = (t, n) => t.split(' ').reduce((a, w) => { const l = a.at(-1); if (l && (l + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
const circle = (c, x, y, r, fill, line, w = 3) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } };
const light = (c, a, ...pts) => { c.fillStyle = `rgba(255,243,196,${a})`; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); };
// Share things out over shelves, lowest shelf first
const share = (all, rows, x, w, least) => { const n = Math.max(least, Math.ceil(all.length / rows.length)); all.forEach((t, i) => { t.x = x + w * (i % n + .5) / n; t.y = rows[i / n | 0]; t.room = w / n; }); };

const ROOMS = {
  library(L, all) {
    const rows = [520, 400, 280, 160]; share(all, rows, 64, 500, 3);
    for (const t of all) { t.lines = wrap(t.title, 14); t.w = 26 + 17 * t.lines.length; t.h = 98; t.hit = [t.x - t.w / 2, t.y - t.h, t.w, t.h]; t.art = boil(d => d(box(-t.w / 2, -t.h, t.w, t.h), t.col, 3)); }
    const shelf = boil((d, rnd) => {
      d(box(50, 50, 530, 590), WOOD, 4); d(box(64, 62, 502, 578), '#7a5a36', 0);
      rows.forEach((y, r) => {
        const here = all.filter(t => t.y === y); let x = 68, k = r * 3;
        while (x < 540) {
          const w = 20 + (k * 7 + r * 5) % 19, h = 62 + (k * 11 + r * 3) % 27, hit = here.find(t => x + w + 3 > t.x - t.w / 2 && x < t.x + t.w / 2); k++;
          if (hit) { x = hit.x + hit.w / 2 + 4; continue; }
          if (x + w < 564) d(box(x, y - h, w, h), COLS[(k * 3 + r) % 7], 2); x += w + 3;
        }
        d(box(56, y, 564, 10), WOOD, 3);
      });
      d(box(64, 566, 502, 74), '#a97c48', 3); d([[315, 566], [315, 640]], null, 3);
      d([[700, 640], [700, 588], [680, 560], [682, 536], [700, 534], [702, 486], [722, 466], [806, 466], [826, 486], [828, 534], [846, 536], [848, 560], [828, 588], [828, 640]], '#5f9e6e', 3.5); d([[700, 536], [702, 582], [826, 582], [828, 536]], null, 3);
      d([[914, 640], [914, 520]], null, 4); d([[894, 640], [934, 640]], null, 6); d([[886, 522], [900, 484], [928, 484], [942, 522], [886, 522]], '#f2c14e', 3);
    });
    return (c, st) => {
      paint(c, shelf, st);
      for (const t of all) {
        const up = st.open === t ? 14 : st.thing === t || st.hover === t ? 6 : 0; c.save(); c.translate(t.x, t.y - up); paint(c, t.art, st); c.rotate(-Math.PI / 2);
        t.lines.forEach((l, i) => write(c, l, t.h / 2, (i - (t.lines.length - 1) / 2) * 17 + 5, 'bold 15px')); c.restore();
      }
    };
  },
  projector(L, all) {
    const rows = [520, 400, 280], scr = L.panel; share(all, rows, 50, 280, 2);
    for (const t of all) { t.r = Math.min(37, t.room / 2 - 4); t.hit = [t.x - t.r, t.y - t.r * 2 - 3, t.r * 2, t.r * 2]; }
    const set = boil(d => {
      for (let x = 440; x < 1060; x += 100) d([[x, 640], [x, 582], [x + 12, 566], [x + 72, 566], [x + 84, 582], [x + 84, 640], [x, 640]], '#7d2230', 3);
      d(box(1120, 250, 92, 54), '#8d8a84', 3); d([[1100, 306], [1232, 306]], null, 5); d([[scr.x + scr.w / 2, scr.y], [scr.x + scr.w / 2, scr.y - 700]], null, 3);
    }), screen = boil(d => d(box(scr.x - 6, scr.y - 6, scr.w + 12, scr.h + 12), 'screen', 5));
    return (c, st) => {
      const on = st.open;
      if (on) light(c, .15 + (st.still ? 0 : .025 * Math.sin(st.t * 31)), [1120, 276], [scr.x + scr.w, scr.y], [scr.x + scr.w, scr.y + scr.h]);
      paint(c, screen, st, on ? PAPER : '#3b3050'); if (!on) write(c, 'pick a reel', scr.x + scr.w / 2, scr.y + scr.h / 2, 'italic 30px', '#a79bc0');
      paint(c, set, st);
      for (const [x, y, r] of [[1142, 234, 20], [1188, 230, 24]]) { circle(c, x, y, r, L.paper, PAPER); const a = on && !st.still ? st.t * 3 : 0; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(x, y); c.lineTo(x + r * Math.cos(a + i * 2.1), y + r * Math.sin(a + i * 2.1)); } c.lineWidth = 2; c.stroke(); }
      for (const t of all) {
        const y = t.y - t.r - 3, a = on === t && !st.still ? st.t * 3 : 0, lit = on === t || st.thing === t || st.hover === t;
        circle(c, t.x, y, t.r, t.blank ? '#4a4060' : t.col, lit ? '#fff3c4' : PAPER, lit ? 6 : 3); for (let i = 0; i < 5; i++) circle(c, t.x + t.r * .55 * Math.cos(a + i * 1.257), y + t.r * .55 * Math.sin(a + i * 1.257), t.r * .17, L.paper); circle(c, t.x, y, 3.5, L.paper);
      }
    };
  },
  jukebox(L, all) {
    const rows = [520, 370]; share(all, rows, 50, 420, 3);
    for (const t of all) { t.s = Math.min(104, t.room - 18); t.hit = [t.x - t.s / 2, t.y - t.s, t.s, t.s]; t.art = boil(d => d(box(-t.s / 2, -t.s, t.s, t.s), t.blank ? '#e9d3c6' : t.col, 3)); }
    const juke = boil(d => {
      d([[566, 440], [714, 440], [714, 474], [566, 474], [566, 440]], '#fff3c4', 3); for (let y = 524; y < 632; y += 15) d([[566, y], [714, y]], null, 2.5);
      for (let i = 0; i < 6; i++) d(box(570 + i * 24, 488, 18, 16), PAPER, 2);
    }), pin = boil(d => d(box(L.panel.x, L.panel.y, L.panel.w, L.panel.h), PAPER, 3));
    return (c, st) => {
      const on = st.open;
      for (let x = Math.floor(L.left / 64) * 64; x < L.right; x += 64) { c.fillStyle = INK; c.fillRect(x, 640, 32, 36); c.fillStyle = PAPER; c.fillRect(x + 32, 640, 32, 36); }
      for (const t of all) {
        const up = st.thing === t || st.hover === t ? 5 : 0; if (on !== t) circle(c, t.x + 18, t.y - t.s / 2 - up, t.s * .43, INK);
        c.save(); c.translate(t.x, t.y - up); paint(c, t.art, st); circle(c, 0, -t.s / 2, t.s * .2, null, INK); c.restore();
        if (!t.blank) write(c, t.title.length > 15 ? t.title.slice(0, 14) + '…' : t.title, t.x, t.y + 32, '17px');
      }
      [[0, WOOD], [14, '#e4572e'], [28, '#f2c14e'], [42, '#4a90c2'], [56, PAPER]].forEach(([i, col], n) => { c.beginPath(); c.moveTo(500 + i, 640); c.lineTo(500 + i, 340); c.arc(640, 340, 140 - i, Math.PI, 0); c.lineTo(780 - i, 640); c.closePath(); c.fillStyle = on && !st.still && n && n < 4 ? ['#e4572e', '#f2c14e', '#4a90c2'][(n + Math.floor(st.t * 4)) % 3] : col; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); });
      const a = on && !st.still ? st.t * 4 : 0; circle(c, 640, 356, 66, INK); circle(c, 640, 356, 56, null, '#555', 1); circle(c, 640, 356, 45, null, '#555', 1);
      if (on) { circle(c, 640, 356, 23, on.col); circle(c, 640 + 13 * Math.cos(a), 356 + 13 * Math.sin(a), 4, PAPER); } circle(c, 640, 356, 3.5, PAPER);
      c.strokeStyle = '#8d8a84'; c.lineWidth = 5; c.beginPath(); c.moveTo(706, 300); if (on) { c.lineTo(690, 334); c.lineTo(670, 348); } else { c.lineTo(712, 340); c.lineTo(710, 364); } c.stroke();
      paint(c, juke, st); write(c, !on ? 'pick a record' : on.blank ? '…' : on.title.length > 17 ? on.title.slice(0, 16) + '…' : on.title, 640, 463, 'bold 18px'); paint(c, pin, st); circle(c, L.panel.x + L.panel.w / 2, L.panel.y + 12, 9, '#d33', INK, 2.5);
      if (on && !on.blank && !st.still) for (let i = 0; i < 5; i++) { const q = (st.t * .35 + i / 5) % 1, x = 640 + (i % 2 ? 1 : -1) * (150 + 26 * Math.sin(q * 6 + i)), y = 430 - q * 260; c.globalAlpha = Math.min(1, 4 * q, 4 - 4 * q); c.fillStyle = c.strokeStyle = INK; c.beginPath(); c.ellipse(x, y, 10, 7, -.35, 0, 7); c.fill(); c.lineWidth = 3.5; c.beginPath(); c.moveTo(x + 9, y - 3); c.lineTo(x + 9, y - 40); c.lineTo(x + 26, y - 32); c.stroke(); c.globalAlpha = 1; }
    };
  },
  arcade(L, all) {
    share(all, [640], 40, 780, 4);
    for (const t of all) {
      const w = t.w = Math.min(150, t.room - 24), h = w / 2; t.hit = [t.x - h, 246, w, 394];
      t.art = boil(d => {
        d([[-h, 0], [-h, -170], [-h + 12, -194], [-h + 12, -328], [-h, -340], [-h, -394], [h, -394], [h, -340], [h - 12, -328], [h - 12, -194], [h, -170], [h, 0], [-h, 0]], t.blank ? '#56657a' : t.col, 3);
        d(box(-h + 8, -386, w - 16, 42), PAPER, 3); d(box(-h + 4, -194, w - 8, 26), INK, 3); d(box(-24, -122, 48, 62), null, 3); d([[-8, -102], [-8, -88]], null, 3); d([[8, -102], [8, -88]], null, 3);
      });
      t.glass = boil(d => d(box(-h + 24, -318, w - 48, 92), 'glass', 3)); t.lines = wrap(t.blank ? 'out of order' : t.title, 13).slice(0, 2);
    }
    const P = L.panel, big = boil(d => d(box(P.x - 22, P.y - 22, P.w + 44, P.h + 44), 'rim', 5));
    return (c, st) => {
      const on = st.open;
      for (let x = L.left + 20, i = 0; x < L.right; x += 27, i++) { c.strokeStyle = ['#f2c14e', '#e4572e', '#6cbbe0'][i % 3]; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 662 + i * 7 % 30); c.lineTo(x + 9, 667 + i * 7 % 30); c.stroke(); }
      if (on) light(c, .12, [on.x + on.w / 2 - 24, 322], [P.x - 22, P.y - 22], [P.x - 22, P.y + P.h + 22], [on.x + on.w / 2 - 24, 414]);
      for (const t of all) {
        const lit = on === t, near = lit || st.thing === t || st.hover === t; c.save(); c.translate(t.x, t.y); paint(c, t.art, st); paint(c, t.glass, st, lit ? '#fff3c4' : near ? '#3d4d66' : '#0d1624');
        t.lines.forEach((l, i) => write(c, l, 0, -365 + (i - (t.lines.length - 1) / 2) * 17 + 6, `bold ${t.lines.length > 1 ? 16 : Math.min(21, 230 / l.length)}px`));
        if (!t.blank || lit) { c.fillStyle = lit ? INK : t.col; const hop = st.still ? 0 : Math.floor(st.t * 3 + t.x) % 2 * 8; for (const [a, b] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [2, 2], [3, 2], [1, 3]]) c.fillRect(-20 + a * 11, -300 + b * 11 + hop, 10, 10); }
        c.strokeStyle = PAPER; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, -184); c.lineTo(-34 + (lit && !st.still ? 5 * Math.sin(st.t * 9) : 0), -204); c.stroke(); circle(c, -34 + (lit && !st.still ? 5 * Math.sin(st.t * 9) : 0), -206, 7, '#d33'); circle(c, 16, -181, 6, '#f2c14e'); circle(c, 38, -181, 6, '#6cbbe0'); c.restore();
      }
      if (on) paint(c, big, st, on.blank ? '#56657a' : on.col);
    };
  },
};
// Fetch what's in the room and put it where it goes
export async function furnish(L) {
  const all = (await Promise.all((await list('things/')).map(f => read(f).catch(() => null)))).filter(Boolean);
  while (all.length < L.least) all.push({ blank: true, title: 'blank' });
  all.forEach((t, i) => { t.col = COLS[i * 3 % 7]; });
  L.things = all; L.behind = ROOMS[L.room](L, all);
  const el = document.createElement('article'); el.id = 'thing'; el.setAttribute('aria-live', 'polite'); document.body.append(el); document.body.dataset.room = L.room;
  L.show = t => { el.classList.toggle('open', !!t); if (t) { el.innerHTML = page(t, L.room); el.scrollTop = 0; } };
  L.place = (view, scale) => {                  // pinned to its spot in the room. small screens: over the top, see style.css
    const small = innerWidth < 700, p = L.panel, px = v => small ? '' : v + 'px'; el.style.left = px((p.x - view.x) * scale); el.style.top = px((p.y - view.y) * scale); el.style.width = px(p.w * scale); el.style.height = px(p.h * scale); el.style.fontSize = px(Math.max(14, 17.5 * scale));
  };
}
