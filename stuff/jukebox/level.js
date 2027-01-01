// Songs
export default {
  id: 'jukebox', room: 'jukebox', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#f9dfcf', floor: 'checkers',
  panel: { x: 850, y: 100, w: 380, h: 340 }, least: 6,                 // the card on the wall
  platforms: [{ x: 46, y: 520, w: 428 }, { x: 46, y: 370, w: 428 }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#e4572e', href: '../' }],
};
