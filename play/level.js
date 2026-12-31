// The whole world is this one object. y goes down. Lil me is 100 tall.
export default {
  start: [170, 600],
  ground: [[0, 600], [360, 600], [500, 550], [610, 510], [710, 510], [820, 565], [950, 640], [2820, 640], [2960, 600], [3060, 550]],
  solids: [                                   // walls: collide on every side, wall-jumpable
    { x: 1340, y: 200, w: 40, h: 290 },
    { x: 1540, y: 250, w: 260, h: 240 },
  ],
  platforms: [                                // one-way: jump up through them
    { x: 2020, y: 510, w: 150 },
    { x: 2250, y: 385, w: 150 },
    { x: 2030, y: 265, w: 150 },
    { x: 2270, y: 145, w: 240 },
  ],
  doors: [
    { id: 'blog', x: 1060, y: 640, color: '#f2c14e' },
    { id: 'photos', x: 1690, y: 250, color: '#e4572e' },
    { id: 'socials', x: 2420, y: 145, color: '#4a90c2' },
  ],
  signs: [{ x: 2720, y: 640, text: '???' }],
  void: { y: 1300, href: '/404.html' },      // fall off the edge of the map
};
