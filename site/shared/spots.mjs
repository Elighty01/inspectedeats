// Where things are in the shop, and where to stand to see them. Used when the pages are built (for the still
// picture) and in the browser (for the moving one), so both agree. Sizes are metres, see site/client/model.js.

/** A view: the point to look at, turn and tilt in degrees, distance, and lens (how wide it sees, in degrees). */
const view = (x, y, z, turn, tilt, far, lens = 34) => ({ x, y, z, turn, tilt, far, lens });

/** The whole shop from across the street. The still picture is taken from here. */
export const REST = view(.13, 2.5, -.5, -17, 11, 19.3, 22);
export const SHAPE = 1.08; // width of the picture divided by its height
/** Just inside, with the whole kitchen in view. */
export const INSIDE = view(1.32, 1.36, -1.3, -14, 11, 6.3);
/** The card and the kitchen side by side, for "You are the inspector". */
export const PLAY = view(.6, 1.72, -.5, -11, 7, 8.3, 30);
/** The small shops in lists. The water tank is left off, and the picture is wider. */
export const SMALL = view(.2, 1.86, -.5, -15, 8, 16.7, 22), SMALL_SHAPE = 1.24;

// Every violation has its place in the kitchen: where the pin goes, and the view that shows it.
export const SPOTS = {
  fridge: { at: [2.2, 1.5, -1.78], view: view(1.96, 1.3, -1.9, -13, 7, 4.4) },
  stove: { at: [.98, 1.44, -2.06], view: view(1.2, 1.3, -2.1, 3, 14, 3.9) },
  hood: { at: [1.2, 2.24, -1.86], view: view(1.24, 2.05, -2, -4, 2, 4.2) },
  tools: { at: [1.44, 1.46, -2.48], view: view(1.24, 1.42, -2.3, 2, 8, 3.7) },
  store: { at: [2.2, 2.34, -2.1], view: view(2.04, 2.0, -2.1, -10, 2, 3.9) },
  sink: { at: [2.4, 1.04, -1.45], view: view(2.32, 1.05, -1.5, -34, 14, 3.5) },
  wash: { at: [2.64, 1.5, -1.42], view: view(2.5, 1.35, -1.5, -40, 7, 3.4) },
  drain: { at: [2.44, .46, -1.4], view: view(2.32, .62, -1.45, -33, 13, 3.5) },
  table: { at: [.84, 1.05, -1.06], view: view(1.02, .96, -1.1, -9, 21, 3.7) },
  cloth: { at: [1.3, .98, -.88], view: view(1.24, .94, -1, -8, 20, 3.6) },
  dish: { at: [1.55, 1.2, -1.12], view: view(1.42, 1.0, -1.1, -14, 17, 3.6) },
  under: { at: [1.12, .52, -.96], view: view(1.14, .6, -1, -9, 13, 3.7) },
  bin: { at: [2.04, .66, -.5], view: view(1.98, .56, -.7, -19, 17, 3.6) },
  hole: { at: [2.64, .27, -.7], view: view(2.5, .4, -.8, -35, 12, 3.1) },
  shelf: { at: [2.56, 2.08, -1.36], view: view(2.46, 1.86, -1.35, -38, 3, 3.6) },
  papers: { at: [2.64, 1.6, -.86], view: view(2.56, 1.52, -.9, -43, 6, 3.3) },
  poster: { at: [2.64, 2.5, -.77], view: view(2.56, 2.18, -.9, -42, -1, 3.6) },
  apron: { at: [2.6, 1.56, -.38], view: view(2.5, 1.4, -.6, -44, 7, 3.4) },
  light: { at: [1.46, 2.3, -1.1], view: view(1.3, 2.05, -1.2, -9, -2, 4.2) },
  floor: { at: [.5, .05, -.42], view: view(1.1, .4, -.8, -11, 25, 4.1) },
  wc: { at: [-1.33, 1.92, -2.5], view: view(-1.1, 1.45, -2.4, 38, 6, 4.4) },
  menu: { at: [-.14, 2.32, -2.52], view: view(-.05, 1.95, -2.4, 20, 2, 4.3) },
  card: { at: [-.46, 2.06, .02], view: view(-.86, 1.6, 0, -9, 4, 4.6) },
  street: { at: [1.5, .06, .9], view: view(1.2, .9, .4, -12, 14, 6.4) },
};

