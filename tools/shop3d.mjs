// Prepares the 3D shop. Only needed again when the model (site/client/model.js), the lights or the resting view change:
//   node tools/shop3d.mjs            works out the light, then takes the still pictures (about 15 minutes)
//   node tools/shop3d.mjs quick      the same, rougher, to try something out (half a minute)
//   node tools/shop3d.mjs stills     only takes the still pictures again
//   node tools/shop3d.mjs tiny       only makes the tiny versions of them again
// Needs a C compiler, Playwright and Chrome. Set PLAYWRIGHT_FROM and CHROME when they are not in the usual place.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { scene, MATERIALS } from '../site/client/model.js';

const root = path.resolve(import.meta.dirname, '..'), work = path.join(root, 'work/shop3d'), out = path.join(root, 'site/static/3d');
const what = process.argv[2] || 'all', SIZE = 1024, [SAMPLES, S] = what === 'quick' ? [40, 512] : [320, SIZE];
fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });

const { open } = await import('./chrome.mjs');

// ---- 1. Give every patch of the model its rectangle in the light map ------------------------------------------------
const { patches, sun } = scene();
const glass = (p) => MATERIALS[p.mat].name === 'glass';
function pack(scale) {
  const list = patches.map((p, i) => ({ i, w: Math.max(2, Math.round(p.w * scale * p.fine) + 1), h: Math.max(2, Math.round(p.h * scale * p.fine) + 1) })).filter((r) => !glass(patches[r.i])).sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  const sky = [[0, 0, S]], places = patches.map(() => [0, 0, 1, 1]); // the outline of what is already filled: [left, height, width]
  for (const r of list) {
    const w = r.w + 2, h = r.h + 2; let best = null;
    for (let s = 0; s < sky.length; s++) { const x = sky[s][0]; if (x + w > S) break; let y = 0, left = w, j = s; while (left > 0 && j < sky.length) { y = Math.max(y, sky[j][1]); left -= sky[j][2]; j++; } if (left > 0 || y + h > S) continue; if (!best || y < best.y || (y === best.y && x < best.x)) best = { x, y }; }
    if (!best) return null;
    places[r.i] = [best.x + 1, best.y + 1, r.w, r.h];
    const cut = []; for (const [x, y, width] of sky) { const a = Math.max(x, best.x), b = Math.min(x + width, best.x + w); if (a >= b) cut.push([x, y, width]); else { if (x < best.x) cut.push([x, y, best.x - x]); if (x + width > best.x + w) cut.push([best.x + w, y, x + width - best.x - w]); } }
    cut.push([best.x, best.y + h, w]); cut.sort((a, b) => a[0] - b[0]); sky.length = 0; for (const c of cut) { const l = sky.at(-1); if (l && l[1] === c[1]) l[2] += c[2]; else sky.push(c); }
  }
  return places;
}

// ---- 2. Work out the light -----------------------------------------------------------------------------------------
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const POWER = { pendant: [36, 26, 15], bulb: [10, 7, 4], hoodlight: [8, 7.2, 5.6] };
/** A lamp is a small square that shines down, just under the disc that glows. */
const lamps = patches.filter((p) => POWER[p.name]).flatMap((p) => {
  const side = [0, 1, 2].map((k) => { const x = p.pos.filter((_, i) => i % 3 === k); return [Math.min(...x), Math.max(...x)]; }), [wide, , deep] = side.map(([a, b]) => b - a);
  if (wide < .05 || deep < .05 || (p.name === 'hoodlight' && Math.abs(p.pos[1] - 1.905) > .003)) return [];
  const f = p.name === 'hoodlight' ? 1 : .886; return [[(side[0][0] + side[0][1]) / 2, side[1][0] - .012, (side[2][0] + side[2][1]) / 2, wide * f, 0, 0, 0, 0, deep * f, 0, -1, 0, ...POWER[p.name]]];
});
/** What rays can hit a part, and what it can see itself. The parts that move throw no shadow on the rest, and the back of the
    sign is lit as if nothing stood behind it, for when it turns over. */
const kind = (p) => (p.group === 'sign' ? [0, p.name === 'free' ? 8 : 1] : /^front/.test(p.group) ? [2, 3] : /^(shutter|notice)/.test(p.group) ? [4, 5] : glass(p) ? [0, 0] : [p.shadow ? 1 : 0, 1]);

