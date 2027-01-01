// Albums
export default {
  id: 'vinyl', room: 'vinyl', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#f9dfcf', floor: 'checkers',
  panel: { x: 560, y: 90, w: 680, h: 310 },                            // the open sleeve
  platforms: [{ x: 34, y: 520, w: 474, hidden: true }, { x: 34, y: 370, w: 474, hidden: true }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#e4572e', href: '../' }],
};
