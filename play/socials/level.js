// The socials room. Same shape as ../level.js. Doors with an href go straight there.
export default {
  id: 'socials', enterBy: 'home', start: [130, 640],
  left: 0, right: 1500,
  ground: [[0, 640], [1500, 640]],
  curves: [], detours: [], signs: [],
  solids: [{ x: -40, y: -400, w: 60, h: 1100 }, { x: 1480, y: -400, w: 60, h: 1100 }],
  platforms: [
    { x: 340, y: 500, w: 180 },
    { x: 640, y: 350, w: 200 },
    { x: 960, y: 500, w: 180 },
    { x: 1240, y: 360, w: 180 },
  ],
  doors: [
    { id: 'home', label: 'back', x: 130, y: 640, color: '#f2c14e', href: '../' },
    { id: 'pinterest', x: 430, y: 500, color: '#d8434b', href: 'https://in.pinterest.com/vedanth__/' },
    { id: 'linkedin', x: 735, y: 640, color: '#4a90c2', href: 'https://www.linkedin.com/in/vedanth-sameer-rao/' },
    { id: 'github', x: 1050, y: 500, color: '#b9b3a8', href: 'https://github.com/V3D4NTH' },
    { id: 'gmail', x: 740, y: 350, color: '#e4572e', href: 'mailto:vedanth.sameer@gmail.com' },
    { id: 'telegram', x: 1330, y: 360, color: '#6cbbe0', href: 'https://t.me/vedanth_19' },
  ],
};
