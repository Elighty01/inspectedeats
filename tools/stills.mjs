// Photographs of the 3D shop, taken with the same code that draws it in the visitor's browser.
import fs from 'node:fs';
import path from 'node:path';
import { open, root } from './chrome.mjs';

/**
 * @param {object[]} shots  { view: 'REST' | 'PLAY' | 'SMALL', width, sign, g, points, r, open, lamp, shut, field, colours, blank }
 *   blank leaves the sign, the card and the board empty, for the words that lie on top of them. top leaves off what is higher
 * @returns {Promise<Buffer[]>} pictures in WebP, with a transparent background
 */
export async function photograph(shots, quality = .86) {
  const tab = await open();
  await tab.addStyleTag({ content: fs.readFileSync(path.join(root, 'site/styles/1-base.css'), 'utf8').match(/@font-face[^}]*}/g).join('').replace(/url\(fonts/g, 'url(/fonts') });
  const data = await tab.evaluate(async ([shots, quality]) => {
    await Promise.all(['900 60px Archivo', '800 60px Archivo', '700 40px "Source Sans"'].map((f) => document.fonts.load(f)));
    const [{ engine }, art, S, { LIGHT }] = await Promise.all([import('/client/engine.js'), import('/client/art.js'), import('/shared/spots.mjs'), import('/client/places.js')]);
    const light = new Image(); light.src = `/${LIGHT}`; await light.decode();
    const canvas = document.createElement('canvas'), e = await engine(canvas, light, { weak: true }); e.print('prints', art.prints()); e.print('notice', art.notice());
    return shots.map((s) => {
      const empty = (c, tone) => { const g = c.getContext('2d'); g.fillStyle = tone; g.fillRect(0, 0, c.width, c.height); return c; };
      e.repaint(s.colours); e.print('sign', art.sign(s.blank ? '' : s.sign)); e.print('card', s.blank ? empty(art.card('A'), '#fff') : art.card(s.g)); e.print('board', s.blank ? empty(art.board(1, 'A'), '#1c2926') : art.board(s.points ?? null, s.r)); e.print('plate', art.plate(s.g !== 'X'));
      const view = S[s.view || 'REST'], w = s.width, h = Math.round(w / (s.view === 'SMALL' ? S.SMALL_SHAPE : S.SHAPE));
      e.draw({ w: w * 2, h: h * 2, view, open: s.open ?? 1, lamp: s.lamp ?? 1, shut: s.shut ?? 0, top: s.top, field: s.field || [.75, .7, .55] });
      const small = document.createElement('canvas'); small.width = w; small.height = h; const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h); return small.toDataURL('image/webp', quality).split(',')[1];
    });
  }, [shots, quality]);
  return data.map((d) => Buffer.from(d, 'base64'));
}

/** The pictures the pages start with. */
export async function stills(out) {
  const closed = { blank: true, open: 0, lamp: 0 }, shut = { blank: true, open: 1, lamp: 0, shut: 1, g: 'X' }, all = [
    ['shop-closed.webp', { ...closed, width: 820 }], ['shop-closed-2x.webp', { ...closed, width: 1240 }],
    ['shop-shut.webp', { ...shut, width: 820 }], ['shop-shut-2x.webp', { ...shut, width: 1240 }],
    ['shop-open-2x.webp', { blank: true, width: 1240 }], ['shop-play.webp', { blank: true, view: 'PLAY', width: 1120 }],
  ];
  // The small shops come in four liveries, each with its shutter down and up
  const LIVERY = [{}, { green: '#2c6795', deep: '#143a57', red: '#f0b01f', shade: '#f0b01f', brick: '#9a8f80' }, { green: '#8c3140', deep: '#4e161f', red: '#1d7a5f', shade: '#1d7a5f', brick: '#b98458' }, { green: '#c58a1c', deep: '#6f4a08', red: '#2f6f9f', shade: '#2f6f9f', brick: '#8b4a3a' }];
  LIVERY.forEach((colours, i) => { for (const [name, s] of [['shut', shut], ['open', { blank: true }]]) all.push([`lot-${i + 1}-${name}.webp`, { ...s, colours, view: 'SMALL', width: 520, top: 4.61 }]); });
  const files = await photograph(all.map((x) => x[1]), .82);
  files.forEach((b, i) => { fs.writeFileSync(path.join(out, all[i][0]), b); console.log(`${all[i][0]}: ${(b.length / 1024).toFixed(0)} KB`); });
}

/** Takes the colour profile out of a picture in WebP. In a tiny one it is most of the file. */
function bare(webp) {
  const parts = []; for (let at = 12; at < webp.length;) { const size = 8 + webp.readUInt32LE(at + 4), end = at + size + (size % 2); parts.push(webp.subarray(at, end)); at = end; }
  const kept = parts.filter((p) => p.toString('latin1', 0, 4) !== 'ICCP'); if (kept[0].toString('latin1', 0, 4) === 'VP8X') kept[0][8] &= ~0x20;
  const out = Buffer.concat([webp.subarray(0, 12), ...kept]); out.writeUInt32LE(out.length - 8, 4); return out;
}

/** The same pictures, tiny. A page brings its own along, so something of the shop stands there at once, also where the picture
    itself takes a second to arrive. Their outline is drawn in a little: nothing may show beside the sharp picture. */
export async function tiny(from, file) {
  const names = ['shop-closed', 'shop-shut', ...[1, 2, 3, 4].flatMap((i) => [`lot-${i}-open`, `lot-${i}-shut`])], tab = await open();
  const all = await tab.evaluate(async (pictures) => Promise.all(pictures.map(async ([data, w]) => {
    const i = new Image(); i.src = `data:image/webp;base64,${data}`; await i.decode();
    let c = i, width = i.width, height = i.height;
    while (width > w) { const k = Math.min(2, width / w); width /= k; height /= k; const next = document.createElement('canvas'); next.width = Math.round(width); next.height = Math.round(height); const g = next.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, next.width, next.height); c = next; }
    const g = c.getContext('2d'), px = g.getImageData(0, 0, c.width, c.height), was = px.data.slice(), solid = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && was[(y * c.width + x) * 4 + 3] > 250;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { let all = true; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) all &&= solid(x + k, y + j); px.data[(y * c.width + x) * 4 + 3] = all ? 255 : 0; }
    g.putImageData(px, 0, 0); return c.toDataURL('image/webp', .3).split(',')[1];
  })), names.map((n) => [fs.readFileSync(path.join(from, `${n}.webp`)).toString('base64'), n.startsWith('lot') ? 36 : 96]));
  fs.writeFileSync(file, `// Written by tools/shop3d.mjs: the still pictures of the shop, tiny. site/layout.mjs puts them into the pages.\nexport const TINY = {\n${all.map((x, i) => `  '${names[i]}': '${bare(Buffer.from(x, 'base64')).toString('base64')}',`).join('\n')}\n};\n`);
  console.log(`${names.length} tiny pictures: ${(fs.statSync(file).size / 1024).toFixed(1)} KB`);
}
