// The rooms full of things i like. Every thing is a text file in that room's things/ folder: stuff/HOW.md
import { safe, words, text, list } from './words.js';
import { boil, paint, box } from './world.js';
const INK = '#1b1b1b', PAPER = '#fffdf6', WOOD = '#c99a63', DARK = '#7a5a36', LIT = '#fff3c4', GREY = '#8d8a84', SERIF = '"Times New Roman",serif';
const COLS = ['#d8434b', '#4a90c2', '#f2c14e', '#5f9e6e', '#e4572e', '#8e6bbf', '#b9b3a8'], DULL = ['#b9b3a8', '#a88f6a', '#cfc6b4', '#8f8672'];

async function read(f) {                        // title, who made it, why, then any of kind: blog: photo: hear:
  const [title, by = '', ...rest] = (await text('things/' + f)).split('\n'), t = { id: f, title: title.trim(), by: by.trim() };
  const why = rest.filter(l => { const m = l.match(/^(kind|blog|photo|hear):\s*(\S+)\s*$/); if (m) t[m[1]] = m[2]; return !m; });
  t.why = why.join('\n').trim().split(/\n\s*\n/).filter(Boolean); return t;
}
const hasPic = t => t.photo && /^[\w.-]+$/.test(t.photo);
// What opens up, as html, so it can be read, copied and scrolled
function page(t) {
  const pic = hasPic(t), why = t.why.length ? t.why.map(p => `<p>${words(p)}</p>`).join('') : '<p><em>haven\'t written this one yet</em></p>';
  const name = `<h2>${safe(t.title)}</h2><i>${safe(t.by)}</i>`;
  return (pic ? `<div class="pic"><img src="things/${t.photo}" alt=""></div><div class="why">${name}` : `<div class="cover" style="background:${t.col}">${name}</div><div class="why">`)
    + `${why}${t.hear && /^https:/.test(t.hear) ? `<p><a href="${safe(t.hear)}" target="_blank" rel="noopener">hear it</a></p>` : ''}${t.blog && /^[\w-]+$/.test(t.blog) ? `<p><a href="../../blog/?${t.blog}">more in i write</a></p>` : ''}</div>`;
}
const write = (c, t, x, y, font, col = INK) => { c.fillStyle = col; c.textAlign = 'center'; c.font = font + ' ' + SERIF; c.fillText(t, x, y); };
const wrap = (t, n) => t.split(' ').reduce((a, w) => { const l = a.at(-1); if (l && (l + ' ' + w).length <= n) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []);
// A title in a small space: wrapped, centred on x,y, and shrunk if it's too wide for w or too tall for h
const label = (c, t, x, y, w, size, style = 'bold ', col, h = 99) => { const l = wrap(t, Math.max(6, Math.floor(w / size * 2.3))), s = Math.min(size, w / Math.max(...l.map(q => q.length)) * 1.95, h / l.length / 1.08); l.forEach((q, i) => write(c, q, x, y + (i - (l.length - 1) / 2) * s * 1.08 + s * .33, style + s + 'px', col)); };
const circle = (c, x, y, r, fill, line, w = 3) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } };
const light = (c, a, ...pts) => { c.fillStyle = `rgba(255,243,196,${a})`; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); };
// Share things out over shelves, first shelf first. They squeeze up if there are more than `most` to a shelf
const share = (all, rows, x, w, most) => { const n = Math.max(most, Math.ceil(all.length / rows.length)); all.forEach((t, i) => { t.x = x + w * (i % n + .5) / n; t.y = rows[i / n | 0]; t.room = w / n; }); };
const near = (st, t) => st.open === t || st.thing === t || st.hover === t;

