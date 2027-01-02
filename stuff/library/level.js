// Books on the bookcase, comics on the rack. The shelves are platforms
export default {
  id: 'library', room: 'library', enterBy: 'stuff', start: [1190, 640], left: 0, right: 1280,
  ground: [[0, 640], [1280, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -1400, w: 60, h: 2100 }, { x: 1260, y: -1400, w: 60, h: 2100 }],
  panel: { x: 752, y: 76, w: 492, h: 374 },                            // where the open book goes
  platforms: [{ x: 46, y: 564, w: 400, hidden: true }, { x: 46, y: 452, w: 400, hidden: true }, { x: 46, y: 340, w: 400, hidden: true }, { x: 46, y: 228, w: 400, hidden: true }, { x: 464, y: 588, w: 256, hidden: true }, { x: 464, y: 442, w: 256, hidden: true }, { x: 464, y: 296, w: 256, hidden: true }],
  climbs: [{ id: 'ladder', kind: 'ladder', x: 424, y: 640, top: 228, only: true }],
  doors: [{ id: 'stuff', label: 'back', x: 1190, y: 640, color: '#5f9e6e', href: '../' }],
};
