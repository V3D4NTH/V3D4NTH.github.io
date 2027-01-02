// Films on reels, shows on tape
export default {
  id: 'projector', room: 'projector', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#241b33', ink: '#fffdf6',                                    // lights off
  panel: { x: 440, y: 110, w: 540, h: 346 },                           // the screen
  wide: { x: 412, y: 42, w: 504, h: 474 },                             // the screen, for a wide picture
  platforms: [{ x: 36, y: 540, w: 366, hidden: true }, { x: 36, y: 400, w: 366, hidden: true }, { x: 36, y: 260, w: 366, hidden: true }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#8e6bbf', href: '../' }],
};
