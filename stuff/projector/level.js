// Films and shows
export default {
  id: 'projector', room: 'projector', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  paper: '#241b33', ink: '#fffdf6',                                    // lights off
  panel: { x: 400, y: 80, w: 660, h: 380 }, least: 6,                  // the screen
  platforms: [{ x: 46, y: 520, w: 288 }, { x: 46, y: 400, w: 288 }, { x: 46, y: 280, w: 288 }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#8e6bbf', href: '../' }],
};
