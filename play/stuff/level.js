// The lair of stuff i like. Down the bat pole, up the rock face, home by the rope.
export default {
  id: 'stuff', arrive: 'pole', start: [140, 640],
  left: 0, right: 1500,
  ground: [[0, 640], [1500, 640]],
  curves: [], detours: [], signs: [], platforms: [],
  solids: [
    { x: -40, y: -700, w: 60, h: 1400 }, { x: 1480, y: -700, w: 60, h: 1400 },
    { x: 935, y: 300, w: 565, h: 340, slick: true, hidden: true },       // the rock, roughly
    { x: 700, y: 200, w: 800, h: 95, slick: true, hidden: true },
  ],
  rocks: [[[934, 640], [922, 600], [928, 560], [908, 500], [932, 440], [906, 384], [880, 338], [838, 322], [792, 294], [742, 272], [708, 238], [700, 200], [1480, 200]]],
  pole: { x: 140, top: -700 },
  climbs: [
    { id: 'rope', kind: 'rope', x: 270, y: 640, top: -160, only: true, href: '../', from: ['from:home', 'pole'] },
    { id: 'rock', kind: 'rock', lip: [700, 200], holds: [               // dyno: he has to jump for the lip from here
      { x: 926, y: 548 }, { x: 910, y: 496 }, { x: 930, y: 440 }, { x: 906, y: 386 }, { x: 852, y: 328, roof: true }, { x: 796, y: 296, roof: true, dyno: true }] },
  ],
  doors: [
    { id: 'projector', label: 'projector room', x: 450, y: 640, color: '#8e6bbf' },
    { id: 'library', x: 640, y: 640, color: '#5f9e6e' },
    { id: 'jukebox', x: 1020, y: 200, color: '#e4572e' },
    { id: 'arcade', x: 1300, y: 200, color: '#4a90c2' },
  ],
};
