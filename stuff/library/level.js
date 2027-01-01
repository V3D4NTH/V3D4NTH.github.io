// Books. The shelves are platforms
export default {
  id: 'library', room: 'library', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  panel: { x: 664, y: 50, w: 566, h: 400 }, least: 0,                  // where the open book goes
  platforms: [{ x: 56, y: 520, w: 564, hidden: true }, { x: 56, y: 400, w: 564, hidden: true }, { x: 56, y: 280, w: 564, hidden: true }, { x: 56, y: 160, w: 564, hidden: true }],
  climbs: [{ id: 'ladder', kind: 'ladder', x: 598, y: 640, top: 160, only: true }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#5f9e6e', href: '../' }],
};
