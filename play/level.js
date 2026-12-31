// The whole world is this one object. y goes down. Lil me is 100 tall.
export default {
  start: [170, 600],
  left: -400,                                 // edge of the paper
  ground: [[60, 600], [300, 600], [420, 550], [510, 510], [590, 510], [690, 565], [810, 640], [3060, 640], [3200, 600], [3300, 550]],
  curves: [                                   // warped walls. x,y: where the bend starts. dir: which way it faces up
    { x: 60, y: 600, r: 240, dir: -1, up: 150 },   // up: sheer wall above the bend. grab the lip to get over
    { x: 2560, y: 640, r: 240, dir: 1 },
  ],
  solids: [                                   // walls: collide on every side, wall-jumpable
    { x: -400, y: 210, w: 220, h: 450 },
    { x: 1340, y: 200, w: 40, h: 290 },
    { x: 1540, y: 250, w: 260, h: 240 },
    { x: 2800, y: 400, w: 150, h: 240 },
  ],
  ladder: { x: 1460, rungs: [430, 330, 230, 130] },   // salmon ladder, bottom rung first
  platforms: [                                // one-way: jump up through them
    { x: 2020, y: 510, w: 150 },
    { x: 2250, y: 385, w: 150 },
    { x: 2030, y: 265, w: 150 },
    { x: 2270, y: 145, w: 240 },
  ],
  doors: [
    { id: 'blog', x: 920, y: 640, color: '#f2c14e' },
    { id: 'photos', x: 1690, y: 250, color: '#e4572e' },
    { id: 'socials', x: 2420, y: 145, color: '#4a90c2' },
  ],
  signs: [{ x: 3010, y: 640, text: '???' }, { x: -300, y: 210, text: 'hi' }],
  void: { y: 1300, href: '/404.html' },      // fall off the edge of the map
};
