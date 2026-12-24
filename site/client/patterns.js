// Brick, tile, wood and steel, painted once onto small squares that repeat. The graphics card then only looks them up.
// A colour in a square multiplies the colour of the material: it is stored as the square root of half the factor, so
// plain (1, 1, 1) is 180 and there is room for brighter spots. The fourth value is the shine: 0 for matt joints.
export const SIDE = 512;
/** How many metres one square covers, across and up. Paving fits its slabs to the sidewalk instead. */
export const COVERS = { 1: [1.2, 1.248], 3: [.84, .84], 4: [.67, .67], 5: [1, .5], 6: [1, .5], 7: [.571, .8], 8: [1, .51] };

let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const tone = (r, g = r, b = r) => `rgb(${[r, g, b].map((x) => Math.round(Math.sqrt(Math.min(2, Math.max(0, x)) / 2) * 255)).join(' ')})`;

/** Rows of blocks with joints between them, painted edge to edge so that the square repeats. */
function blocks(c, shine, { across, up, shift, joint, colour, block }) {
  const w = SIDE / across, h = SIDE / up, j = joint * SIDE / 2; c.fillStyle = colour; c.fillRect(0, 0, SIDE, SIDE); shine.fillStyle = '#000'; shine.fillRect(0, 0, SIDE, SIDE);
  for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
    const left = (x + (shift && y % 2 ? .5 : 0)) * w, top = SIDE - (y + 1) * h, [fill, gloss] = block(x, y); c.fillStyle = fill; shine.fillStyle = `rgb(${Array(3).fill(Math.round(gloss * 255)).join(' ')})`;
    for (const at of left + w > SIDE ? [left, left - SIDE] : [left]) for (const g of [c, shine]) g.fillRect(at + j, top + j, w - 2 * j, h - 2 * j);
  }
}
const speckle = (c, n, size, dark, light) => { for (let i = 0; i < n; i++) { c.fillStyle = rnd() < .5 ? `rgb(0 0 0 / ${(rnd() * dark).toFixed(3)})` : `rgb(255 255 255 / ${(rnd() * light).toFixed(3)})`; const s = 1 + rnd() * size; c.fillRect(rnd() * SIDE, rnd() * SIDE, s, s); } };
/** Fine lines from side to side, with longer and shorter strokes on top. */
const strokes = (c, n, long, dark, light) => { for (let i = 0; i < n; i++) { c.fillStyle = rnd() < .5 ? `rgb(0 0 0 / ${(rnd() * dark).toFixed(3)})` : `rgb(255 255 255 / ${(rnd() * light).toFixed(3)})`; const x = rnd() * SIDE, y = rnd() * SIDE, l = long * (.4 + rnd()) * SIDE, h = .6 + rnd() * 1.8; for (const at of x + l > SIDE ? [x, x - SIDE] : [x]) c.fillRect(at, y, l, h); } };

const PAINT = {
  1: (c, s) => { blocks(c, s, { across: 4, up: 12, shift: true, joint: .0052, colour: tone(1.75, 2.2, 2.2), block: () => { const v = .8 + rnd() * .42, cool = rnd() * .1; return [tone(v * (1 - cool), v * (1 - cool * .5), v), 1]; } }); speckle(c, 5200, 2.4, .13, .07); },
  2: (c) => { c.fillStyle = tone(1); c.fillRect(0, 0, SIDE, SIDE); speckle(c, 4200, 2.6, .05, .06); for (let i = 0; i < 40; i++) { c.fillStyle = `rgb(0 0 0 / ${(rnd() * .02).toFixed(3)})`; const r = 20 + rnd() * 70; c.beginPath(); c.ellipse(rnd() * SIDE, rnd() * SIDE, r, r * .6, rnd() * 3, 0, 7); c.fill(); } c.fillStyle = tone(.62); for (const a of [[0, 0, 4, SIDE], [SIDE - 4, 0, 4, SIDE], [0, 0, SIDE, 4], [0, SIDE - 4, SIDE, 4]]) c.fillRect(...a); },
  3: (c, s) => blocks(c, s, { across: 4, up: 8, shift: true, joint: .0088, colour: tone(.68, .7, .7), block: () => { const v = .965 + rnd() * .06; return [tone(v), .62 + rnd() * .38]; } }),
  4: (c, s) => { blocks(c, s, { across: 2, up: 2, joint: .0145, colour: tone(.5, .52, .56), block: (x, y) => { const v = .97 + rnd() * .06; return [(x + y) % 2 ? tone(.052 * v, .335 * v, .315 * v) : tone(1.03 * v, 1.05 * v, 1.12 * v), .8 + rnd() * .2]; } }); },
  5: (c) => { c.fillStyle = tone(1); c.fillRect(0, 0, SIDE, SIDE); strokes(c, 700, .55, .1, .06); strokes(c, 60, .9, .16, .05); },
  6: (c) => { c.fillStyle = tone(1); c.fillRect(0, 0, SIDE, SIDE); strokes(c, 1500, .4, .05, .07); },
  7: (c) => { for (let x = 0; x < 8; x++) { c.fillStyle = tone(.8 + rnd() * .38); c.fillRect((x * SIDE) / 8, 0, SIDE / 8, SIDE); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgb(0 0 0 / ${(rnd() * .09).toFixed(3)})`; c.fillRect(rnd() * SIDE, rnd() * SIDE, .6 + rnd() * 1.6, 60 + rnd() * 200); } c.fillStyle = tone(.4); for (let x = 0; x < 8; x++) c.fillRect((x * SIDE) / 8 - 2.5, 0, 5, SIDE); c.fillRect(SIDE - 2.5, 0, 2.5, SIDE); },
  8: (c) => { for (let y = 0; y < SIDE; y++) { const s = Math.sin(((SIDE - y - .5) / SIDE) * 6 * 2 * Math.PI); c.fillStyle = tone(.8 + .26 * s + (s < -.86 ? -.14 : 0)); c.fillRect(0, y, SIDE, 1); } },
};

/** Paints square number n, or a plain one. Returns its dots, bottom row first. */
export function pattern(n) {
  if (!PAINT[n]) { const out = new Uint8Array(SIDE * SIDE * 4).fill(180); for (let i = 3; i < out.length; i += 4) out[i] = 255; return out; }
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = SIDE; return c.getContext('2d', { willReadFrequently: true }); }, colour = make(), shine = make();
  seed = 7 + n * 101; shine.fillStyle = '#fff'; shine.fillRect(0, 0, SIDE, SIDE); PAINT[n](colour, shine);
  const a = colour.getImageData(0, 0, SIDE, SIDE).data, b = shine.getImageData(0, 0, SIDE, SIDE).data, out = new Uint8Array(a.length);
  for (let y = 0; y < SIDE; y++) { const from = (SIDE - 1 - y) * SIDE * 4, to = y * SIDE * 4; for (let i = 0; i < SIDE * 4; i += 4) { out[to + i] = a[from + i]; out[to + i + 1] = a[from + i + 1]; out[to + i + 2] = a[from + i + 2]; out[to + i + 3] = b[from + i]; } }
  return out;
}
