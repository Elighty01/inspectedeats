// One Chrome window for the tools that draw pictures. It can open the site's own files, and draw in 3D without a graphics card.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2', svg: 'image/svg+xml' };
export const root = path.resolve(import.meta.dirname, '..');
let tab;
export async function open() {
  if (tab) return tab;
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  tab = await browser.newPage({ reducedMotion: 'reduce' });
  tab.on('pageerror', (e) => console.log(`In the page: ${e.message.slice(0, 1500)}`));
  // http://site/… stands for the folder site/ of this project, with fonts and pictures where the finished site has them
  await tab.route('http://site/**', (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname), f = [`site${p}`, `site/static${p}`].map((x) => path.join(root, x)).find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
    return f ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f).slice(1)] || 'application/octet-stream' }) : r.fulfill(p === '/' ? { body: '<!doctype html><meta charset="utf-8"><body>', contentType: 'text/html' } : { status: 404, body: '' });
  });
  await tab.goto('http://site/');
  return tab;
}
