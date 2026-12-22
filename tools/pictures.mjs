// Draws the icons and the pictures shown when a page is shared. Only needed
// again if the name or the look of the site changes:
//   node tools/pictures.mjs        (needs Playwright and Chrome)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import settings from '../settings.mjs';

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'site/static/img');
fs.mkdirSync(out, { recursive: true });

const mark = `<rect width="40" height="40" rx="7" fill="#0b4f3e"/><rect x="5" y="6" width="14" height="28" fill="#cfe8dd"/><rect x="8" y="12" width="8" height="11" fill="#fff"/><path d="M21 6h14v26l-2.3 2-2.4-2-2.3 2-2.3-2-2.4 2-2.3-2z" fill="#fff"/><path d="M24 12h8M24 17h8M24 22h5" stroke="#b3141f" stroke-width="2"/>`;
fs.writeFileSync(path.join(out, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${mark}</svg>\n`);

const css = fs.readFileSync(path.join(root, 'site/styles.css'), 'utf8').replace(/url\(fonts\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'site/static/fonts', f)).toString('base64')})`);
const pair = (g, big, scale, r) => `<div class="pair"><section class="win w-${g}"><h2>In the window</h2><div class="card"><span class="letter${g.length > 1 || 'PXN'.includes(g) ? ' words' : ''}">${{ P: 'Grade pending', X: 'Closed', N: 'Grade card' }[g] || g}</span></div></section><section class="kit"><h2>In the kitchen</h2><div class="hang"><div class="ticket"><p class="points r-${r}"><b>${big}</b></p><p class="scale">${scale}</p></div></div></section></div>`;
const cards = {
  home: ['The window shows a letter. We show you the kitchen.', pair('A', '28+', 'points', 'C')],
  gap: ['The card says A. The latest inspection says otherwise.', pair('A', '28+', 'points', 'C')],
  A: ['An A in the window. See what the inspector found.', pair('A', '0–13', 'points', 'A')],
  B: ['A B in the window. See what the inspector found.', pair('B', '14–27', 'points', 'B')],
  C: ['A C in the window. See what the inspector found.', pair('C', '28+', 'points', 'C')],
  pending: ['Grade pending. See what the inspector found.', pair('P', 'Points', 'and history', 'B')],
  closed: ['Closed by the health inspector. See what was found.', pair('X', 'What', 'was found', 'C')],
  record: ['See what the health inspector found, in plain English.', pair('N', 'Points', 'and history', 'A')],
  pests: ['Rats, mice, roaches, flies. Where inspectors found them.', pair('A', 'Mice', 'and more', 'C')],
};
const page = (text, art) => `<!doctype html><meta charset="utf-8"><style>${css}
html,body{width:1200px;height:630px;overflow:hidden}
.front{height:630px;padding:0;display:grid;grid-template-columns:590px 500px;gap:0 34px;align-content:center;padding:26px 38px 0}
.awning{position:absolute;top:0;left:0;right:0;margin:0;height:45px;background-size:84px 45px,84px 45px,84px 24px;background-position:0 0,42px 0,0 0;background-image:radial-gradient(circle at 21px 24px,#0b4f3e 20.5px,transparent 21.2px),radial-gradient(circle at 21px 24px,#cfe8dd 20.5px,transparent 21.2px),linear-gradient(90deg,#0b4f3e 50%,#cfe8dd 0)}
h1{font-size:60px;max-width:none}.who{display:flex;gap:18px;align-items:center;font:800 32px/1 var(--sign);font-stretch:118%;margin:40px 0 0}.who svg{width:62px;height:62px}
.pair{align-self:center}.pair section{min-height:400px;padding-top:24px}.pair h2{font-size:23px}.win .card{width:176px;margin-top:34px}.letter{font-size:140px}.letter.words{font-size:32px}.hang{width:206px;margin-top:30px}.points b{font-size:50px;white-space:nowrap}.ticket .scale{font-size:22px}
</style><div class="awning"></div><div class="front"><div><h1>${text}</h1><p class="who"><svg viewBox="0 0 40 40">${mark}</svg>${settings.name}</p></div>${art}</div>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, [text, art]] of Object.entries(cards)) {
  await tab.setContent(page(text, art));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(out, `share-${name}.png`) });
}
for (const n of [180, 192, 512]) {
  await tab.setViewportSize({ width: n, height: n });
  await tab.setContent(`<style>body{margin:0;background:#0b4f3e}svg{display:block;width:${n}px;height:${n}px}</style><svg viewBox="0 0 40 40">${mark}</svg>`);
  await tab.screenshot({ path: path.join(out, `icon-${n}.png`) });
}
await browser.close();
console.log('Pictures drawn:', fs.readdirSync(out).join(', '));
