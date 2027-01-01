// Scribbly puffs of dust.
const puffs = [];
let wait = 0, paper = [];
export function confetti(x, y) {
  for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 300 + Math.random() * 520; paper.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.6 + Math.random(), turn: Math.random() * 6, col: ['#f2c14e', '#e4572e', '#4a90c2', '#1b1b1b'][i % 4] }); }
}
export const poof = (x, y) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.3; puff(x + Math.cos(a) * 16, y + Math.sin(a) * 26, Math.cos(a) * 130, Math.sin(a) * 90, 7 + Math.random() * 7); } };
export function splinters(x, y) {
  for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = 180 + Math.random() * 480; paper.push({ x: x + (Math.random() - .5) * 90, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .7 + Math.random() * .6, turn: Math.random() * 6, col: i % 3 ? '#b98a56' : '#1b1b1b' }); }
}
const puff = (x, y, vx, vy, r) => puffs.push({ x, y, vx, vy, r, t: 0, life: .3 + Math.random() * .25, turn: Math.random() * 6 });
const burst = (s, n, spread) => { for (let i = 0; i < n; i++) puff(s.x + (Math.random() - .5) * 24, s.y - 4, (Math.random() - .5) * spread, -Math.random() * 60, 5 + Math.random() * 5); };

export function updateFx(s, dt) {
  const v = Math.abs(s.vx);
  if (s.event === 'land') burst(s, 6, 260);
  if (s.event === 'jump' || s.event === 'walljump') burst(s, 3, 140);
  if (s.event === 'backflip') burst(s, 7, 240);
  if (s.event === 'grab') burst({ x: s.x, y: s.y - 90 }, 4, 90);
  if (s.event === 'catch' || s.event === 'clank') { burst({ x: s.x - 58, y: s.y - 106 }, 2, 90); burst({ x: s.x + 58, y: s.y - 106 }, 2, 90); }
  if (s.h > 0 && !s.hold && !s.fall && (wait -= dt) <= 0) { wait = .05; puff(s.x + s.kd * 12, s.y - 5, -s.kd * 40, 60, 4); }
  if (s.event === 'flop') burst(s, 5, 160);
  if (s.fall === 1 && s.t > .3 && (wait -= dt) <= 0) { wait = .09; puff(s.x, s.y, -s.kd * 30, -20, 4); }
  if (s.event === 'throw') burst(s, 5, 160);
  if (s.fall === 2 && s.t > 1.4 && s.t < 2.15 && (wait -= dt) <= 0) { wait = .06; puff(s.x + (Math.random() - .5) * 34, s.y - 20 - Math.random() * 40, (Math.random() - .5) * 90, -20, 4 + Math.random() * 4); }   // dusting off
  for (const p of paper) { p.t += dt; p.vy += 900 * dt; p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += 9 * dt; }
  paper = paper.filter(p => p.t < p.life);
  const rate = !s.ground ? 0 : s.skid ? .018 : s.slide && v > 120 ? .035 : s.brake && v > 160 ? .03 : v > 720 ? .07 : 0;
  if (rate && (wait -= dt) <= 0) { wait = rate; puff(s.x + Math.sign(s.vx) * (s.skid ? 22 : -10), s.y - 5, s.vx * .25, -30 - Math.random() * 60, 4 + Math.random() * 6); }
  for (let i = puffs.length; i--;) { const p = puffs[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; if (p.t > p.life) puffs.splice(i, 1); }
}
export function drawFx(c) {
  c.strokeStyle = '#1b1b1b'; c.lineWidth = 1.8;
  for (const p of puffs) { const k = p.t / p.life; c.globalAlpha = 1 - k; c.beginPath(); c.arc(p.x, p.y, p.r * (.5 + k), p.turn, p.turn + 5); c.stroke(); }
  c.globalAlpha = 1;
  for (const p of paper) { c.save(); c.translate(p.x, p.y); c.rotate(p.turn); c.scale(1, Math.cos(p.turn * 1.7)); c.fillStyle = p.col; c.fillRect(-5, -3, 10, 6); c.restore(); }
}