const PLACE = {
  '02A': 'stove', '02B': 'stove', '02C': 'stove', '02D': 'stove', '02E': 'stove', '02F': 'menu', '02G': 'fridge', '02H': 'fridge', '02I': 'fridge',
  '03A': 'store', '03B': 'store', '03C': 'store', '03D': 'store', '03E': 'sink', '03F': 'fridge', '03G': 'table', '03I': 'fridge',
  '04A': 'papers', '04B': 'apron', '04C': 'table', '04D': 'sink', '04E': 'shelf', '04F': 'drain', '04G': 'dish', '04H': 'under', '04I': 'dish', '04J': 'stove', '04K': 'hole', '04L': 'hole', '04M': 'drain', '04N': 'light', '04O': 'floor', '04P': 'table',
  '05A': 'drain', '05B': 'stove', '05C': 'table', '05D': 'sink', '05E': 'wc', '05F': 'fridge', '05H': 'sink',
  '06A': 'apron', '06B': 'dish', '06C': 'under', '06D': 'table', '06E': 'tools', '06F': 'cloth', '08A': 'bin', '08B': 'bin', '08C': 'shelf',
  '09A': 'store', '09B': 'sink', '09C': 'table', '09E': 'wash', '10A': 'wc', '10B': 'drain', '10C': 'light', '10D': 'hood', '10E': 'fridge', '10G': 'sink', '10H': 'store', '10I': 'store', '10J': 'wash', '10M': 'wash',
  '20-06': 'card', '20F': 'card', '20-05': 'card', '20-07': 'card', '20-04': 'poster', '20D': 'poster', '20-01': 'poster', '20A': 'poster', '20-08': 'poster',
  '28-03': 'light', '28-04': 'table', '28-05': 'under', '28-07': 'street', '16-01': 'stove', '16-02': 'store', '16-03': 'menu', '16-04': 'menu', '16-06': 'menu', '16-08': 'menu', '16-10': 'menu', '16-11': 'menu',
};
const KIND = { pest: 'hole', temp: 'fridge', food: 'table', source: 'store', clean: 'floor', building: 'floor', paper: 'papers' };
/** The place in the kitchen for a violation. info: one entry of the code list, see bot/violations.mjs. */
export const spotOf = (info) => (info.k === 'paper' && !/card|poster|menu|wash/.test(PLACE[info.c] || '') ? 'papers' : PLACE[info.c] || KIND[info.k] || 'floor');

const rad = Math.PI / 180;
/** Where the camera stands for a view. */
export const eyeOf = (v) => { const c = Math.cos(v.tilt * rad) * v.far; return [v.x + Math.sin(v.turn * rad) * c, v.y + Math.sin(v.tilt * rad) * v.far, v.z + Math.cos(v.turn * rad) * c]; };

/** Where a point lands in the picture: x and y from 0 to 1, and how far away it is. */
export function project(v, [px, py, pz], shape = SHAPE) {
  const t = v.turn * rad, e = v.tilt * rad, x = px - v.x, y = py - v.y, z = pz - v.z;
  const side = Math.cos(t) * x - Math.sin(t) * z, out = Math.sin(t) * x + Math.cos(t) * z;
  const up = Math.cos(e) * y - Math.sin(e) * out, away = v.far - (Math.sin(e) * y + Math.cos(e) * out);
  const s = .5 / Math.tan((v.lens * rad) / 2) / away;
  return [.5 + (side * s) / shape, .5 - up * s, away];
}

/** Moves pins apart until none covers another. Everything in the same unit: places [x, y], and the room each one needs. */
export function spread(places, room) {
  const out = places.map((p) => [...p]);
  for (let round = 0; round < 12; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      let dx = out[j][0] - out[i][0], dy = out[j][1] - out[i][1]; const d = Math.hypot(dx, dy); if (d >= room) continue;
      if (d < room * .02) { dx = 1; dy = .35 * (j - i); } const l = Math.hypot(dx, dy), push = (room - d) / 2 + .001 * room; dx *= push / l; dy *= push / l;
      out[i][0] -= dx; out[i][1] -= dy; out[j][0] += dx; out[j][1] += dy; moved = true;
    }
    if (!moved) break;
  }
  return out;
}

// What can stand between the visitor and a pin: walls, roof, the parts of the front, the card, and the front when it is down.
const SOLID = [[-2.82, 0, -2.72, -2.68, 4.6, 0], [2.68, 0, -2.72, 2.82, 4.6, 0], [-2.8, 0, -2.72, 2.8, 4.6, -2.6], [-2.8, 3.05, -2.7, 2.8, 4.6, .1], [-2.8, 0, -.14, -2.6, 3.05, .05], [-1.72, 0, -.14, -1.56, 3.05, .05], [-.22, 0, -.14, .02, 3.05, .05], [2.6, 0, -.14, 2.8, 3.05, .05], [-1.56, 0, -.1, -.22, .74, .05], [-2.6, 0, -.07, -1.72, .78, 0], [-1.3, 1.02, -.03, -.48, 2.06, -.01]];
const FRONT = [.02, 0, -.1, 2.6, 3.05, -.03];
/** Whether something solid hides a point from where the camera stands. */
export function hidden(eye, at, shut) {
  const d = at.map((x, i) => x - eye[i]);
  return (shut ? [...SOLID, FRONT] : SOLID).some((b) => {
    let from = 0, to = .985;
    for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (eye[i] < b[i] || eye[i] > b[i + 3]) return false; continue; } const a = (b[i] - eye[i]) / d[i], c = (b[i + 3] - eye[i]) / d[i]; from = Math.max(from, Math.min(a, c)); to = Math.min(to, Math.max(a, c)); }
    return from < to;
  });
}
