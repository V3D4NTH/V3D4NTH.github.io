// The whole world is this one object. y goes down. Lil me is 100 tall.
export default {
  id: 'home', peek: -215,                     // peek: how far left you can see before going over the wall
  start: [170, 600],
  left: -400,                                 // edge of the paper
  ground: [[60, 600], [300, 600], [420, 550], [510, 510], [590, 510], [690, 565], [810, 640], [3140, 640], [3270, 600], [3360, 550]],
  curves: [                                   // warped walls. x,y: where the bend starts. dir: which way it faces up
    { x: 60, y: 600, r: 240, dir: -1, up: 150 },   // up: sheer wall above the bend. grab the lip to get over
    { x: 2560, y: 640, r: 210, dir: 1, max: 2.45, g: 0.25,      // max: how far it curls over (radians). g: how heavy he is on it
      throws: [                               // it flips you off the end. how fast you hit it decides where you land
        { under: 730, x: 2325, y: 385 },
        { under: 850, x: 2105, y: 265 },
        { under: 1e9, x: 2370, y: 145 },
      ],
      outline: [[2690, 45], [2850, 45], [2850, 640]] },
  ],
  // slab: bump it with your head to change clothes
  solids: [                                   // walls: collide on every side, wall-jumpable unless slick
    { x: -400, y: 210, w: 220, h: 450 },
    { x: 159, y: 377, w: 92, h: 38, slab: 'tops' },
    { x: 299, y: 377, w: 92, h: 38, slab: 'bottoms' },
    { x: 1340, y: 200, w: 40, h: 290 },
    { x: 1540, y: 250, w: 260, h: 240 },
    { x: 2770, y: 45, w: 80, h: 595, slick: true, hidden: true },     // the back of the overhang
    { x: 2690, y: 45, w: 100, h: 220, slick: true, hidden: true },
  ],
  ladder: { x: 1460, rungs: [430, 330, 230, 130] },   // salmon ladder, bottom rung first
  platforms: [                                // one-way: jump up through them
    { x: 2020, y: 510, w: 150 },
    { x: 2250, y: 385, w: 150 },
    { x: 2030, y: 265, w: 150 },
    { x: 2270, y: 145, w: 240 },
    { x: 2852, y: 490, w: 110 },              // the way back over from the deep end
    { x: 2852, y: 330, w: 110 },
    { x: 2852, y: 180, w: 110 },
  ],
  doors: [
    { id: 'blog', label: 'i write', x: 920, y: 640, color: '#f2c14e' },
    { id: 'photos', x: 1690, y: 250, color: '#e4572e' },
    { id: 'socials', x: 2420, y: 145, color: '#4a90c2' },
  ],
  buzzer: { x: -330, y: 210 },
  signs: [{ x: 3070, y: 640, arrow: true }],
  // hints for mouse mode: some places only make sense by way of somewhere else
  detours: [
    { from: [-180, 9999], to: [-400, -180], via: [540, 510] },          // run-up for the warped wall
    { from: [-400, 2680], to: [2690, 9999], via: [2480, 145] },         // over the overhang from socials
  ],
  climbs: [{ id: 'ladder', kind: 'ladder', x: 1050, y: 640, top: 385, dive: 1210, only: true }],     // only: mouse mode keeps off it unless you click it
  table: { x: 1210, y: 640 },
  pole: { x: 3425, top: 250, href: 'stuff/', rope: 3500, mast: [3245, 612] },       // off the deep end. both hang off a mast. rope: the way back up
  void: { y: 1300, href: '/404.html' },      // miss the pole and you're off the edge of the map
};
