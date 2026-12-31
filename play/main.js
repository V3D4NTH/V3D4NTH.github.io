import L from './level.js';
import { step, spawn, DT } from './physics.js';
import { plan, goalAt } from './nav.js';
import { LilMe, loadArt } from './character.js';
import { makeWorld, DOOR } from './world.js';
import { updateFx, drawFx, confetti } from './fx.js';

const $ = q => document.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const drawWorld = makeWorld(L), me = new LilMe(await loadArt());

// come back out of the door you went into
const back = L.doors.find(d => d.id === sessionStorage.from); delete sessionStorage.from;
const s = spawn(...(back ? [back.x, back.y] : L.start));
const st = { t: 0, still, touch, play: false, near: null, hover: null, goal: null, act: null, bar: L.ladder.rungs[0], barTilt: 0, tip: '', buzz: { down: 0, t: 0, ready: true } };
let barV = 0;
for (const d of L.doors) { d.open = d === back ? 1 : 0; d.swing = 0; }
if (back && !still) st.act = { d: back, t: 0, out: true, k: 1, inside: true };
let route = null, tick = 0, shrug = 0, fade = back ? 1 : 0, camMin = -215, cam = { x: s.x, y: s.y - 120 }, view, scale;

// ---- modes ----
function setMode(play) {
  st.play = play; localStorage.mode = play ? 'play' : 'mouse';
  route = st.goal = null; for (const k in keys) keys[k] = false;
  document.body.classList.toggle('play', play);
  $('#mode').textContent = play ? 'play mode' : 'mouse mode';
  $('#hint').textContent = !play ? 'click a door, or anywhere' : touch ? '' : 'arrows / WASD, keep running to build speed, down to slide, E to enter';
}
$('#mode').onclick = e => { setMode(!st.play); e.currentTarget.blur(); };

// ---- play mode ----
const keys = { l: false, r: false, d: false, j: false };
let taps = {};                                 // so a tap shorter than a frame still counts
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', KeyW: 'j', Space: 'j' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) return setMode(!st.play);
  if (!st.play || e.target.closest?.('a,button')) return;
  if (e.code === 'KeyE' || e.code === 'Enter') { if (st.near) enter(st.near); else if (atBuzzer()) buzz(); }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; if (!e.repeat) taps[MAP[e.code]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const b of document.querySelectorAll('#pad button')) {
  const set = v => e => { e.preventDefault(); keys[b.dataset.k] = v; if (v) taps[b.dataset.k] = true; };
  b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false);
}

// ---- mouse mode ----
function go(goal) {
  if (st.act) { if (st.act.out) st.next = goal; return; }   // still walking out: do it after
  route = goal && plan(s, goal, L); tick = 0;
  st.goal = route && goal; if (!route) shrug = 1;
}
const toWorld = e => ({ x: view.x + e.clientX / scale, y: view.y + e.clientY / scale });
const doorAt = p => L.doors.find(d => Math.abs(p.x - d.x) < DOOR.w / 2 + 8 && p.y < d.y + 8 && p.y > d.y - DOOR.h - 40) || null;
canvas.onpointermove = e => { st.hover = doorAt(toWorld(e)); canvas.style.cursor = st.hover ? 'pointer' : ''; };
canvas.onpointerdown = e => {
  if (e.button) return;
  const p = toWorld(e), d = doorAt(p);
  if (st.play) { if (d && d === st.near) enter(d); return; }
  go(d ? { x: d.x, y: d.y, door: d } : goalAt(L, p.x, p.y));
};
// The links up top are real links. In mouse mode, a click sends lil me instead.
for (const a of document.querySelectorAll('nav a')) a.onclick = e => {
  if (st.play || still || !e.detail || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); const d = L.doors.find(d => d.id === a.dataset.door); go({ x: d.x, y: d.y, door: d });
};

