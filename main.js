import { step, spawn, hands, lob, surface, DT } from './physics.js';
import { swinging, cue } from './rock.js';
import { plan, goalAt } from './nav.js';
import { LilMe, loadArt, DOOR as WALK } from './character.js';
import { makeWorld, onDoor, KNOB, DOOR } from './world.js';
import { updateFx, drawFx, confetti, poof, splinters } from './fx.js';
import { TOPS, BOTTOMS } from './wardrobe.js';
import { furnish } from './rooms.js';

const L = (await import(document.body.dataset.level || './level.js')).default;
const $ = q => document.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d', { alpha: false });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
if (L.room) await furnish(L);
const drawWorld = makeWorld(L), me = new LilMe(await loadArt());

// come back out of the door you went into
const FROM = 'from:' + L.id, from = sessionStorage[FROM] || L.enterBy, back = L.doors.find(d => d.id === from); delete sessionStorage[FROM];
const asked = L.things?.find(t => '?' + t.id === location.search);           // library/?the-stranger goes straight to it
const s = spawn(...(asked ? [asked.x, asked.y] : back ? [back.x, back.y] : L.start));
if (from === 'pole') {                         // back up the rope: lets go of it and lands on the edge
  const [x, y] = L.ground.at(-1), to = x - 45; Object.assign(s, { x: L.pole.rope, y: y + 40, face: -1, cool: 1 }); s.lock = lob(s, to, surface(L, to, y - 99, y + 99).y, 60); me.fly = .75;
}
else if (!back && L.arrive === 'pole') Object.assign(s, { x: L.pole.x - 9, y: -140, hold: 5, vy: 640 });
const st = { t: 0, table: 0, still, touch, play: false, near: null, hover: null, goal: null, act: null, bar: L.ladder?.rungs[0], barTilt: 0, tip: null, buzz: { down: 0, t: 0, ready: true } };
let barV = 0;
for (const d of L.doors) { d.open = d === back ? 1 : 0; d.swing = 0; }
if (back && !asked && !still) st.act = { d: back, t: 0, out: true, k: 1, inside: true };
let route = null, tick = 0, shrug = 0, fade = (back && !asked) || s.hold || from === 'pole' ? 1 : 0, camMin = L.peek ?? L.left, cam = { x: s.x, y: s.y - 120 }, view, scale;

// ---- clothes ----
const CLOTHES = { tops: TOPS, bottoms: BOTTOMS }, slabs = L.solids.filter(r => r.slab);
for (const r of slabs) r.up = r.upV = r.say = 0;
const wearing = k => CLOTHES[k].find(x => x.id === localStorage[k]) || CLOTHES[k][0];
const dress = () => me.wear(wearing('tops'), wearing('bottoms'));
function bump(k) {                              // he hit a slab with his head: on to the next one
  const r = slabs.find(r => r.slab === k), all = CLOTHES[k], next = all[(all.indexOf(wearing(k)) + 1) % all.length];
  localStorage[k] = next.id; dress(); poof(s.x, s.y - (k === 'tops' ? 62 : 28)); for (const q of slabs) q.say = 0; r.upV = 330; r.say = 2; r.name = next.name;
}
function updateSlabs() {
  if (s.event === 'bump') bump(s.bump);
  for (const r of slabs) { r.upV += (-600 * r.up - 22 * r.upV) * DT; r.up += r.upV * DT; r.say -= DT; }
}
dress();

// ---- modes ----
function setMode(play) {
  auto = null;
  st.play = play; localStorage.playing = play ? 'yes' : 'no';
  route = st.goal = null; for (const k in keys) keys[k] = false;
  document.body.classList.toggle('play', play);
  $('#mode').textContent = play ? 'play mode' : 'mouse mode';
}
$('#modes small').textContent = touch ? 'tap to toggle' : 'press tab to toggle';
$('#mode').onclick = e => { setMode(!st.play); e.currentTarget.blur(); };

