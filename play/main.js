import L from './level.js';
import { step, spawn, DT } from './physics.js';
import { plan, goalAt } from './nav.js';
import { LilMe, loadArt } from './character.js';
import { makeWorld, DOOR } from './world.js';

const $ = q => document.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const drawWorld = makeWorld(L), me = new LilMe(await loadArt());

// come back out of the door you went into
const back = L.doors.find(d => d.id === sessionStorage.from); delete sessionStorage.from;
const s = spawn(...(back ? [back.x, back.y] : L.start));
const st = { t: 0, still, touch, play: false, near: null, hover: null, goal: null, entering: null };
let route = null, tick = 0, shrug = 0, fade = 0, cam = { x: s.x, y: s.y - 120 }, view, scale;

// ---- modes ----
function setMode(play) {
  st.play = play; localStorage.mode = play ? 'play' : 'mouse';
  route = st.goal = null; for (const k in keys) keys[k] = false;
  document.body.classList.toggle('play', play);
  $('#mode').textContent = play ? 'play mode' : 'mouse mode';
  $('#hint').textContent = !play ? 'click a door, or anywhere' : touch ? '' : 'arrows / WASD, down to slide, E to enter';
}
$('#mode').onclick = e => { setMode(!st.play); e.currentTarget.blur(); };

// ---- play mode ----
const keys = { l: false, r: false, d: false, j: false };
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', KeyW: 'j', Space: 'j' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) return setMode(!st.play);
  if (!st.play || e.target.closest?.('a,button')) return;
  if (e.code === 'KeyE' || e.code === 'Enter') { if (st.near) enter(st.near); }
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const b of document.querySelectorAll('#pad button')) {
  const set = v => e => { e.preventDefault(); keys[b.dataset.k] = v; };
  b.onpointerdown = set(true); b.onpointerup = b.onpointercancel = b.onpointerleave = set(false);
}

// ---- mouse mode ----
function go(goal) {
  if (st.entering) return;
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
function enter(d) { if (!st.entering) { st.entering = d; route = st.goal = null; sessionStorage.from = d.id; setTimeout(leave, 480, d.id + '/'); } }
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// ---- loop ----
function resize() {
  const r = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * r; canvas.height = innerHeight * r;
  scale = Math.max(.55, Math.min(innerHeight / 720, innerWidth / 620)); canvas.r = r;
}
addEventListener('resize', resize); resize();
const IDLE = { l: false, r: false, d: false, j: false };

function update() {
  let input = st.play ? keys : IDLE;
  if (route) {
    input = route[tick++];
    if (!input) { const d = st.goal?.door; route = st.goal = null; input = IDLE; if (d) enter(d); }
  }
  if (!st.entering) step(s, input, L); else s.event = '';
  me.update(st.entering ? { ...s, vx: 0 } : s, DT);
  st.near = s.ground && L.doors.find(d => Math.abs(d.x - s.x) < 42 && Math.abs(d.y - s.y) < 4) || null;
  if (s.y > L.void.y) leave(L.void.href);
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; acc += dt; st.t += dt;
  let px = s.x, py = s.y;
  while (acc >= DT) { px = s.x; py = s.y; update(); acc -= DT; }
  const a = acc / DT, x = px + (s.x - px) * a, y = py + (s.y - py) * a;
  shrug = Math.max(0, shrug - dt); if (st.entering) fade = Math.min(1, fade + dt * 2.4);

  const w = innerWidth / scale, h = innerHeight / scale, q = 1 - Math.exp(-dt * 5);
  cam.x += (x + s.vx * .28 - cam.x) * q; cam.y += (Math.min(y, 760) - 90 - cam.y) * q;
  view = { w, h, x: Math.max(0, cam.x - w / 2), y: cam.y - h * .58 };
  const k = scale * canvas.r; c.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
  drawWorld(c, view, st);
  c.globalAlpha = 1 - fade; me.draw(c, x, y); c.globalAlpha = 1;
  if (shrug) { c.fillStyle = '#d33'; c.textAlign = 'center'; c.font = 'bold 30px "Times New Roman",serif'; c.fillText("can't get there", x, y - 118); }
  if (fade > .4) { c.fillStyle = `rgba(255,253,246,${(fade - .4) / .6})`; c.fillRect(view.x, view.y, w, h); }
  requestAnimationFrame(frame);
}
me.update(s, 0);
setMode(localStorage.mode === 'play');
window.lilme = { s, st, L, get route() { return route; } };   // poke at him from the console
requestAnimationFrame(frame);
