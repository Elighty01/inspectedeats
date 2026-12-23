// Draws the icons and the pictures shown when a page is shared. Only needed
// again if the name or the look of the site changes:
//   node tools/pictures.mjs        (needs Playwright and Chrome)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import settings from '../settings.mjs';
import { storefront } from '../site/shared/shop.mjs';

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'site/static/img');
fs.mkdirSync(out, { recursive: true });

const mark = `<rect width="40" height="40" rx="7" fill="#0b4f3e"/><rect x="5" y="6" width="14" height="28" fill="#cfe8dd"/><rect x="8" y="12" width="8" height="11" fill="#fff"/><path d="M21 6h14v26l-2.3 2-2.4-2-2.3 2-2.3-2-2.4 2-2.3-2z" fill="#fff"/><path d="M24 12h8M24 17h8M24 22h5" stroke="#b3141f" stroke-width="2"/>`;
fs.writeFileSync(path.join(out, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${mark}</svg>\n`);

const styles = path.join(root, 'site/styles');
const css = fs.readdirSync(styles).sort().map((f) => fs.readFileSync(path.join(styles, f), 'utf8')).join('\n')
  .replace(/url\(fonts\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'site/static/fonts', f)).toString('base64')})`);
// With points: the doors stand open on the ticket. Without: they are ajar and nothing is given away.
const shop = (g, points, r = '') => storefront({ sign: 'What did they find?', g, points, r, none: '', cls: points == null ? 'ajar' : '' });
// name: [text, background, storefront]
const cards = {
  home: ['The window shows a letter. We show you the kitchen.', 'taxi', shop('A', '28+', 'C')],
  gap: ['The card says A. The latest inspection says otherwise.', 'coral', shop('A', '28+', 'C')],
  A: ['An A in the window. See what the inspector found.', 'mint', shop('A', '0–13', 'A')],
  B: ['A B in the window. See what the inspector found.', 'amber', shop('B', '14–27', 'B')],
  C: ['A C in the window. See what the inspector found.', 'coral', shop('C', '28+', 'C')],
  pending: ['Grade pending. See what the inspector found.', 'amber', shop('P', null)],
  closed: ['Closed by the health inspector. See what was found.', 'rose', shop('X', null)],
  record: ['See what the health inspector found, in plain English.', 'sky', shop('N', null).replace('Not graded yet', '?')],
  pests: ['Rats, mice, roaches, flies. Where inspectors found them.', 'coral', shop('A', null)],
};
const page = (text, field, art) => `<!doctype html><meta charset="utf-8"><style>${css}
html,body{width:1200px;height:630px;overflow:hidden;padding:0}
.front{height:606px;margin:0;padding:0 0 0 58px;display:grid;grid-template-columns:520px 1fr;gap:0 10px;align-items:center}
h1{font-size:62px;line-height:1}
.who{display:flex;gap:16px;align-items:center;font:800 31px/1 var(--sign);font-stretch:116%;margin:44px 0 0}.who svg{width:60px;height:60px}
.shop{max-width:none;width:640px;margin:18px 0 0 -14px}
.points b,.points.wide b{display:block;font-size:61px;margin-bottom:10px}.points{font-size:27px}.scale{font-size:27px;margin-top:12px}.ticket{padding-bottom:36px}
.ajar{--door:.44}.ajar .hang{display:none}.g-N .letter.words{font-size:150px}
</style><body class="f-${field}"><div class="front"><div><h1>${text}</h1><p class="who"><svg viewBox="0 0 40 40">${mark}</svg>${settings.name}</p></div>${art}</div>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
for (const [name, [text, field, art]] of Object.entries(cards)) {
  await tab.setContent(page(text, field, art));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(out, `share-${name}.jpg`), type: 'jpeg', quality: 84 });
}
for (const n of [180, 192, 512]) {
  await tab.setViewportSize({ width: n, height: n });
  await tab.setContent(`<style>body{margin:0;background:#0b4f3e}svg{display:block;width:${n}px;height:${n}px}</style><svg viewBox="0 0 40 40">${mark}</svg>`);
  await tab.screenshot({ path: path.join(out, `icon-${n}.png`) });
}
await browser.close();
console.log('Pictures drawn:', fs.readdirSync(out).join(', '));
