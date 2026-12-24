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
