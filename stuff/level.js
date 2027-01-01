// The lair of stuff i like. Down the bat pole, up the rock face, home by the rope.

// the holds, bottom to top. H onwards are under the roof
const A = [925, 612], B = [926, 572], C = [917, 528], D = [909, 503], E = [924, 460], F = [918, 410], G = [898, 370], H = [866, 333], I = [822, 312], J = [780, 288];
// hands and feet are [far, near]. toes: which way his shoes point. time: seconds to get there
const MOVES = [
  { hip: [899, 588], lean: .04, hands: [C, B], feet: [A, [920, 638]], toes: [-.2, 0] },
  { hip: [892, 562], lean: .3, hands: [C, D], feet: [B, A], toes: [-.3, .1], time: .5 },                               // high step, reach over
  { hip: [884, 504], lean: .3, hands: [E, D], feet: [C, [868, 556]], toes: [-.1, .9], time: .62 },                     // rocks up onto one foot, other leg out for balance
  { hip: [890, 462], lean: .3, hands: [E, F], feet: [[915, 484], D], toes: [-.2, .2], time: .62, lunge: true },        // sinks, then pops for it
  { hip: [892, 430], lean: -.2, hands: [G, F], feet: [E, [915, 484]], toes: [-.2, .1], time: .55 },                    // starts leaning back
  { hip: [880, 378], lean: -.7, hands: [G, H], feet: [F, [921, 418]], toes: [-.4, -.2], time: .62, late: true },                   // out under the roof
  { hip: [862, 354], lean: -1.15, hands: [I, H], feet: [G, [888, 402]], toes: [-.9, .4], time: .7 },                   // crosses over, a foot comes off
  { hip: [816, 334], lean: -.9, hands: [I, J], feet: [H, [872, 337]], toes: [-.9, -.8], time: .66 },                   // toes hooked up by his hands
  { hip: [816, 334], lean: -.8, hands: [J, J], feet: [H, [872, 337]], toes: [-.9, -.8], time: .4 },                    // both hands, and his feet cut loose
];
export default {
  id: 'stuff', arrive: 'pole', start: [140, 640],
  left: 0, right: 1500,
  ground: [[0, 640], [1500, 640]],
  curves: [], detours: [], signs: [], platforms: [],
  solids: [
    { x: -40, y: -1720, w: 60, h: 2420 }, { x: 1480, y: -1720, w: 60, h: 2420 },
    { x: 935, y: 300, w: 565, h: 340, slick: true, hidden: true },       // the rock, roughly
    { x: 700, y: 200, w: 800, h: 95, slick: true, hidden: true },
  ],
  rocks: [[[934, 640], [922, 600], [928, 560], [908, 500], [932, 440], [906, 384], [880, 338], [838, 322], [792, 294], [742, 272], [708, 238], [700, 200], [1480, 200]]],
  pole: { x: 140, top: -1720 },
  climbs: [
    { id: 'rope', kind: 'rope', x: 270, y: 640, top: 180, only: true, href: '../', from: ['from:home', 'pole'] },
    { id: 'rock', kind: 'rock', x: 899, y: 640, lip: [700, 200], holds: [A, B, C, D, E, F, G, H, I, J], moves: MOVES },
  ],
  doors: [
    { id: 'projector', label: 'projector room', x: 450, y: 640, color: '#8e6bbf' },
    { id: 'library', x: 640, y: 640, color: '#5f9e6e' },
    { id: 'vinyl', label: 'vinyl room', x: 1020, y: 200, color: '#e4572e' },
    { id: 'arcade', x: 1300, y: 200, color: '#4a90c2' },
  ],
};