// of(kind): the things of that kind. Anything that doesn't say goes with the first kind a room asks for
const ROOMS = {
  library(L, of) {
    const books = of('book'), comics = of('comic'), rows = [564, 452, 340, 228], racks = [296, 442, 588]; share(books, rows, 62, 318, 2); share(comics, racks, 466, 252, 3);
    for (const t of books) { t.lines = wrap(t.title, 12); t.w = 20 + 16 * t.lines.length; t.h = 94; t.hit = [t.x - t.w / 2, t.y - t.h, t.w, t.h]; t.art = boil(d => d(box(-t.w / 2, -t.h, t.w, t.h), t.col, 3)); }
    for (const t of comics) { t.w = Math.min(74, t.room - 8); t.hit = [t.x - t.w / 2, t.y - 112, t.w, 112]; t.panel = { x: 752, y: 56, w: 492, h: 396 }; t.art = boil(d => d(box(-t.w / 2, -112, t.w, 112), t.col, 3)); }
    const back = boil(d => {
      d(box(40, 100, 362, 540), WOOD, 4); d(box(54, 112, 334, 528), DARK, 0);
      rows.forEach((y, r) => {
        const here = books.filter(t => t.y === y); let x = 58, k = r * 3;
        while (x < 372) {
          const w = 18 + (k * 7 + r * 5) % 16, h = 58 + (k * 11 + r * 3) % 27, hit = here.find(t => x + w + 3 > t.x - t.w / 2 && x < t.x + t.w / 2); k++;
          if (hit) { x = hit.x + hit.w / 2 + 4; continue; }
          if (x + w < 386) d(box(x, y - h, w, h), DULL[(k * 3 + r) % 4], 2); x += w + 3;
        }
        d(box(46, y, 400, 10), WOOD, 3);
      });
      d(box(458, 168, 268, 472), '#e9e2d2', 4); d([[458, 168], [474, 132], [710, 132], [726, 168], [458, 168]], '#d8434b', 4);
      d([[834, 640], [834, 592], [814, 566], [816, 548], [834, 546], [834, 514], [856, 492], [924, 492], [946, 514], [946, 546], [964, 548], [966, 566], [946, 592], [946, 640], [834, 640]], '#5f9e6e', 3.5); d([[834, 548], [838, 590], [942, 590], [946, 548]], null, 3);
      d([[1030, 640], [1030, 534]], null, 4); d([[1010, 640], [1050, 640]], null, 6); d([[1004, 536], [1017, 500], [1043, 500], [1056, 536], [1004, 536]], '#f2c14e', 3);
    }), wire = boil(d => racks.forEach(y => d(box(464, y, 256, 11), GREY, 3)));
    return (c, st) => {
      paint(c, back, st); write(c, 'comics', 592, 159, 'bold 26px');
      for (const t of books) { const up = st.open === t ? 14 : near(st, t) ? 6 : 0; c.save(); c.translate(t.x, t.y - up); paint(c, t.art, st); c.rotate(-Math.PI / 2); t.lines.forEach((l, i) => write(c, l, t.h / 2, (i - (t.lines.length - 1) / 2) * 16 + 5, 'bold 14.5px')); c.restore(); }
      for (const t of comics) { c.save(); c.translate(t.x, t.y - (st.open === t ? 10 : near(st, t) ? 5 : 0)); paint(c, t.art, st); c.fillStyle = PAPER; c.fillRect(-t.w / 2 + 4, -106, t.w - 8, 42); label(c, t.title, 0, -85, t.w - 10, 15, 'bold ', INK, 40); c.restore(); }
      paint(c, wire, st);
    };
  },
  projector(L, of) {
    const films = of('film'), shows = of('show'), P = L.panel, SMALL = { x: 462, y: 124, w: 420, h: 310 }, BIG = { x: 462, y: 42, w: 420, h: 426 }; share(films, [260, 400, 540], 38, 364, 5); share(shows, [640], 932, 208, 5);
    for (const t of films) { t.r = Math.min(31, t.room / 2 - 5); t.hit = [t.x - t.r, t.y - t.r * 2 - 3, t.r * 2, t.r * 2]; }
    for (const t of shows) { t.w = Math.min(37, t.room - 3); t.hit = [t.x - t.w / 2, 500, t.w, 122]; t.panel = SMALL; t.big = BIG; t.art = boil(d => { d(box(-t.w / 2, -122, t.w, 122), '#3a3348', 3); d(box(-t.w / 2 + 6, -112, t.w - 12, 102), t.col, 0); }); }
    const set = boil(d => {
      for (const y of [260, 400, 540]) d(box(36, y, 366, 12), WOOD, 3);
      for (let x = 500; x < 880; x += 84) d([[x, 640], [x, 580], [x + 12, 564], [x + 60, 564], [x + 72, 580], [x + 72, 640], [x, 640]], '#7d2230', 3);
      d(box(1130, 196, 84, 50), GREY, 3); d([[1112, 248], [1232, 248]], null, 5); if (shows.length) d(box(922, 622, 226, 18), WOOD, 3);
    });
    const sheet = P => boil(d => { d([[P.x + P.w / 2, P.y], [P.x + P.w / 2, -700]], null, 3); d(box(P.x - 6, P.y - 6, P.w + 12, P.h + 12), 'screen', 5); }), screen = sheet(P), pulled = sheet(L.wide);
    const tellyAt = ({ y, h }) => boil(d => { d([[650, y - 74], [710, y - 24], [782, y - 78]], null, 4); d(box(428, y - 26, 564, h + 60), DARK, 5); for (let i = 0; i < 6; i++) d([[916, y + 166 + i * 18], [968, y + 166 + i * 18]], null, 3); }), telly = tellyAt(SMALL), bigTelly = tellyAt(BIG);
    return (c, st) => {
      const on = st.open, tv = shows.includes(on), run = on && !st.still, S = on?.wide ? L.wide : P;      // a wide film pulls the screen down further
      if (on && !tv) light(c, .15 + (run ? .025 * Math.sin(st.t * 31) : 0), [1130, 220], [S.x + S.w, S.y], [S.x + S.w, S.y + S.h]);
      if (tv) { const { y } = on.wide ? BIG : SMALL; paint(c, on.wide ? bigTelly : telly, st); circle(c, 942, y + 46, 20, WOOD, INK); circle(c, 942, y + 106, 20, WOOD, INK); }
      else { paint(c, on?.wide ? pulled : screen, st, on ? PAPER : '#3b3050'); if (!on) write(c, 'pick a reel, or a tape', P.x + P.w / 2, P.y + P.h / 2, 'italic 30px', '#a79bc0'); }
      paint(c, set, st);
      for (const [x, y, r] of [[1150, 184, 18], [1190, 180, 22]]) { circle(c, x, y, r, L.paper, PAPER); const a = run && !tv ? st.t * 3 : 0; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(x, y); c.lineTo(x + r * Math.cos(a + i * 2.1), y + r * Math.sin(a + i * 2.1)); } c.stroke(); }
      for (const t of films) {
        const y = t.y - t.r - 3, a = on === t && run ? st.t * 3 : 0, lit = near(st, t);
        circle(c, t.x, y, t.r, t.col, lit ? LIT : PAPER, lit ? 6 : 3); for (let i = 0; i < 5; i++) circle(c, t.x + t.r * .55 * Math.cos(a + i * 1.257), y + t.r * .55 * Math.sin(a + i * 1.257), t.r * .17, L.paper); circle(c, t.x, y, 3, L.paper);
        if (!lit || on === t) label(c, t.title, t.x, t.y - t.r * 2 - 31, t.room - 4, 14, '', PAPER, 44);
      }
      for (const t of shows) { c.save(); c.translate(t.x, 622 - (near(st, t) ? 8 : 0)); paint(c, t.art, st); c.translate(0, -61); c.rotate(-Math.PI / 2); label(c, t.title, 0, 0, 98, t.title.length > 13 ? 13 : 15); c.restore(); }
    };
  },
  vinyl(L, of) {
    const all = of('album'); share(all, [370, 520], 38, 466, 4);
    for (const t of all) { t.s = Math.min(104, t.room - 12); t.hit = [t.x - t.s / 2, t.y - t.s, t.s, t.s]; t.art = boil(d => d(box(-t.s / 2, -t.s, t.s, t.s), t.col, 3)); t.edge = boil(d => d(box(-t.s / 2, -t.s, t.s, t.s), null, 4)); if (hasPic(t)) { t.sleeve = new Image(); t.sleeve.src = 'things/' + t.photo; } }
    const set = boil(d => {
      for (const y of [370, 520]) d(box(34, y, 474, 12), WOOD, 3);
      d(box(540, 524, 330, 116), WOOD, 4); d([[705, 528], [705, 638]], null, 3); d(box(590, 496, 230, 28), DARK, 3); for (const x of [544, 826]) d(box(x, 424, 44, 100), DARK, 3);
    });
    return (c, st) => {
      const on = st.open, run = on && !st.still;
      for (let x = Math.floor(L.left / 64) * 64; x < L.right; x += 64) { c.fillStyle = INK; c.fillRect(x, 640, 32, 36); c.fillStyle = PAPER; c.fillRect(x + 32, 640, 32, 36); }
      paint(c, set, st);
      for (const t of all) {
        const up = near(st, t) ? 5 : 0; if (on !== t) circle(c, t.x + 14, t.y - t.s / 2 - up, t.s * .43, INK);
        c.save(); c.translate(t.x, t.y - up); paint(c, t.art, st);
        if (t.sleeve?.naturalWidth) { c.imageSmoothingQuality = 'high'; c.drawImage(t.sleeve, -t.s / 2, -t.s, t.s, t.s); paint(c, t.edge, st); } else label(c, t.title, 0, -t.s / 2, t.s - 12, 17);      // the cover, or its name if there's no picture
        c.restore();
      }
      for (const x of [566, 848]) { const b = run ? 1.2 * Math.abs(Math.sin(st.t * 9)) : 0; circle(c, x, 496, 14 + b, INK); circle(c, x, 450, 8 + b / 2, INK); }
      const disc = (rx, ry, col) => { c.beginPath(); c.ellipse(690, 490, rx, ry, 0, 0, 7); c.fillStyle = col; c.fill(); };
      disc(88, 17, on ? INK : '#4a3a28'); if (on) { disc(30, 6, on.col); const a = run ? st.t * 4 : 0; c.beginPath(); c.ellipse(690 + 20 * Math.cos(a), 490 + 4 * Math.sin(a), 3, 1.5, 0, 0, 7); c.fillStyle = PAPER; c.fill(); }
      c.strokeStyle = GREY; c.lineWidth = 5; c.beginPath(); c.moveTo(806, 494); c.lineTo(800, 464); if (on) c.lineTo(738, 484); else c.lineTo(806, 430); c.stroke();
      if (!on) write(c, 'pick a record', 690, 400, 'italic 30px');
      if (run) for (let i = 0; i < 4; i++) { const q = (st.t * .35 + i / 4) % 1, x = 905 + i * 34 + 14 * Math.sin(q * 6 + i), y = 560 - q * 130; c.globalAlpha = Math.min(1, 4 * q, 4 - 4 * q); c.fillStyle = c.strokeStyle = INK; c.beginPath(); c.ellipse(x, y, 9, 6, -.35, 0, 7); c.fill(); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y - 3); c.lineTo(x + 8, y - 34); c.lineTo(x + 23, y - 27); c.stroke(); c.globalAlpha = 1; }
    };
  },
  arcade(L, of) {
    const games = of('console'), web = of('pc'), P = L.panel; share(games, [450], 40, 402, 5); share(web, [640], 116, 186, 2);
    for (const t of games) { t.w = Math.min(70, t.room - 8); t.hit = [t.x - t.w / 2, 348, t.w, 102]; t.art = boil(d => { d(box(-t.w / 2, -102, t.w, 102), t.col, 3); d(box(-t.w / 2 + 4, -98, t.w - 8, 13), INK, 0); }); }
    for (const t of web) { t.hit = [t.x - t.room / 2 + 4, 498, t.room - 8, 66]; t.panel = { x: 530, y: 86, w: 540, h: 378 }; }
    const desk = boil(d => {
      d(box(36, 450, 410, 12), WOOD, 3);
      d([[78, 602], [78, 640]], null, 5); d([[372, 602], [372, 640]], null, 5); d(box(60, 590, 330, 12), WOOD, 3); d(box(180, 578, 60, 12), '#d8d0bc', 2); d(box(104, 486, 210, 92), '#d8d0bc', 4); d(box(116, 496, 186, 72), '#3c8f8a', 3); d(box(334, 516, 40, 74), '#d8d0bc', 3);
      d([[700, 476], [700, 562]], null, 4); d([[890, 476], [890, 562]], null, 4); d(box(620, 562, 350, 78), DARK, 4); d(box(720, 536, 150, 26), '#2f3a4a', 3);
      d([[720, 550], [660, 566], [630, 606], [576, 632]], null, 3); d([[536, 638], [540, 622], [574, 620], [584, 638], [536, 638]], GREY, 3);
    });
    const telly = boil(d => d(box(500, 86, 590, 390), INK, 5)), glass = boil(d => d(box(P.x, P.y, P.w, P.h), 'glass', 0)), browser = boil(d => { d(box(520, 4, 560, 468), '#c8c4b8', 5); d(box(530, 14, 540, 30), '#2a56a8', 0); d(box(1038, 18, 24, 22), '#d8434b', 2); d(box(530, 52, 540, 26), PAPER, 2); });
    return (c, st) => {
      const on = st.open;
      for (let x = L.left + 20, i = 0; x < L.right; x += 27, i++) { c.strokeStyle = ['#f2c14e', '#e4572e', '#6cbbe0'][i % 3]; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 662 + i * 7 % 30); c.lineTo(x + 9, 667 + i * 7 % 30); c.stroke(); }
      paint(c, desk, st);
      if (web.includes(on)) { paint(c, browser, st); c.textAlign = 'left'; c.font = 'bold 19px ' + SERIF; c.fillStyle = PAPER; c.fillText(on.title + ' - internet', 544, 36); c.font = '17px ' + SERIF; c.fillStyle = INK; c.fillText('http://the-internet/' + on.id, 542, 71); }
      else { paint(c, telly, st); paint(c, glass, st, on ? PAPER : '#0d1624'); if (!on) write(c, 'pick a game', P.x + P.w / 2, P.y + P.h / 2, 'italic 30px', '#8fa3bf'); }
      circle(c, 848, 549, 5, games.includes(on) ? '#7ddc7d' : '#56657a');
      for (const t of games) { c.save(); c.translate(t.x, t.y - (near(st, t) ? 8 : 0)); paint(c, t.art, st); label(c, t.title, 0, -44, t.w - 8, 16); c.restore(); }
      for (const t of web) { const [x, y, w, h] = t.hit; if (near(st, t)) { c.fillStyle = '#2a56a8'; c.fillRect(x, y, w, h); } c.fillStyle = t.col; c.strokeStyle = INK; c.lineWidth = 2; c.fillRect(t.x - 13, y + 5, 26, 22); c.strokeRect(t.x - 13, y + 5, 26, 22); label(c, t.title, t.x, y + 46, w - 4, 14, 'bold ', PAPER); }
    };
  },
};
// Fetch what's in the room and put it where it goes
export async function furnish(L) {
  const all = (await Promise.all((await list('things/')).map(f => read(f).catch(() => null)))).filter(Boolean);
  let first = null; const known = new Set(), of = kind => { known.add(kind); first ||= kind; return all.filter(t => (t.kind || first) === kind); };
  all.forEach((t, i) => { t.col = COLS[i * 3 % 7]; });
  const draw = ROOMS[L.room](L, of);
  L.things = all.filter(t => known.has(t.kind || first)); L.behind = draw;      // a kind the room's never heard of stays in the box
  const el = document.createElement('article'); el.id = 'thing'; el.setAttribute('aria-live', 'polite'); document.body.append(el); document.body.dataset.room = L.room;
  let p = L.panel;
  L.show = t => {
    el.classList.toggle('open', !!t); if (!t) return;
    el.dataset.kind = t.kind || first; el.innerHTML = page(t); el.scrollTop = 0;
    const img = el.querySelector('.pic img'), fit = () => { el.classList.toggle('wide', !!t.wide); p = t.wide && t.big || t.panel || t.wide && L.wide || L.panel; };
    if (img) img.onload = () => { t.wide = img.naturalWidth > img.naturalHeight * 1.2; if (img.isConnected) fit(); };      // wide: all the way across, words under it. tall: all the way down, words next to it
    fit();
  };
  L.place = (view, scale) => {                  // pinned to its spot in the room. small screens: over the top, see style.css
    const small = innerWidth < 700, px = v => small ? '' : v + 'px'; el.style.left = px((p.x - view.x) * scale); el.style.top = px((p.y - view.y) * scale); el.style.width = px(p.w * scale); el.style.height = px(p.h * scale); el.style.fontSize = px(Math.max(14, 17.5 * scale));
  };
}