async function light() {
  let lo = 5, hi = 200, places; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2, p = pack(mid); if (p) { lo = mid; places = p; } else hi = mid; }
  console.log(`${patches.length} patches, ${lo.toFixed(1)} spots per metre, ${lamps.length} lamps`);
  const parts = [], i32 = (...a) => parts.push(Buffer.from(Int32Array.from(a).buffer)), f32 = (a) => parts.push(Buffer.from(Float32Array.from(a).buffer));
  i32(S, S, patches.length, lamps.length);
  f32([...sun, 4.9, 4.3, 3.45, .42, .54, .72, .62, .63, .62, .4, .38, .33, 0, 0, 0]); // the sun, the sky overhead, the sky low down, the page
  patches.forEach((p, i) => { const m = MATERIALS[p.mat], [mask, sees] = kind(p); i32(p.nu, p.nv, ...places[i], mask, sees, +/awning|valance|apron/.test(p.name)); f32(m.pattern === 4 ? [.42, .52, .4] : m.metal ? linear(m.color).map((c) => c * .75) : linear(m.color)); for (const a of [p.us, p.vs, p.pos, p.nrm]) f32(a); });
  for (const l of lamps) f32(l);
  const file = (n) => path.join(work, n), bin = file('bake');
  fs.writeFileSync(file('scene.in'), Buffer.concat(parts));
  execFileSync(process.env.CC || 'cc', ['-O3', '-march=native', '-ffast-math', '-pthread', path.join(import.meta.dirname, 'bake.c'), '-lm', '-o', bin]);
  const t0 = Date.now(); execFileSync(bin, [file('scene.in'), file('light.raw'), String(SAMPLES), String(os.cpus().length)], { stdio: 'inherit' });
  console.log(`Light worked out in ${((Date.now() - t0) / 1000).toFixed(0)} seconds`);

  // Stored as the square root of the brightness, where 4 is white. The edges spread into the gaps between patches.
  const raw = new Float32Array(new Uint8Array(fs.readFileSync(file('light.raw'))).buffer), rgba = new Uint8Array(S * S * 8);
  for (const half of [0, 1]) {
    const a = raw.subarray(half * S * S * 3, (half + 1) * S * S * 3); let used = new Uint8Array(S * S); for (const [x, y, w, h] of places) if (w > 1) for (let j = y; j < y + h; j++) used.fill(1, j * S + x, j * S + x + w);
    for (let round = 0; round < 3; round++) { const was = used.slice(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { if (was[y * S + x]) continue; const sum = [0, 0, 0]; let n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(S - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(S - 1, x + 1); i++) if (was[j * S + i]) { n++; for (let c = 0; c < 3; c++) sum[c] += a[(j * S + i) * 3 + c]; } if (n) { used[y * S + x] = 1; for (let c = 0; c < 3; c++) a[(y * S + x) * 3 + c] = sum[c] / n; } } }
    for (let i = 0; i < S * S; i++) { const o = (half * S * S + i) * 4; for (let c = 0; c < 3; c++) rgba[o + c] = Math.round(Math.sqrt(Math.min(1, Math.max(0, a[i * 3 + c] / 4))) * 255); rgba[o + 3] = 255; }
  }
  const tab = await open(); const webp = Buffer.from(await tab.evaluate(async ([data, w, h]) => {
    const bytes = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0)), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(bytes, w, h), 0, 0); return c.toDataURL('image/webp', .9).split(',')[1];
  }, [Buffer.from(rgba).toString('base64'), S, S * 2]), 'base64');
  const name = `light-${crypto.createHash('sha256').update(webp).digest('hex').slice(0, 8)}.webp`;
  for (const f of fs.readdirSync(out)) if (f.startsWith('light-')) fs.rmSync(path.join(out, f));
  fs.writeFileSync(path.join(out, name), webp);
  fs.writeFileSync(path.join(root, 'site/client/places.js'), `// Written by tools/shop3d.mjs: the light map that belongs to model.js, and where each patch sits in it.\nexport const LIGHT = '3d/${name}';\nexport const SIZE = ${S};\nexport const PLACES = [${places.flat().join(',')}];\n`);
  console.log(`${name}: ${(webp.length / 1024).toFixed(0)} KB`);
}

const { stills, tiny } = await import('./stills.mjs');
if (!['stills', 'tiny'].includes(what)) await light();
if (!['light', 'tiny'].includes(what)) await stills(out);
if (what !== 'light') await tiny(out, path.join(root, 'site/tiny.mjs'));
await (await open()).context().browser().close();
