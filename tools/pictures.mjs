// Draws the icons and the pictures shown when a page is shared. Only needed
// again if the name or the look of the site changes:
//   node tools/pictures.mjs        (needs Playwright and Chrome, see tools/shop3d.mjs)
import fs from 'node:fs';
import path from 'node:path';
import settings from '../settings.mjs';
import { open, root } from './chrome.mjs';
import { photograph } from './stills.mjs';

const out = path.join(root, 'site/static/img');
fs.mkdirSync(out, { recursive: true });

const mark = `<rect width="40" height="40" rx="7" fill="#0b4f3e"/><rect x="5" y="6" width="14" height="28" fill="#cfe8dd"/><rect x="8" y="12" width="8" height="11" fill="#fff"/><path d="M21 6h14v26l-2.3 2-2.4-2-2.3 2-2.3-2-2.4 2-2.3-2z" fill="#fff"/><path d="M24 12h8M24 17h8M24 22h5" stroke="#b3141f" stroke-width="2"/>`;
fs.writeFileSync(path.join(out, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${mark}</svg>\n`);

const styles = path.join(root, 'site/styles');
const css = fs.readdirSync(styles).sort().map((f) => fs.readFileSync(path.join(styles, f), 'utf8')).join('\n').replace(/url\((fonts|3d)\//g, 'url(/$1/');
/** The shop with a grade in its window. Without points the front stays down and nothing is given away. */
const shop = (g, points, r) => ({ sign: 'What did they find?', g, points: points ?? '?', r, width: 1320, ...(points ? {} : { open: g === 'X' ? 1 : 0, lamp: 0, shut: g === 'X' ? 1 : 0 }) });
// name: [text, background, shop]
const cards = {
  home: ['The window shows a letter. We show you the kitchen.', 'taxi', shop('A', '28+', 'C')],
  gap: ['The card says A. The latest inspection says otherwise.', 'coral', shop('A', '28+', 'C')],
  A: ['An A in the window. See what the inspector found.', 'mint', shop('A', '0–13', 'A')],
  B: ['A B in the window. See what the inspector found.', 'amber', shop('B', '14–27', 'B')],
  C: ['A C in the window. See what the inspector found.', 'coral', shop('C', '28+', 'C')],
  pending: ['Grade pending. See what the inspector found.', 'amber', shop('P')],
  closed: ['Closed by the health inspector. See what was found.', 'rose', shop('X')],
  record: ['See what the health inspector found, in plain English.', 'sky', shop('?')],
  pests: ['Rats, mice, roaches, flies. Where inspectors found them.', 'coral', { ...shop('A'), open: 1, lamp: 1 }],
};
const photos = await photograph(Object.values(cards).map((c) => c[2]), .92);
const page = (text, field, photo) => `<!doctype html><meta charset="utf-8"><style>${css}
html,body{width:1200px;height:630px;overflow:hidden;padding:0}
.front{height:606px;margin:0;padding:0 0 0 58px;display:grid;grid-template-columns:510px 1fr;gap:0;align-items:center}
h1{font-size:62px;line-height:1}
.who{display:flex;gap:16px;align-items:center;font:800 31px/1 var(--sign);font-stretch:116%;margin:44px 0 0}.who svg{width:60px;height:60px}
img{display:block;width:660px;margin:0 0 0 -22px}
</style><body class="f-${field}"><div class="front"><div><h1>${text}</h1><p class="who"><svg viewBox="0 0 40 40">${mark}</svg>${settings.name}</p></div><img src="data:image/webp;base64,${photo.toString('base64')}"></div>`;

const tab = await open();
await tab.setViewportSize({ width: 1200, height: 630 });
for (const [i, [name, [text, field]]] of Object.entries(cards).entries()) {
  await tab.setContent(page(text, field, photos[i]));
  await tab.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()]));
  await tab.screenshot({ path: path.join(out, `share-${name}.jpg`), type: 'jpeg', quality: 84 });
}
for (const n of [180, 192, 512]) {
  await tab.setViewportSize({ width: n, height: n });
  await tab.setContent(`<style>body{margin:0;background:#0b4f3e}svg{display:block;width:${n}px;height:${n}px}</style><svg viewBox="0 0 40 40">${mark}</svg>`);
  await tab.screenshot({ path: path.join(out, `icon-${n}.png`) });
}
await tab.context().browser().close();
console.log('Pictures drawn:', fs.readdirSync(out).join(', '));
