// Everything he owns. Add a line to add clothes; the slabs go through them in order.
// print: a drawing in art/, box: where it sits on the shirt (x, y, w, h; 0,0 is his waist, y goes up to -31 at the collar)
const INK = '#1b1b1b', ALL = [-13, -31, 26, 35];
export const TOPS = [
  { id: 'punisher', name: 'punisher tee', color: INK, sleeve: INK, print: 'skull.svg', box: [-6, -27, 18, 25] },
  { id: 'barca', name: 'barca home, 2010/11', color: '#004d98', sleeve: '#004d98', stripe: '#a50044', cuff: '#ffdd00', collar: '#ffdd00', print: 'barca.svg', box: ALL },
  { id: 'killswitch', name: 'killswitch engage tank', color: INK, tank: true, print: 'killswitch.webp', box: [-11, -26, 20.5, 31] },
  { id: 'dx', name: 'd generation x tee', color: INK, sleeve: INK, print: 'dx.webp', box: [-9, -28, 21.5, 30.5] },
  { id: 'sabbath', name: 'black sabbath tee', color: INK, sleeve: INK, print: 'sabbath.webp', box: [-7.5, -28.5, 20, 29.5] },
];
export const BOTTOMS = [
  { id: 'turtle', name: 'turtle harem pants', color: INK, harem: true },
  { id: 'cargo', name: 'grey cargos', color: '#92959a', cargo: true },
  { id: 'jeans', name: 'baggy blue jeans', color: '#4a78b0', jeans: true },
];
