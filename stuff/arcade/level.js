// Console games on the telly, browser games on the old pc
export default {
  id: 'arcade', room: 'arcade', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#1d2f47', ink: '#fffdf6', floor: 'carpet',
  panel: { x: 522, y: 108, w: 546, h: 338 },                           // the telly
  platforms: [{ x: 104, y: 486, w: 210, hidden: true }, { x: 36, y: 450, w: 410, hidden: true }],      // on top of the monitor, then the shelf
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#4a90c2', href: '../' }],
};