// ---- play mode ----
const keys = { l: false, r: false, d: false, j: false };
let taps = {}, spent = {};                     // so a tap shorter than a frame still counts. spent: held down, but done with till it's pressed again
const letGo = () => { for (const k in keys) { spent[k] = keys[k]; keys[k] = false; } taps = {}; };
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', KeyW: 'j', Space: 'j' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Tab' && !e.shiftKey && !e.target.closest?.('a,button')) { e.preventDefault(); if (!e.repeat) setMode(!st.play); return; }     // shift+tab still gets you to the links
  if (!st.play || e.target.closest?.('a,button')) return;
  if (e.code === 'KeyE' || e.code === 'Enter') { if (st.act?.wait) knock(); else if (st.near) enter(st.near); else if (st.thing) look(st.thing); else if (atBuzzer()) buzz(); }
  if (e.code === 'Escape' && st.open) look(st.open);
  const k = MAP[e.code]; if (k) { e.preventDefault(); if (!e.repeat) { taps[k] = true; spent[k] = false; } if (!spent[k]) keys[k] = true; }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const b of document.querySelectorAll('#pad button')) {
  const set = v => e => { e.preventDefault(); keys[b.dataset.k] = v; if (v) taps[b.dataset.k] = true; };
  b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false);
}

// ---- mouse mode ----
let auto = null;                                // what to do once he gets there
function go(goal) {
  auto = null;
  const a = st.act;
  if (a?.wait) { if (goal?.door === a.d) return knock(); comeOut(); }
  if (st.act) { if (st.act.out) st.next = goal; else if (goal?.door === a.d) arrive(a); return; }   // walking out: do it after. walking in: hurry up
  route = goal && plan(s, goal, L); tick = 0;
  st.goal = route && goal; if (!route) shrug = 1;
}
const toWorld = e => ({ x: view.x + e.clientX / scale, y: view.y + e.clientY / scale });
const doorAt = p => L.doors.find(d => Math.abs(p.x - d.x) < DOOR.w / 2 + 8 && p.y < d.y + 8 && p.y > d.y - DOOR.h - 40) || null;
const climbAt = p => (L.climbs || []).find(k => k.only && ((Math.abs(p.x - k.x) < 30 && p.y > k.top - 10 && p.y < k.y) || (k.dive && Math.abs(p.x - k.dive) < 66 && p.y > k.y - 60 && p.y < k.y)));
const thingAt = p => L.things?.find(({ hit: [x, y, w, h] }) => p.x > x - 4 && p.x < x + w + 4 && p.y > y && p.y < y + h);
const slabAt = p => slabs.find(r => p.x > r.x && p.x < r.x + r.w && p.y > r.y - 8 && p.y < r.y + r.h + 8);
canvas.onpointermove = e => { const p = toWorld(e); st.hover = doorAt(p) || thingAt(p) || slabAt(p) || climbAt(p); canvas.style.cursor = st.hover ? 'pointer' : ''; };
canvas.onpointerdown = e => {
  if (e.button) return;
  const p = toWorld(e), d = doorAt(p);
  if (st.play) { if (st.act?.wait) knock(); else if (d && d === st.near) enter(d); else if (st.thing && thingAt(p) === st.thing) look(st.thing); return; }
  const t = !d && thingAt(p); if (st.open) look(st.open); if (t) return go({ x: t.x, y: t.y, thing: t });
  const r = slabAt(p), c = climbAt(p);
  go(d ? { x: d.x, y: d.y, door: d } : r ? { ...goalAt(L, r.x + r.w / 2, r.y + r.h + 40), slab: r } : c ? { x: c.x, y: c.y, climb: c } : goalAt(L, p.x, p.y));
};
// The links up top are real links. In mouse mode, a click sends lil me instead.
for (const a of document.querySelectorAll('nav a')) a.onclick = e => {
  if (!a.dataset.door || st.play || still || !e.detail || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); const id = a.dataset.door, d = L.doors.find(d => d.id === id), k = L.climbs?.find(k => k.id === id);
  go(d ? { x: d.x, y: d.y, door: d } : k ? { x: k.x, y: k.y, climb: k } : { x: L.pole.x, y: 550, pole: true });
};

// Open what he's next to, or close it again
function look(t) { st.open = st.open === t ? null : t; L.show(st.open); }