function leave(href) { if (!st.gone) { st.gone = true; location.href = href; } }
function enter(d) {
  if (st.act) return;
  route = st.goal = null; sessionStorage.from = d.id;
  if (still) return leave(d.id + '/');
  st.act = { d, t: 0, k: 0, x0: s.x, inside: false }; s.face = Math.sign(d.x - s.x) || s.face;
}
// In: door swings open, he walks through, it shuts behind him. Out: the same backwards.
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function updateDoors() {
  const a = st.act;
  if (a) {
    a.t += DT;
    if (a.out) { a.k = 1 - ease((a.t - .12) / .45); a.inside = a.k > .6; if (a.t > .6) { st.act = null; if (st.next && !st.play) go(st.next); st.next = null; } }
    else { a.k = ease((a.t - .2) / .42); a.inside = a.k > .6; if (a.t > 1.02) leave(a.d.id + '/'); }
  }
  for (const d of L.doors) {
    const to = a?.d === d ? (a.out ? 1 : a.t < .6 ? 1 : 0) : st.near === d || st.hover === d ? .14 : 0;
    d.swing += ((to - d.open) * 190 - d.swing * 19) * DT; d.open += d.swing * DT;
    if (d.open < 0) { d.open = 0; d.swing *= -.3; }
  }
}
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// Get to the top, slam the buzzer
function buzz() {
  st.buzz.ready = false; st.buzz.wait = .22; s.face = Math.sign(L.buzzer.x - s.x) || s.face; s.vx = 0;
  me.hitBuzzer();
}
const atBuzzer = () => s.ground && !s.fall && Math.abs(s.x - L.buzzer.x) < 46 && Math.abs(s.y - L.buzzer.y) < 4;
function updateBuzzer() {
  const z = st.buzz;
  if (z.wait > 0 && (z.wait -= DT) <= 0) { z.t = 1.5; z.down = 1; confetti(L.buzzer.x, L.buzzer.y - 60); }     // his hand lands
  z.t = Math.max(0, z.t - DT); if (z.t < 1.1) z.down += (0 - z.down) * .06;
  if (z.ready && atBuzzer()) buzz();
  if (s.x > -170) z.ready = true;
}
// The bar goes where he takes it, then drops back to the bottom rung
function updateBar() {
  const rest = L.ladder.rungs[0], held = s.hold > 1;
  if (held) { st.bar = s.bar; barV = 0; st.barTilt = s.to > s.rung && s.t > .46 ? Math.sin((s.t - .46) * 11) * 7 * (1 - s.t) * 2 : st.barTilt * .9; }
  else { barV += 1600 * DT; st.bar += barV * DT; if (st.bar > rest) { st.bar = rest; barV *= -.3; if (Math.abs(barV) < 40) barV = 0; } st.barTilt *= .9; }
  st.tip = !st.play || s.hold !== 2 || s.to !== s.rung ? '' : s.rung === L.ladder.rungs.length - 1 ? 'left or right to fly off' : s.rung ? '' : 'jump to climb, down to drop';
}

// ---- loop ----
function resize() {
  const r = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * r; canvas.height = innerHeight * r;
  scale = Math.max(.55, Math.min(innerHeight / 720, innerWidth / 620)); canvas.r = r;
}
addEventListener('resize', resize); resize();
const IDLE = { l: false, r: false, d: false, j: false };

function update() {
  let input = st.play ? { ...keys, ...taps } : IDLE;
  taps = {};
  if (route) {
    input = route[tick++];
    if (!input) { const d = st.goal?.door; route = st.goal = null; input = IDLE; if (d) enter(d); }
  }
  if (!st.act) step(s, input, L);
  else { s.event = ''; s.vx = 0; if (!st.act.out) s.x = st.act.x0 + (st.act.d.x - st.act.x0) * st.act.k; }
  const walking = st.act && st.act.k > .02 && st.act.k < .98;
  me.update(st.act ? { ...s, ground: true, brake: false, skid: false, slide: false, vx: walking ? 170 * s.face : 0 } : s, DT);
  updateFx(s, DT); updateDoors(); updateBar(); updateBuzzer();
  st.near = s.ground && L.doors.find(d => Math.abs(d.x - s.x) < 42 && Math.abs(d.y - s.y) < 4) || null;
  if (s.y > L.void.y) leave(L.void.href);
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; acc += dt; st.t += dt;
  let px = s.x, py = s.y;
  while (acc >= DT) { px = s.x; py = s.y; update(); acc -= DT; }
  const a = acc / DT, x = px + (s.x - px) * a, y = py + (s.y - py) * a;
  shrug = Math.max(0, shrug - dt); 
  fade = st.act && !st.act.out && st.act.t > .8 ? Math.min(1, fade + dt * 5) : Math.max(0, fade - dt * 5);

  const w = innerWidth / scale, h = innerHeight / scale, q = 1 - Math.exp(-dt * 5);
  cam.x += (x + s.vx * .28 - cam.x) * q; cam.y += (Math.min(y, 760) - 90 - cam.y) * q;
  camMin += ((x < 0 ? L.left : -215) - camMin) * q;
  view = { w, h, x: Math.max(camMin, cam.x - w / 2), y: cam.y - h * .58 };
  const k = scale * canvas.r; c.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
  drawWorld(c, view, st, () => {
    drawFx(c);
    const a = st.act; if (!a) return me.draw(c, x, y);
    const z = 1 - .15 * a.k; c.save(); c.translate(x, y - 3 * a.k); c.scale(z, z); me.draw(c, 0, 0); c.restore();
  });
  if (shrug) { c.fillStyle = '#d33'; c.textAlign = 'center'; c.font = 'bold 30px "Times New Roman",serif'; c.fillText("can't get there", x, y - 118); }
  if (fade > 0) { c.fillStyle = `rgba(255,253,246,${fade})`; c.fillRect(view.x, view.y, w, h); }
  requestAnimationFrame(frame);
}
me.update(s, 0);
setMode(localStorage.mode === 'play');
window.lilme = { s, st, L, get route() { return route; } };   // poke at him from the console
requestAnimationFrame(frame);
