// Games
export default {
  id: 'arcade', room: 'arcade', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#1d2f47', ink: '#fffdf6', floor: 'carpet',
  panel: { x: 870, y: 100, w: 340, h: 340 }, least: 4,                 // the big screen
  platforms: [],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#4a90c2', href: '../' }],
};