const hrefOf = d => d.href || d.id + '/';
function leave(href) {
  if (st.gone) return;
  location.href = href; st.gone = true;
}
// Doors to other websites open in a new tab, and he stays in there till you fetch him
const outside = d => /^(https?|mailto):/.test(hrefOf(d));
function openTab(d) {                           // false if the browser blocked it
  const href = hrefOf(d); if (href.startsWith('mailto:')) { location.href = href; return true; }
  const w = open(href, '_blank'); if (w) w.opener = null; return !!w;
}
function arrive(a) {
  if (a.wait) return;
  if (outside(a.d)) { a.t = 2; a.wait = true; a.blocked = !openTab(a.d); } else leave(hrefOf(a.d));
}
function comeOut() { const d = st.act.d; s.x = d.x; st.act = { d, t: 0, k: 1, out: true, inside: true }; }
function knock() { if (st.act.blocked) st.act.blocked = !openTab(st.act.d); else comeOut(); }
function enter(d) {
  if (st.act) { if (!st.act.out && st.act.d === d) arrive(st.act); return; }
  route = st.goal = null;
  if (still && outside(d)) return openTab(d);
  sessionStorage[FROM] = d.id;
  if (still) return leave(hrefOf(d));
  st.act = { d, t: 0, k: 0, x0: s.x, inside: false };
}
// In: heaves it open, steps round it and hops out of sight, it swings shut. Out: saunters back into view.
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function updateDoors() {
  const a = st.act;
  if (a && !a.wait) {
    a.t += DT;
    if (a.out) { a.k = 1 - ease((a.t - .12) / .6); a.inside = a.k > .6; if (a.t > .75) { st.act = null; if (st.next && !st.play) go(st.next); st.next = null; } }
    else { a.inside = a.t > WALK.turn; if (a.t > (outside(a.d) ? 1.75 : 2)) arrive(a); }
  }
  for (const d of L.doors) {
    const to = a?.d === d ? (a.out ? +(a.t > 0) : a.t > .62 && a.t < 1.62 ? 1 : 0) : st.near === d || st.hover === d ? .14 : 0;
    d.swing += ((to - d.open) * (a ? 130 : 190) - d.swing * 19) * DT; d.open += d.swing * DT;
    if (d.open < 0) { d.open = 0; d.swing *= -.3; }
  }
}
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// Get to the top, slam the buzzer
function buzz() {
  st.buzz.ready = false; st.buzz.wait = .22; s.face = Math.sign(L.buzzer.x - s.x) || s.face; s.vx = 0;
  letGo(); if (st.goal && !st.goal.door) route = st.goal = null;      // stands still for the dance
  me.hitBuzzer();
}
const atBuzzer = () => L.buzzer && s.ground && !s.fall && Math.abs(s.x - L.buzzer.x) < 46 && Math.abs(s.y - L.buzzer.y) < 4;
function updateBuzzer() {
  const z = st.buzz;
  if (z.wait > 0 && (z.wait -= DT) <= 0) { z.t = 1.5; z.down = 1; confetti(L.buzzer.x, L.buzzer.y - 60); }     // his hand lands
  z.t = Math.max(0, z.t - DT); if (z.t < 1.1) z.down += (0 - z.down) * .06;
  if (z.ready && atBuzzer()) buzz();
  if (s.x > -170) z.ready = true;
}
// The bar goes where he takes it, then drops back to the bottom rung
function updateBar() {
  if (!L.ladder) return;
  const rest = L.ladder.rungs[0], held = s.hold === 2 || s.hold === 3;
  if (held) { st.bar = s.bar; barV = 0; st.barTilt = s.to > s.rung && s.t > .46 ? Math.sin((s.t - .46) * 11) * 7 * (1 - s.t) * 2 : st.barTilt * .9; }
  else { barV += 1600 * DT; st.bar += barV * DT; if (st.bar > rest) { st.bar = rest; barV *= -.3; if (Math.abs(barV) < 40) barV = 0; } st.barTilt *= .9; }
}
function updateTip() {
  const k = L.climbs?.[s.on], b = L.ladder, a = st.act, say = (t, x, y, big) => { st.tip = [t, x, y]; st.shout = big; }; st.tip = null;
  if (a?.wait) { const go = touch ? 'tap the door' : st.play ? 'press E' : 'click the door'; return say(a.blocked ? go + ' to open ' + a.d.id : go + ' to come out', a.d.x, a.d.y - 166); }
  if (!st.play) return;
  if (s.hold === 2 && s.to === s.rung) { if (s.rung === b.rungs.length - 1) say('left or right to fly off', b.x, st.bar + 142); else if (!s.rung) say('jump to climb, down to drop', b.x, st.bar + 142); }
  else if (s.hold === 4 && k.kind === 'ladder' && s.y <= k.top && s.t > .25) say('jump!', s.x, s.y - 116);
  else if (s.hold === 4 && swinging(s, k)) { const t = cue(s); if (t) say(t, k.moves.at(-1).hands[0][0] - 30, 450, t === 'jump!'); }
  else if (s.ground) for (const q of L.climbs || []) if (Math.abs(s.x - q.x) < 34 && Math.abs(s.y - q.y) < 4) say('up to climb', s.x + 76, s.y - 84);
}
// Down the pole, up the rope, through the table
function updateClimbs() {
  st.on = s.hold === 4 && !(s.y <= me.on.top) ? me.on : null;
  if (s.hold === 5 && L.pole.href && s.y > 1000) { sessionStorage[FROM] = 'pole'; leave(L.pole.href); }
  if (s.event === 'out') { const [k, v] = me.on.from; sessionStorage[k] = v; leave(me.on.href); }
  if (s.event === 'crash' && !st.table) { st.table = DT; splinters(s.x, s.y); st.shake = .35; }
  else if (st.table && (st.table += DT) > 5 && !s.fall && s.hold !== 4) { st.table = 0; poof(L.table.x, L.table.y - 26); }   // somebody brings out a new one
}

