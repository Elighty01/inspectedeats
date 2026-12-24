// The shop and its kitchen, built from code, so there is no model to download.
// One unit is one metre. x runs to the right, y up, z towards the street.
// Everything is made of patches: little grids of points, each with its own rectangle in the light map.
// The light map is worked out beforehand. After any change here, run tools/scene/bake.mjs again.

export const MATERIALS = [
  // name, colour, roughness, metal, pattern (see the shader), glow
  ['green', '#0e6e54', .55, 0, 0], ['deep', '#0a3a2c', .5, 0, 0], ['cream', '#f3ecdb', .6, 0, 0], ['brick', '#a9543f', .9, 0, 1], ['pavement', '#cbccc0', .9, 0, 2],
  ['curb', '#b9beb4', .9, 0, 0], ['red', '#d3382f', .8, 0, 0], ['canvas', '#fff6e6', .8, 0, 0], ['brass', '#dba43c', .3, 1, 0], ['steel', '#cfd6d4', .32, 1, 6],
  ['iron', '#26312e', .5, 0, 0], ['tile', '#f5f6f0', .18, 0, 3], ['paint', '#fff6e0', .8, 0, 0], ['floor', '#f1e8d2', .3, 0, 4], ['wood', '#bd7c43', .6, 0, 5],
  ['enamel', '#d23324', .2, 0, 0], ['tomato', '#dc3a2a', .2, 0, 0], ['leaf', '#3f9440', .7, 0, 0], ['bin', '#56635f', .6, 0, 0], ['dark', '#131b19', .9, 0, 0],
  ['paper', '#fffdf4', .8, 0, 0], ['lamp', '#ffe2a8', 1, 0, 0, 5], ['led', '#6dffb0', 1, 0, 0, 1.6], ['front', '#a9b3b1', .35, 1, 6], ['china', '#fafaf5', .25, 0, 0],
  ['ceiling', '#f7f1e2', .9, 0, 0], ['barrel', '#93603d', .8, 0, 7], ['tar', '#79827c', .95, 0, 0], ['cheese', '#f5bb3a', .5, 0, 0], ['shutter', '#b7c0bd', .4, 1, 8],
  ['moss', '#2c6b3a', .8, 0, 0], ['pink', '#f08a8f', .6, 0, 0], ['blue', '#2f6fa8', .4, 0, 0], ['glass', '#ffffff', .05, 0, 9], ['shade', '#d3382f', .35, 0, 0],
  ['chrome', '#e6ebea', .1, 1, 0], ['box', '#c4945c', .9, 0, 0], ['slate', '#1c2926', .85, 0, 0], ['apron', '#2d5a7c', .9, 0, 0], ['cloth', '#8fc3d8', .9, 0, 0],
].map(([name, color, rough, metal, pattern, glow = 0]) => ({ name, color, rough, metal, pattern, glow }));
const M = Object.fromEntries(MATERIALS.map((m, i) => [m.name, i]));

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Builds the model bit by bit: each yield is a chance to let the page do something else. */
export function* building() {
  const patches = [];
  let group = 'shop';
  /** rows[v][u] = { p, n } */
  const patch = (mat, rows, { fine = 1, name = '', shadow = true } = {}) => {
    const nv = rows.length, nu = rows[0].length;
    const run = (at, n) => { const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + at(i)); return s; };
    const mean = (f, n) => { let t = 0; for (let i = 0; i < n; i++) t += f(i); return t / n; };
    const us = run((i) => mean((v) => len(sub(rows[v][i].p, rows[v][i - 1].p)), nv), nu), vs = run((i) => mean((u) => len(sub(rows[i][u].p, rows[i - 1][u].p)), nu), nv);
    const w = us[nu - 1] || 1e-4, h = vs[nv - 1] || 1e-4;
    if (!(M[mat] >= 0)) throw new Error(`No material ${mat}`);
    patches.push({ mat: M[mat], group, name, nu, nv, w, h, fine, shadow, us: us.map((x) => x / w), vs: vs.map((x) => x / h), pos: rows.flat().flatMap((q) => q.p), nrm: rows.flat().flatMap((q) => unit(q.n)) });
  };

  /** A flat rectangle: corner, then the two sides. It faces a x b. */
  const flat = (mat, o, a, b, opt) => { const n = unit(cross(a, b)); patch(mat, [0, 1].map((v) => [0, 1].map((u) => ({ p: [0, 1, 2].map((i) => o[i] + a[i] * u + b[i] * v), n }))), opt); };

  /** A flat print: menu, posters and signs, all drawn on one sheet by art.js. */
  const print = (name, o, a, b) => { const was = group; group = name; flat('paper', o, a, b, { name }); group = was; };

  /** A box with rounded edges, from one corner to the opposite one. skip: faces nobody sees, of r l t b f k (right, left, top, bottom, front, back). */
  const box = (mat, a, b, { r = .02, k = 1, skip = '', ...opt } = {}) => {
    const lo = a.map((x, i) => Math.min(x, b[i])), hi = a.map((x, i) => Math.max(x, b[i]));
    r = Math.min(r, ...lo.map((x, i) => (hi[i] - x) / 2 - 1e-4));
    const face = (id, ax, dir, ua, va) => {
      if (skip.includes(id)) return;
      const line = (i) => { const out = []; for (let s = 0; s <= k; s++) out.push([lo[i] + r, -Math.tan((Math.PI / 4) * (1 - s / k))]); for (let s = k; s >= 0; s--) out.push([hi[i] - r, Math.tan((Math.PI / 4) * (1 - s / k))]); return out; };
      let U = line(ua); const V = line(va);
      const e = (i) => [0, 1, 2].map((j) => +(j === i));
      if (cross(e(ua), e(va))[ax] * dir < 0) U = U.reverse(); // counter-clockwise from outside
      patch(mat, V.map(([v, tv]) => U.map(([u, tu]) => { const n = [0, 0, 0]; n[ax] = dir; n[ua] = tu; n[va] = tv; const m = unit(n); const p = [0, 0, 0]; p[ax] = dir > 0 ? hi[ax] - r : lo[ax] + r; p[ua] = u; p[va] = v; return { p: p.map((x, i) => x + m[i] * r), n: m }; })), opt);
    };
    face('r', 0, 1, 2, 1); face('l', 0, -1, 2, 1); face('t', 1, 1, 0, 2); face('b', 1, -1, 0, 2); face('f', 2, 1, 0, 1); face('k', 2, -1, 0, 1);
  };

  /** A turned shape: profile is [radius, height] from bottom to top. A third value starts a sharp edge. */
  const turn = (mat, [x, y, z], profile, { seg = 18, lean = [0, 0], ...opt } = {}) => {
    let part = [];
    const flush = () => {
      if (part.length < 2) return;
      const pts = part;
      const normal = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return [b[1] - a[1], -(b[0] - a[0])]; };
      patch(mat, pts.map(([r, h], i) => { const [nr, ny] = normal(i); return Array.from({ length: seg + 1 }, (_, s) => { const t = -(s / seg) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t); return { p: [x + r * c + lean[0] * h, y + h, z + r * q + lean[1] * h], n: [nr * c, ny, nr * q] }; }); }), opt);
    };
    for (const q of profile) { if (q[2] && part.length) { part.push([q[0], q[1]]); flush(); part = []; } part.push([q[0], q[1]]); }
    flush();
  };
  const ball = (mat, c, r, opt = {}) => { const n = opt.rings || 7; turn(mat, c, Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + (i / n) * Math.PI; return [Math.max(1e-4, Math.cos(t) * r), Math.sin(t) * r * (opt.squash || 1)]; }), { seg: 12, ...opt }); };

  /** A pipe along points. */
  const pipe = (mat, points, r, { seg = 8, ...opt } = {}) => {
    let up = [0, 1, .013];
    patch(mat, points.map((p, i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])); const a = unit(cross(up, d)), b = cross(d, a); if (len(cross(up, d)) > .3) up = b; return Array.from({ length: seg + 1 }, (_, s) => { const t = (s / seg) * Math.PI * 2, n = [0, 1, 2].map((j) => a[j] * Math.cos(t) + b[j] * Math.sin(t)); return { p: p.map((x, j) => x + n[j] * r), n }; }); }), opt);
  };
  const bend = (a, b, c, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [0, 1, 2].map((j) => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * b[j] + t * t * c[j]); });

  /** Builds something upright at the origin, then leans it by pitch, turns it by yaw and puts it down. */
  const stand = ([x, y, z], yaw, pitch, make) => {
    const from = patches.length; make(); const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const spin = (a, i) => { const b = cp * a[i + 1] - sp * a[i + 2], c = sp * a[i + 1] + cp * a[i + 2], q = a[i]; a[i] = cy * q + sy * c; a[i + 1] = b; a[i + 2] = -sy * q + cy * c; };
    for (const p of patches.slice(from)) for (let i = 0; i < p.pos.length; i += 3) { spin(p.pos, i); spin(p.nrm, i); p.pos[i] += x; p.pos[i + 1] += y; p.pos[i + 2] += z; }
  };

  // ---- The block it stands on ------------------------------------------------------------------------------
  const L = -2.8, R = 2.8, BACK = -2.7, IN = .12, HIGH = 3.05; // the building, wall thickness, height of the rooms
  box('pavement', [-3.5, -.24, -3], [3.5, 0, 1.6], { r: .07, k: 2, skip: 'b' });
  // A shadow on the page below the block
  group = 'ground'; flat('pavement', [-6, -.24, 4.4], [12, 0, 0], [0, 0, -10], { fine: .22, name: 'ground' });
  group = 'shop';

  // ---- The shell -------------------------------------------------------------------------------------------
  flat('brick', [L, 0, BACK], [0, 0, -BACK], [0, 4.3, 0], { name: 'side' });
  flat('brick', [R, 0, 0], [0, 0, BACK], [0, 4.3, 0]);
  flat('brick', [R, 0, BACK], [L - R, 0, 0], [0, 4.3, 0], { fine: .3 });
  flat('tar', [L + .1, 4.3, -.05], [R - L - .2, 0, 0], [0, 0, BACK + .15], { fine: .6 });
  for (const [a, b] of [[[L - .03, 4.24, BACK - .03], [L + .15, 4.5, .02]], [[R - .15, 4.24, BACK - .03], [R + .03, 4.5, .02]], [[L - .03, 4.24, BACK - .03], [R + .03, 4.5, BACK + .15]]]) box('cream', a, b, { r: .03, skip: 'b' });

  yield;
  // The back, for people who turn it all the way round: a door, a lamp, a barred window, crates and the kitchen's duct
  box('cream', [-.62, 0, BACK - .05], [.42, 2.2, BACK], { r: .02, skip: 'fb' }); box('deep', [-.53, .02, BACK - .08], [.33, 2.1, BACK - .03], { r: .015, skip: 'f' }); for (const y of [.2, 1.1]) box('green', [-.41, y, BACK - .095], [.21, y + .76, BACK - .07], { r: .02, k: 2, skip: 'f' }); ball('brass', [-.44, 1.02, BACK - .11], .032, { rings: 5, seg: 8 });
  pipe('brass', bend([-.1, 2.52, BACK], [-.1, 2.6, BACK - .2], [-.1, 2.46, BACK - .22], 5), .014, { seg: 6 }); turn('brass', [-.1, 2.33, BACK - .22], [[.1, 0], [.09, .04], [.04, .12], [.0001, .13]], { seg: 14 });
  box('cream', [-2.3, 1.3, BACK - .05], [-1.2, 2.2, BACK], { r: .015, skip: 'f' }); box('dark', [-2.2, 1.4, BACK - .06], [-1.3, 2.1, BACK - .04], { r: .01, skip: 'f' }); for (let i = 0; i < 6; i++) pipe('iron', [[-2.12 + i * .148, 1.38, BACK - .075], [-2.12 + i * .148, 2.12, BACK - .075]], .014, { seg: 6 });
  for (const [x, y, w, m] of [[1.15, 0, .5, 'wood'], [1.7, 0, .46, 'box'], [1.3, .32, .44, 'cheese']]) box(m, [x, y, BACK - .27], [x + w, y + .31, BACK - .02], { r: .02, k: 2, skip: 'fb' });
  box('steel', [1.9, 2.3, BACK - .16], [2.3, 4.2, BACK], { r: .02, skip: 'f' });

  yield;
  // The front: piers, beam, fascia, cornice
  for (const [a, b] of [[L - .015, L + .2], [-1.72, -1.56], [-.22, .02], [R - .2, R + .015]]) { box('green', [a, 0, -.14], [b, HIGH, .05], { r: .025, skip: 'b' }); box('green', [a - .02, 0, -.12], [b + .02, .22, .08], { r: .02, skip: 'b' }); }
  box('green', [L - .015, HIGH, -.14], [R + .015, 4.36, .03], { r: .02, skip: 'k' });
  box('cream', [L - .04, 4.34, -.12], [R + .04, 4.44, .14], { r: .025 });
  box('green', [L - .1, 4.44, -.12], [R + .1, 4.6, .24], { r: .04, k: 2 });
  yield;
  // The sign, with a brass edge and three lamps
  for (const [a, b] of [[[-2.5, 4.186, .02], [2.5, 4.24, .1]], [[-2.5, 3.52, .02], [2.5, 3.574, .1]], [[-2.5, 3.55, .02], [-2.446, 4.21, .1]], [[2.446, 3.55, .02], [2.5, 4.21, .1]]]) box('brass', a, b, { r: .016, k: 2, skip: 'k', fine: 1.5 });
  flat('deep', [-2.46, 3.56, .034], [4.92, 0, 0], [0, .64, 0]);
  group = 'sign'; box('deep', [-2.44, 3.58, .055], [2.44, 4.18, .125], { r: .012, skip: 'ltrbk' }); box('deep', [-2.44, 3.58, .055], [2.44, 4.18, .125], { r: .012, skip: 'f', name: 'free' }); flat('paper', [-2.4, 3.6, .128], [4.8, 0, 0], [0, .56, 0], { name: 'sign', shadow: false }); group = 'shop';
  for (const x of [-1.65, 0, 1.65]) {
    pipe('brass', bend([x, 4.52, .2], [x, 4.84, .36], [x, 4.66, .52]), .018, { seg: 6, shadow: false });
    turn('brass', [x, 4.45, .52], [[.13, 0], [.12, .05], [.055, .14], [.03, .2]], { seg: 14, shadow: false });
    turn('lamp', [x, 4.455, .52], [[.0001, .02], [.1, .02]], { seg: 12, name: 'bulb', shadow: false });
  }
  yield;
  // The awning, thirteen stripes
  const n = 13, step = (R - L + .1) / n, sag = (t) => [3.53 - .3 * t - .04 * Math.sin(Math.PI * t), .05 + .62 * t];
  for (let i = 0; i < n; i++) {
    const a = L - .05 + i * step, mat = i % 2 ? 'canvas' : 'red', T = [0, .34, .68, 1];
    patch(mat, T.map((t) => { const [y, z] = sag(1 - t), [y2, z2] = sag(1.02 - t); return [a, a + step].map((x) => ({ p: [x, y, z], n: [0, z2 - z, -(y2 - y)] })); }), { name: 'awning' });
    const [y, z] = sag(1), m = 8;
    patch(mat, [1, 0].map((v) => Array.from({ length: m + 1 }, (_, u) => { const t = (u / m) * 2 - 1; return { p: [a + (u / m) * step, y - v * (.08 + .12 * Math.sqrt(Math.max(0, 1 - t * t))), z + .004], n: [0, 0, 1] }; })), { name: 'valance' });
  }
  for (const [x, d] of [[L - .05, -1], [R + .05, 1]]) patch('red', [0, 1].map((v) => [0, .5, 1].map((t) => { const [y, z] = sag(d > 0 ? 1 - t : t); return { p: [x, v ? y : Math.min(y, 3.23), z], n: [d, 0, 0] }; })));
  pipe('cream', [[L - .05, 3.235, .66], [0, 3.235, .66], [R + .05, 3.235, .66]], .018, { seg: 6 });

  yield;
  // The entrance on the left
  const dx = [-2.6, -1.72];
  box('green', [dx[0], 2.42, -.1], [dx[1], 2.5, .02], { r: .012 });
  for (const [a, b] of [[dx[0], dx[0] + .13], [dx[1] - .13, dx[1]]]) box('deep', [a, .03, -.07], [b, 2.42, -.01], { r: .012 });
  box('deep', [dx[0], 2.28, -.07], [dx[1], 2.42, -.01], { r: .012 }); box('deep', [dx[0], .03, -.07], [dx[1], .78, -.01], { r: .012 }); box('deep', [dx[0] + .2, .2, -.02], [dx[1] - .2, .62, .015], { r: .02, k: 2 });
  pipe('brass', [[-1.78, 1.0, .03], [-1.78, 1.02, .065], [-1.78, 1.35, .065], [-1.78, 1.37, .03]], .017);
  group = 'plate'; box('paper', [-2.37, 1.42, 0], [-1.95, 1.7, .012], { r: .01 }); flat('paper', [-2.37, 1.42, .013], [.42, 0, 0], [0, .28, 0], { name: 'plate' }); group = 'shop';

  yield;
  // The window with the card
  box('green', [-1.56, 0, -.1], [-.22, .66, 0], { r: .02, skip: 'b' }); box('green', [-1.44, .14, -.02], [-.34, .54, .03], { r: .03, k: 2 }); box('cream', [-1.6, .66, -.12], [-.18, .74, .1], { r: .02, k: 2 });
  for (const [a, b] of [[[-1.56, .74, -.08], [-1.5, 3.05, 0]], [[-.28, .74, -.08], [-.22, 3.05, 0]], [[-1.56, 2.42, -.08], [-.22, 2.5, 0]], [[-1.56, 2.97, -.08], [-.22, 3.05, 0]]]) box('green', a, b, { r: .012 });
  group = 'card'; box('paper', [-1.3, 1.02, -.03], [-.48, 2.06, -.012], { r: .006, name: 'cardback' }); flat('paper', [-1.3, 1.02, -.011], [.82, 0, 0], [0, 1.04, 0], { name: 'card', fine: 1.3 }); group = 'shop';
  yield;
  // Flowers under the window
  box('wood', [-1.5, .46, .06], [-.28, .68, .3], { r: .02 });
  for (let i = 0; i < 15; i++) { const x = -1.43 + i * .077, z = .18 + ((i * 37) % 10 - 5) * .009, y = .74 + ((i * 53) % 10) * .008; ball(i % 2 ? 'moss' : 'leaf', [x, y, z], .068, { rings: 5, seg: 8 }); if (i % 3 === 1) ball(i % 2 ? 'pink' : 'red', [x + .02, y + .068, z + .035], .034, { rings: 4, seg: 7 }); }

  yield;
  // ---- Inside ----------------------------------------------------------------------------------------------
  const x0 = L + IN, x1 = R - IN, z0 = BACK + IN;
  flat('floor', [x0, .012, -.1], [x1 - x0, 0, 0], [0, 0, z0 + .1], { fine: 1.2, name: 'floor' });
  flat('tile', [x0, 0, z0], [x1 - x0, 0, 0], [0, 2.1, 0], { fine: 1.1 }); flat('paint', [x0, 2.1, z0], [x1 - x0, 0, 0], [0, HIGH - 2.1, 0]);
  flat('tile', [x1, 0, z0], [0, 0, -.1 - z0], [0, 1.25, 0], { fine: 1.1 }); flat('paint', [x1, 1.25, z0], [0, 0, -.1 - z0], [0, HIGH - 1.25, 0]);
  flat('paint', [x0, 0, -.1], [0, 0, z0 + .1], [0, HIGH, 0], { fine: .7 }); flat('ceiling', [x0, HIGH, z0], [x1 - x0, 0, 0], [0, 0, -.1 - z0], { fine: .7 });
  box('green', [x0, 2.08, z0], [x1, 2.13, z0 + .025], { r: .01, skip: 'k' }); box('green', [x1 - .025, 1.23, z0], [x1, 1.28, -.1], { r: .01, skip: 'r' });
  box('deep', [x0, .01, z0], [x1, .12, z0 + .03], { r: .01, skip: 'k' }); box('deep', [x1 - .03, .01, z0], [x1, .12, -.86], { r: .01, skip: 'r' }); box('deep', [x1 - .03, .01, -.54], [x1, .12, -.1], { r: .01, skip: 'r' });

  yield;
  // Range, pots and hood
  const rx = .7;
  box('front', [rx, .06, z0], [rx + 1, .9, -1.86], { r: .025, k: 2, skip: 'kb' }); box('iron', [rx - .01, .9, z0], [rx + 1.01, .945, -1.84], { r: .012, skip: 'k' }); box('steel', [rx - .01, .945, z0], [rx + 1.01, 1.12, z0 + .05], { r: .012, skip: 'k' });
  box('iron', [rx + .14, .24, -1.87], [rx + .88, .6, -1.85], { r: .02, k: 2 }); pipe('chrome', [[rx + .14, .67, -1.85], [rx + .16, .67, -1.8], [rx + .86, .67, -1.8], [rx + .88, .67, -1.85]], .016);
  for (let i = 0; i < 5; i++) ball('enamel', [rx + .15 + i * .18, .79, -1.85], .032, { rings: 4, seg: 8 });
  for (const [x, z] of [[.27, -2.05], [.75, -2.05], [.27, -2.38], [.75, -2.38]]) turn('dark', [rx + x, .946, z], [[.15, 0], [.15, .018], [.11, .02], [.11, .006]], { seg: 14 });
  const px = rx + .27; turn('enamel', [px, .966, -2.1], [[.17, 0], [.185, .02], [.185, .25, 1], [.195, .262], [.19, .275], [.165, .285]], { seg: 20 }); turn('enamel', [px, 1.25, -2.1], [[.18, 0], [.15, .035], [.06, .06], [.0001, .062]], { seg: 20 }); ball('iron', [px, 1.335, -2.1], .028, { rings: 4, seg: 8 });
  for (const s of [-1, 1]) pipe('iron', bend([px + s * .18, 1.14, -2.1], [px + s * .27, 1.17, -2.1], [px + s * .18, 1.2, -2.1], 4), .014, { seg: 5 });
  const fx = rx + .75; turn('iron', [fx, .966, -2.04], [[.0001, .012], [.13, .012], [.165, .055], [.172, .055], [.14, 0], [.0001, 0]], { seg: 18 }); pipe('iron', [[fx + .1, 1.005, -1.93], [fx + .22, 1.03, -1.76]], .016, { seg: 6 }); ball('paper', [fx - .02, .986, -2.05], .1, { rings: 5, seg: 12, squash: .2 }); ball('cheese', [fx - .03, 1.0, -2.04], .042, { rings: 5, seg: 10, squash: .6 });
  yield;
  // Ladle, turner and whisk on a rail
  pipe('chrome', [[rx + .12, 1.64, z0 + .06], [rx + .9, 1.64, z0 + .06]], .009, { seg: 6 });
  for (const x of [.2, .38, .56, .74]) pipe('chrome', [[rx + x, 1.645, z0 + .075], [rx + x, 1.37, z0 + .075]], .008, { seg: 5 });
  ball('chrome', [rx + .2, 1.335, z0 + .1], .05, { rings: 5, seg: 10, squash: .7 }); box('chrome', [rx + .335, 1.25, z0 + .07], [rx + .425, 1.38, z0 + .08], { r: .004 }); ball('chrome', [rx + .56, 1.315, z0 + .085], .042, { rings: 6, seg: 8, squash: 1.7 }); box('wood', [rx + .705, 1.24, z0 + .066], [rx + .775, 1.38, z0 + .086], { r: .008 });
  { const y0 = 1.92, y1 = 2.04, y2 = 2.42, a = [rx - .08, rx + 1.06, z0, -1.72], b = [rx + .25, rx + .75, z0, -2.2];
    box('steel', [a[0], y0, a[2]], [a[1], y1, a[3]], { r: .015, skip: 'k' });
    const q = (p) => patch('steel', [[p[0], p[1]], [p[3], p[2]]].map((r) => r.map((x) => ({ p: x, n: unit(cross(sub(p[1], p[0]), sub(p[3], p[0]))) }))));
    q([[a[0], y1, a[3]], [a[1], y1, a[3]], [b[1], y2, b[3]], [b[0], y2, b[3]]]); q([[a[1], y1, a[3]], [a[1], y1, a[2]], [b[1], y2, b[2]], [b[1], y2, b[3]]]); q([[a[0], y1, a[2]], [a[0], y1, a[3]], [b[0], y2, b[3]], [b[0], y2, b[2]]]);
    box('steel', [b[0], y2, z0], [b[1], HIGH, b[3]], { r: .015, skip: 'ktb' }); box('lamp', [rx + .22, 1.905, -2.2], [rx + .78, 1.918, -2], { r: .004, name: 'hoodlight' }); }

  yield;
  // Fridge, with the dry store on top: a box, eggs and cans
  box('steel', [1.78, .08, z0], [2.63, 2.08, -1.84], { r: .03, k: 2, skip: 'kb' }); box('iron', [1.82, .012, z0], [2.59, .1, -1.9], { r: .01, skip: 'kb' });
  for (const [a, b] of [[1.8, 2.195], [2.212, 2.61]]) box('steel', [a, .13, -1.86], [b, 1.86, -1.8], { r: .022, k: 2, skip: 'k' }); for (const x of [2.14, 2.268]) pipe('iron', [[x, .82, -1.79], [x, .84, -1.755], [x, 1.32, -1.755], [x, 1.34, -1.79]], .015, { seg: 6 });
  box('dark', [2.02, 1.91, -1.85], [2.38, 2.03, -1.832], { r: .01 }); box('led', [2.1, 1.945, -1.834], [2.3, 1.995, -1.828], { r: .003, name: 'led' });
  box('box', [1.85, 2.08, -2.46], [2.2, 2.3, -2.02], { r: .008, skip: 'b' }); box('bin', [1.89, 2.3, -2.4], [2.16, 2.325, -2.08], { r: .008, skip: 'b' }); for (let i = 0; i < 6; i++) ball('china', [1.94 + (i % 3) * .085, 2.352, -2.31 + (i > 2) * .13], .036, { rings: 5, seg: 8, squash: 1.2 });
  for (const [x, z, m] of [[2.3, -2.05, 'red'], [2.44, -2.08, 'cheese'], [2.56, -2.03, 'leaf'], [2.37, -2.24, 'blue']]) { turn('chrome', [x, 2.08, z], [[.054, 0], [.056, .004], [.056, .15, 1], [.05, .152], [.0001, .146]], { seg: 14 }); turn(m, [x, 2.095, z], [[.0572, 0], [.0572, .118]], { seg: 14 }); }

  yield;
  // Hand sink on the right wall, with soap and a sign
  box('steel', [2.2, .74, -1.76], [x1, .9, -1.14], { r: .03, k: 2, skip: 'r' }); box('dark', [2.27, .895, -1.68], [2.58, .905, -1.22], { r: .004 }); box('steel', [x1 - .05, .9, -1.76], [x1, 1.02, -1.14], { r: .012, skip: 'r' });
  pipe('chrome', [[x1, 1.1, -1.45], ...bend([2.58, 1.1, -1.45], [2.4, 1.16, -1.45], [2.4, 1.0, -1.45], 7)], .02); for (const z of [-1.56, -1.34]) { pipe('chrome', [[x1, 1.1, z], [x1 - .06, 1.1, z]], .014, { seg: 6 }); ball('chrome', [x1 - .07, 1.1, z], .03, { rings: 4, seg: 8 }); }
  pipe('chrome', [[2.44, .75, -1.45], [2.44, .5, -1.45], ...bend([2.44, .46, -1.45], [2.44, .36, -1.45], [2.54, .36, -1.45], 5), [x1, .36, -1.45]], .03);
  box('blue', [x1 - .09, 1.3, -1.78], [x1, 1.5, -1.67], { r: .015, skip: 'r' }); print('wash', [x1 - .006, 1.31, -1.6], [0, 0, .34], [0, .3, 0]);

  yield;
  // Prep table: board, tomatoes, greens, a cloth, a covered dish, and boxes of food below
  const tx = [.42, 1.8], tz = [-1.42, -.78]; box('steel', [tx[0], .84, tz[0]], [tx[1], .9, tz[1]], { r: .018, k: 2 }); box('steel', [tx[0] + .06, .26, tz[0] + .05], [tx[1] - .06, .3, tz[1] - .05], { r: .012 });
  for (const x of [tx[0] + .06, tx[1] - .06]) for (const z of [tz[0] + .06, tz[1] - .06]) pipe('steel', [[x, .02, z], [x, .85, z]], .026);
  for (const [x, m, h] of [[.7, 'china', .2], [.99, 'cheese', .16], [1.28, 'china', .24], [1.55, 'leaf', .15]]) box(m, [x - .12, .3, -1.26], [x + .12, .3 + h, -.96], { r: .03, k: 2, skip: 'b' });
  box('wood', [.54, .9, -1.28], [1.16, .94, -.92], { r: .015, k: 2, skip: 'b' });
  for (const [x, z, q] of [[.66, -1.16, .062], [.79, -1.07, .066], [.7, -1.02, .056]]) { ball('tomato', [x, .94 + q * .85, z], q, { squash: .86 }); ball('leaf', [x, .94 + q * 1.72, z], q * .3, { rings: 3, seg: 6, squash: .4 }); }
  for (let i = 0; i < 7; i++) ball(i % 2 ? 'leaf' : 'moss', [1.01 + Math.cos(i * 2.2) * .055, .985 + (i % 3) * .018, -1.14 + Math.sin(i * 2.2) * .055], .058, { rings: 4, seg: 8 });
  box('chrome', [.86, .943, -1.01], [1.04, .949, -.975], { r: .002 }); box('iron', [1.04, .94, -1.005], [1.14, .958, -.98], { r: .006 });
  box('cloth', [1.2, .9, -.95], [1.4, .912, -.81], { r: .005, skip: 'b' }); box('cloth', [1.2, .912, -.95], [1.33, .924, -.82], { r: .005, skip: 'b' });
  turn('china', [1.55, .9, -1.14], [[.2, 0], [.225, .018], [.215, .022], [.0001, .016]], { seg: 22 }); turn('chrome', [1.55, .92, -1.14], [[.18, 0], [.178, .05], [.155, .115], [.105, .162], [.04, .182], [.0001, .184]], { seg: 26 }); ball('brass', [1.55, 1.125, -1.14], .024, { rings: 4, seg: 8 });

  yield;
  // Two lamps over the prep table and one over the guests. Each hangs from the ceiling and can swing.
  [[.76, -1.1], [1.46, -1.1], [-.95, -1.2]].forEach(([x, z], i) => { group = `lamp${i}`; const y = i < 2 ? 2.16 : 1.98; pipe('iron', [[x, HIGH, z], [x, y + .26, z]], .009, { seg: 5 }); turn('shade', [x, y, z], [[.2, 0], [.19, .05], [.12, .16], [.045, .22], [.03, .29], [.0001, .3]], { seg: 20 }); turn('lamp', [x, y + .005, z], [[.0001, .02], [.17, .02]], { seg: 14, name: 'pendant' }); }); group = 'shop';

  yield;
  // On and along the right wall: bin, mouse hole, shelf of cleaning products, papers, poster, apron
  { const c = [2.04, -.52]; turn('bin', [c[0], .012, c[1]], [[.16, 0], [.19, .48], [.205, .48, 1], [.205, .53], [.18, .53], [.17, .3]], { seg: 20 }); turn('dark', [c[0], .4, c[1]], [[.0001, 0], [.176, 0]], { seg: 14 }); for (const [x, z, m] of [[-.06, .02, 'paper'], [.06, -.04, 'cheese'], [.01, .08, 'red']]) ball(m, [c[0] + x, .47, c[1] + z], .066, { rings: 5, seg: 8 }); }
  patch('dark', [0, 1].map((v) => Array.from({ length: 9 }, (_, u) => { const t = (u / 8) * Math.PI; return { p: [x1 - .004, .012 + v * .19 * Math.sin(t), -.7 - .12 * Math.cos(t)], n: [-1, 0, 0] }; })), { name: 'hole' });
  box('wood', [x1 - .24, 1.86, -1.8], [x1, 1.9, -.96], { r: .01, skip: 'r' }); for (const [z, m, h] of [[-1.68, 'blue', .2], [-1.52, 'cheese', .16], [-1.36, 'enamel', .22], [-1.2, 'china', .13], [-1.06, 'leaf', .18]]) turn(m, [x1 - .12, 1.9, z], [[.05, 0], [.055, .01], [.055, h, 1], [.042, h + .03], [.018, h + .05], [.02, h + .08], [.0001, h + .08]], { seg: 12 });
  box('wood', [x1 - .02, 1.36, -1.02], [x1, 1.76, -.7], { r: .008, skip: 'r' }); print('sheet', [x1 - .026, 1.38, -.99], [0, 0, .26], [0, .33, 0]); box('brass', [x1 - .04, 1.7, -.9], [x1 - .018, 1.74, -.82], { r: .006 });
  box('green', [x1 - .02, 2.2, -.98], [x1, 2.76, -.56], { r: .008, skip: 'r' }); print('poster', [x1 - .024, 2.23, -.95], [0, 0, .36], [0, .5, 0]);
  pipe('brass', [[x1, 1.84, -.38], [x1 - .05, 1.84, -.38], [x1 - .06, 1.87, -.38]], .01, { seg: 6 });
  patch('apron', [0, .3, .4, .7, 1].map((v) => Array.from({ length: 9 }, (_, u) => { const t = u / 8 - .5, w = v < .35 ? .06 + v * .22 : .2 + v * .13, f = Math.sin(u * 2.35) * .012 * (.4 + v); return { p: [x1 - .035 - f - .03 * (1 - 4 * t * t), 1.84 - v * .8, -.38 + t * w * 1.1], n: [-1, .1, Math.cos(u * 2.35) * .35] }; })).reverse(), { name: 'apron' });

  yield;
  // The dining side, behind the window: table and stools, cups, the menu and the restroom door
  turn('wood', [-.95, .72, -1.2], [[.0001, 0], [.4, 0], [.42, .02], [.4, .045], [.0001, .045]], { seg: 24 }); turn('iron', [-.95, .012, -1.2], [[.24, 0], [.22, .02], [.035, .05], [.03, .71]], { seg: 14 });
  for (const [x, z] of [[-1.62, -1.35], [-.42, -1.62]]) { turn('enamel', [x, .46, z], [[.0001, 0], [.17, 0], [.18, .02], [.175, .055], [.0001, .065]], { seg: 18 }); turn('iron', [x, .012, z], [[.15, 0], [.14, .02], [.03, .04], [.026, .45]], { seg: 12 }); }
  turn('china', [-1.02, .765, -1.12], [[.0001, 0], [.09, 0], [.13, .018], [.125, .022], [.0001, .008]], { seg: 16 }); turn('enamel', [-.78, .765, -1.26], [[.035, 0], [.04, .08], [.018, .12], [.018, .16], [.0001, .165]], { seg: 10 });
  box('deep', [-.62, .012, z0], [.4, .92, -2.12], { r: .015, skip: 'kb' }); box('wood', [-.66, .92, z0], [.44, .97, -2.08], { r: .012, skip: 'k' }); for (const x of [-.57, -.07]) box('green', [x, .12, -2.13], [x + .42, .82, -2.1], { r: .02, skip: 'k' });
  box('wood', [-.6, 1.5, z0], [.36, 1.54, z0 + .22], { r: .01, skip: 'k' }); for (let i = 0; i < 5; i++) turn(i % 3 === 1 ? 'enamel' : 'china', [-.48 + i * .18, 1.54, z0 + .12], i % 2 ? [[.045, 0], [.05, .12], [.041, .12], [.036, .02]] : [[.035, 0], [.08, .03], [.075, .035], [.0001, .02]], { seg: 12 });
  turn('china', [-.3, .97, -2.34], [[.05, 0], [.055, .02], [.045, .2], [.05, .26], [.0001, .26]], { seg: 14 }); turn('brass', [.12, .97, -2.34], [[.09, 0], [.1, .02], [.1, .22, 1], [.09, .25], [.03, .29], [.0001, .3]], { seg: 16 });
  box('brass', [-.64, 2.0, z0], [.38, 2.6, z0 + .035], { r: .012, skip: 'k' }); print('menu', [-.6, 2.04, z0 + .037], [.94, 0, 0], [0, .52, 0]);
  box('cream', [-1.74, .012, z0], [-.92, 2.12, z0 + .03], { r: .01, skip: 'kb' }); box('green', [-1.67, .02, z0 + .02], [-.99, 2.05, z0 + .05], { r: .012, skip: 'kb' }); for (const y of [.18, 1.02]) box('deep', [-1.56, y, z0 + .045], [-1.1, y + .7, z0 + .058], { r: .012, k: 2, skip: 'k' }); ball('brass', [-1.06, .98, z0 + .08], .03, { rings: 5, seg: 8 }); print('wc', [-1.45, 1.76, z0 + .06], [.24, 0, 0], [0, .24, 0]);

  yield;
  // ---- The front that rolls up: five sections, glass above, wood below --------------------------------------
  const bx = [.03, 2.6], ph = (HIGH - .02) / 5;
  for (let i = 0; i < 5; i++) {
    group = `front${i}`; const y = .012 + i * ph, t = y + ph - .008;
    if (i < 2) { box('green', [bx[0], y, -.1], [bx[1], t, -.03], { r: .012, name: 'section' }); for (let j = 0; j < 3; j++) { const a = bx[0] + .08 + j * ((bx[1] - bx[0] - .05) / 3); box('green', [a, y + .1, -.05], [a + (bx[1] - bx[0]) / 3 - .13, t - .1, -.008], { r: .03, k: 2, skip: 'k' }); } } else {
      box('green', [bx[0], y, -.1], [bx[1], y + .055, -.03], { r: .01 }); box('green', [bx[0], t - .055, -.1], [bx[1], t, -.03], { r: .01 });
      for (let j = 0; j <= 3; j++) { const a = bx[0] + (j * (bx[1] - bx[0] - .07)) / 3; box('green', [a, y + .04, -.098], [a + .07, t - .04, -.032], { r: .01 }); }
      group = `pane${i}`; flat('glass', [bx[0] + .04, y + .05, -.065], [bx[1] - bx[0] - .08, 0, 0], [0, ph - .11, 0]); group = `front${i}`;
    }
    if (i === 0) { box('dark', [bx[0], y - .01, -.105], [bx[1], y + .015, -.025], { r: .005 }); pipe('brass', [[1.18, .3, -.03], [1.2, .3, .02], [1.44, .3, .02], [1.46, .3, -.03]], .014, { seg: 6 }); }
  }
  yield;
  // The steel shutter of a restaurant that was ordered closed. It covers the opening and the window.
  group = 'shutter'; flat('shutter', [.02, 0, .06], [2.6, 0, 0], [0, HIGH, 0], { name: 'shutter' }); box('iron', [.02, 0, .045], [2.62, .07, .085], { r: .012 });
  group = 'shutter2'; flat('shutter', [-1.56, .74, .06], [1.34, 0, 0], [0, HIGH - .74, 0], { name: 'shutter' }); box('iron', [-1.56, .74, .045], [-.22, .8, .085], { r: .012 });
  group = 'notice'; flat('paper', [.92, 1.28, .075], [.8, 0, 0], [0, .52, 0], { name: 'notice', shadow: false });

  group = 'glass'; flat('glass', [-1.5, .74, -.045], [1.22, 0, 0], [0, 2.23, 0], { name: 'pane' }); flat('glass', [dx[0] + .13, .78, -.04], [.62, 0, 0], [0, 1.5, 0], { name: 'pane' }); flat('glass', [dx[0], 2.5, -.045], [.88, 0, 0], [0, .52, 0], { name: 'pane' });

  yield;
  // ---- New York ------------------------------------------------------------------------------------------------
  group = 'shop';
  { const c = [-3.02, 0, .98]; // a hydrant
    turn('enamel', c, [[.17, 0], [.17, .05], [.12, .06, 1], [.115, .08], [.115, .4], [.15, .41, 1], [.15, .45], [.12, .46], [.115, .5], [.085, .58], [.035, .62], [.035, .67], [.0001, .675]], { seg: 16 });
    for (const [a, b] of [[[-.1, .33, 0], [-.21, .33, 0]], [[.1, .33, 0], [.21, .33, 0]], [[0, .3, .1], [0, .3, .23]]]) { const at = (q) => q.map((x, i) => x + c[i]); pipe('enamel', [at(a), at(b)], .055, { seg: 10 }); const e = at(b), d = unit(sub(b, a)); pipe('brass', [e.map((x, i) => x - d[i] * .015), e.map((x, i) => x + d[i] * .03)], .062, { seg: 10 }); ball('brass', e.map((x, i) => x + d[i] * .035), .045, { rings: 4, seg: 8 }); } }
  yield;
  // The board on the sidewalk, with the points
  stand([3.02, 0, .92], -.3, 0, () => { for (const s of [1, -1]) { stand([0, 0, s * .2], s > 0 ? 0 : Math.PI, -.2, () => { box('wood', [-.36, .02, -.03], [.36, 1.06, 0], { r: .012, k: 2 }); box('slate', [-.31, .16, -.01], [.31, 1.01, .006], { r: .004, skip: 'k' }); if (s > 0) { group = 'board'; flat('slate', [-.31, .16, .007], [.62, 0, 0], [0, .85, 0], { name: 'board', shadow: false }); group = 'shop'; } }); } });
  { const c = [-1.55, 4.3, -1.55]; // a water tank on the roof
    for (const [x, z] of [[-.34, -.34], [.34, -.34], [.34, .34], [-.34, .34]]) pipe('iron', [[c[0] + x * 1.08, c[1], c[2] + z * 1.08], [c[0] + x, c[1] + .5, c[2] + z]], .028, { seg: 6 });
    for (const [a, b] of [[[-.36, .1, .36], [.35, .45, .35]], [[.36, .1, .36], [-.35, .45, .35]], [[-.36, .1, -.36], [-.35, .45, .35]], [[-.36, .1, .36], [-.35, .45, -.35]]]) pipe('iron', [a, b].map((q) => q.map((x, i) => x + c[i])), .012, { seg: 5 });
    turn('barrel', [c[0], c[1] + .5, c[2]], [[.5, 0], [.5, .05], [.5, .82]], { seg: 28 }); for (const h of [.1, .4, .7]) turn('iron', [c[0], c[1] + .5 + h, c[2]], [[.505, 0], [.512, .005], [.512, .03], [.505, .035]], { seg: 28 }); turn('tar', [c[0], c[1] + 1.32, c[2]], [[.5, 0], [.57, -.01], [.57, .01], [.28, .22], [.03, .4], [.0001, .4]], { seg: 28 }); ball('tar', [c[0], c[1] + 1.74, c[2]], .035, { rings: 4, seg: 8 }); }
  yield;
  // the kitchen's vent
  box('steel', [.6, 4.3, -2.25], [1.2, 4.62, -1.75], { r: .03, k: 2, skip: 'b' }); turn('steel', [.9, 4.62, -2], [[.13, 0], [.13, .3], [.2, .32, 1], [.2, .38], [.05, .46], [.0001, .465]], { seg: 16 });
  yield;
  // a drainpipe down the side
  pipe('green', [[L - .06, 4.3, -2.2], [L - .06, .2, -2.2], [L - .16, .06, -2.2]], .05, { seg: 8 }); for (const y of [.8, 2.2, 3.6]) turn('green', [L - .06, y, -2.2], [[.05, 0], [.062, .005], [.062, .06], [.05, .065]], { seg: 10 });

  return { patches, sun: unit([-.5, .82, .62]) };
}

/** The whole model at once. */
export function scene() { const b = building(); for (;;) { const { done, value } = b.next(); if (done) return value; } }