// ---- loop ----
let whole;
function resize() {
  const r = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * r; canvas.height = innerHeight * r;
  whole = L.room && innerWidth >= 700;          // rooms fit on the screen, unless it's a phone
  scale = Math.max(.55, whole ? Math.min(innerHeight / 700, innerWidth / 1290) : Math.min(innerHeight / 720, innerWidth / 620)); canvas.r = r;
}
addEventListener('resize', resize); resize();
const IDLE = { l: false, r: false, d: false, j: false };
// In mouse mode he does the whole bit by himself: up, a second to take it in, and off
function climber(k) {
  let n = 0, top = 0;
  return () => {
    if (s.fall || st.gone || (s.ground && n > 60)) { auto = null; return IDLE; }
    if (s.hold === 4 && s.y <= k.top) return { ...IDLE, j: ++top > 85 };
    return { ...IDLE, j: ++n > 12 };
  };
}
const JUMP = Array.from({ length: 45 }, (_, i) => i < 12 ? IDLE : { ...IDLE, j: true });    // stop, then straight up

function update() {
  let input = st.play ? { ...keys, ...taps } : IDLE;
  if (st.act?.wait && Object.keys(taps).length) comeOut();
  taps = {};
  if (auto) input = auto();
  if (route) {
    input = route[tick++];
    if (!input) { const g = st.goal; route = st.goal = null; input = IDLE; if (g?.door) enter(g.door); else if (g?.thing) { if (st.open !== g.thing) look(g.thing); } else if (g?.slab) { route = JUMP; tick = 0; } else if (g?.climb) auto = climber(g.climb); }
  }
  if (st.open && L.room === 'vinyl') me.cheer = .3;          // can't help himself
  if (!st.act) step(s, input, L);
  else {
    const { d, t, out, x0 } = st.act; s.event = ''; s.vx = 0; s.brake = s.skid = s.slide = false;
    if (!out) { s.x = d.x + (x0 - d.x) * (1 - ease(t / .3)) + WALK.x(t); s.face = t < WALK.turn ? 1 : -1; }
  }
  const [kx, ky] = st.act ? onDoor(st.act.d, ...KNOB) : [];
  me.hands = hands(s, L); me.on = L.climbs?.[s.on];
  me.update(st.act ? { ...s, ground: true, brake: false, skid: false, slide: false, vx: 0, door: { out: st.act.out, t: st.act.t, knob: !st.act.out && st.act.t > .46 && st.act.t < .92 && [kx - s.x, ky - s.y] } } : s, DT);
  updateFx(s, DT); updateDoors(); updateBar(); updateBuzzer(); updateSlabs(); updateClimbs(); updateTip();
  st.near = s.ground && L.doors.find(d => Math.abs(d.x - s.x) < 42 && Math.abs(d.y - s.y) < 4) || null;
  st.thing = !st.near && !st.act && s.ground && L.things?.find(t => Math.abs(t.x - s.x) < Math.min(40, t.room / 2) && Math.abs(t.y - s.y) < 4) || null;
  if (st.open && (st.act || Math.hypot(st.open.x - s.x, st.open.y - s.y) > 150)) look(st.open);       // wandered off
  if (L.void && s.y > L.void.y) leave(L.void.href);
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; acc += dt; st.t += dt;
  let px = s.x, py = s.y;
  while (acc >= DT) { px = s.x; py = s.y; update(); acc -= DT; }
  const a = acc / DT, x = px + (s.x - px) * a, y = py + (s.y - py) * a;
  shrug = Math.max(0, shrug - dt); 
  fade = (st.act && !st.act.out && st.act.t > 1.72 && !outside(st.act.d)) || st.gone || (s.hold === 5 && L.pole.href && s.y > 820) || (s.hold === 4 && me.on.kind === 'rope' && s.y < me.on.top + 40) ? Math.min(1, fade + dt * 5) : Math.max(0, fade - dt * 5);

  const w = innerWidth / scale, h = innerHeight / scale, q = 1 - Math.exp(-dt * 5);
  cam.x += (x + s.vx * .28 - cam.x) * q; cam.y += (Math.min(y, 760) - 90 - cam.y) * q;
  camMin += ((L.peek && x >= 0 ? L.peek : L.left) - camMin) * q;
  view = { w, h, x: Math.max(camMin, cam.x - w / 2), y: whole ? 700 - h : cam.y - h * .58 };
  if (st.shake > 0) { st.shake -= dt; view.y += Math.sin(st.shake * 90) * st.shake * 26; }
  if (L.right) view.x = w > L.right - L.left ? (L.left + L.right - w) / 2 : Math.min(view.x, L.right - w);
  if (st.open) L.place(view, scale);
  const k = scale * canvas.r; c.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
  drawWorld(c, view, st, () => me.fists(c), () => {
    drawFx(c);
    const a = st.act; if (!a) return me.draw(c, x, y);
    if (!a.out && a.t > WALK.gone) return;
    const z = 1 - .2 * a.k; c.save();
    if (!a.out && a.inside) { c.beginPath(); c.rect(a.d.x - DOOR.w / 2, a.d.y - 400, 400, 420); c.clip(); }     // slips behind the frame
    c.translate(x, y - 3 * a.k); c.scale(z, z); me.draw(c, 0, 0); c.restore();
  });
  if (shrug) { c.fillStyle = '#d33'; c.textAlign = 'center'; c.font = 'bold 30px "Times New Roman",serif'; c.fillText("can't get there", x, y - 118); }
  if (fade > 0) { c.globalAlpha = fade; c.fillStyle = L.paper || '#fffdf6'; c.fillRect(view.x, view.y, w, h); c.globalAlpha = 1; }
  requestAnimationFrame(frame);
}
if (L.ink) {                                    // dark room: he gets a thin light edge, or you'd lose him
  const his = me.draw.bind(me), a = document.createElement('canvas'), b = document.createElement('canvas'), ca = a.getContext('2d'), cb = b.getContext('2d');
  me.draw = (c, x, y) => {
    const k = c.getTransform().a, n = Math.ceil(300 * k); if (a.width !== n) a.width = a.height = b.width = b.height = n; else { ca.setTransform(1, 0, 0, 1, 0, 0); ca.clearRect(0, 0, n, n); cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, n, n); }
    ca.setTransform(k, 0, 0, k, 150 * k, 200 * k); his(ca, 0, 0); cb.drawImage(a, 0, 0); cb.globalCompositeOperation = 'source-in'; cb.fillStyle = '#fffdf6'; cb.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) c.drawImage(b, x - 150 + 1.8 * Math.cos(i * .785), y - 200 + 1.8 * Math.sin(i * .785), 300, 300); c.drawImage(a, x - 150, y - 200, 300, 300);
  };
}
me.update(s, 0);
if (asked) look(asked);
setMode(localStorage.playing !== 'no');
window.lilme = { s, st, L, me, get route() { return route; } };   // poke at him from the console
requestAnimationFrame(frame);
