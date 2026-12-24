// Clicks through a built site in a real browser, on a phone and on a desktop.
//   node tests/serve.mjs dist 8080 / &  then  node tools/browser-check.mjs http://localhost:8080/
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require('playwright');

const url = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
let done = 0, someone = '';
async function step(name, job) {
  try { await job(); done++; console.log(`ok   ${name}`); } catch (e) { problems.push(name); console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 4).join('\n     ')}`); }
}

for (const [device, opts] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['phone', { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ ...opts, geolocation: { latitude: 40.7359, longitude: -73.9911 }, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript('globalThis.drawAnyway = true'); // this browser has no graphics card, but it can pretend
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(url) && !r.url().includes('/r/nothing-here')) errors.push(`${r.status()} ${r.url()}`); });
  const go = (p) => page.goto(url + p, { waitUntil: 'networkidle' });
  const fits = async (p) => { const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 0, `${p} is ${o}px too wide`); };

  await go('');
  const first = await page.$eval('.rows .who a', (a) => ({ href: a.href, name: a.textContent })); someone = first.name;

  await step(`${device}: suggestions appear while typing, and Enter opens one`, async () => {
    await page.fill('.find input', first.name.slice(0, 5));
    await page.waitForSelector('.find .sug:not([hidden]) li');
    assert.ok((await page.$$('.find .sug li')).length >= 2);
    await page.keyboard.press('Escape');
    assert.equal(await page.isVisible('.find .sug'), false);
    assert.equal(await page.inputValue('.find input'), first.name.slice(0, 5), 'Escape keeps the words');
    await page.fill('.find input', first.name.slice(0, 6));
    await page.waitForSelector('.find .sug:not([hidden]) li');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForURL((u) => u.href !== url);
    assert.ok(await page.$('h1'));
  });
  await step(`${device}: search finds a restaurant by name`, async () => {
    await go(`search/?q=${encodeURIComponent(first.name)}`);
    await page.waitForSelector('#out .places li');
    assert.ok((await page.$$eval('#out .places a', (l) => l.map((a) => a.textContent))).includes(first.name));
  });
  await step(`${device}: search copes with nonsense`, async () => {
    await go('search/?q=zzqqxx');
    await page.waitForFunction(() => /No restaurant matches/.test(document.getElementById('out').textContent));
  });
  await step(`${device}: search finds a ZIP code`, async () => {
    await go('search/?q=10003');
    await page.waitForSelector('#out .tags a');
    assert.match(await page.textContent('#out .tags'), /10003/);
  });
  await step(`${device}: near me lists the closest places and sorts them`, async () => {
    await go('near-me/');
    await page.click('#go');
    await page.waitForSelector('#list li');
    const n = (await page.$$('#list li')).length;
    assert.ok(n >= 10, `only ${n}`);
    await page.selectOption('#sort', 'high');
    const pts = await page.$$eval('#list .chip', (l) => l.map((x) => parseInt(x.textContent, 10)).filter(Number.isFinite));
    assert.ok(pts[0] >= pts[pts.length - 1]);
    await fits('near me');
  });
  await step(`${device}: near me works from a named place`, async () => {
    await go('near-me/#times-square');
    await page.waitForSelector('#list li');
    assert.match(await page.textContent('.near-tools h2'), /Times Square/);
  });
  await step(`${device}: watchlist saves, shows and removes`, async () => {
    await page.goto(first.href, { waitUntil: 'networkidle' });
    await page.click('[data-watch]');
    assert.equal(await page.textContent('[data-watch]'), 'On your watchlist');
    await page.evaluate(() => { const k = 'inspected-eats-watchlist'; const l = JSON.parse(localStorage[k]); l[0].d = '2020-01-01'; l.push({ i: 99999999, n: 'Gone Place', d: '2020-01-01' }); localStorage[k] = JSON.stringify(l); });
    await go('watchlist/');
    await page.waitForSelector('.watch li');
    assert.match(await page.textContent('.watch'), /New inspection/);
    assert.match(await page.textContent('.watch'), /No longer on the city’s list/);
    await fits('watchlist');
    await go('watchlist/');
    await page.waitForSelector('.watch li');
    assert.doesNotMatch(await page.textContent('.watch'), /New inspection/);
    for (let i = 0; i < 2; i++) { await page.click('.watch [data-x]'); await page.waitForTimeout(150); }
    await page.waitForFunction(() => /Nothing saved yet/.test(document.getElementById('out').textContent));
  });
  await step(`${device}: a restaurant without a ready-made page opens, and matches the data`, async () => {
    const rec = await page.evaluate(async (u) => { for (let s = 0; s < 40; s++) { const d = await (await fetch(`${u}data/r/${s}.json`)).json(); const r = Object.values(d).find((x) => !x.pg && x.k); if (r) return r; } return null; }, url);
    if (!rec) return;
    await go(`r/?id=${rec.i}`);
    await page.waitForSelector('.place-top h1');
    assert.equal(await page.textContent('.place-top h1'), rec.n);
    assert.equal(await page.textContent('.points b'), String(rec.k[2]));
    assert.equal(await page.$$eval('.place-top .pin', (l) => l.length), await page.$$eval('.vio li', (l) => l.length));
    await fits('record');
  });
  await step(`${device}: unknown records and pages explain themselves`, async () => {
    await go('r/?id=12345678');
    await page.waitForFunction(() => /No record for this restaurant/.test(document.body.textContent));
    await go('r/nothing-here/');
    assert.match(await page.textContent('h1'), /isn’t here/);
  });
  const shown = (sel) => page.$eval(sel, (e) => Number(getComputedStyle(e).opacity) > 0.9 && e.getBoundingClientRect().width > 8);
  const press = async (sel) => { const e = await page.$(sel); await e.scrollIntoViewIfNeeded(); await (opts.hasTouch ? e.tap() : e.click()); };
  await step(`${device}: the front rolls up by itself, and you can step inside, walk round and leave`, async () => {
    await go('');
    await page.waitForSelector('.home-top .shop.real.open', { timeout: 20000 });
    await page.waitForFunction(() => document.querySelector('.home-top .pin:last-child').getBoundingClientRect().width > 15);
    await press('.home-top .enter');
    await page.waitForSelector('.home-top .shop.in');
    assert.match(await page.textContent('.home-top .there p'), /things? found/);
    await press('.home-top .next');
    assert.equal(await page.$eval('.home-top .pin.now', (p) => p.getAttribute('aria-label')), await page.textContent('.home-top .there b'));
    assert.match(await page.textContent('.home-top .there span'), /^At [\d,]+ of these [\d,]+ restaurants$/);
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.$eval('.home-top .pins', (l) => [...l.children].findIndex((p) => p.classList.contains('now'))), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.home-top .shop.in'), null);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'btn plain enter', 'the keyboard is back where it started');
  });
  await step(`${device}: dragging turns the shop, and presses nothing by accident`, async () => {
    await go('');
    await page.waitForSelector('.home-top .shop.real.open', { timeout: 20000 });
    await page.$eval('.home-top .stage', (s) => s.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(2500);
    const at = () => page.$eval('.home-top .pin', (p) => p.getBoundingClientRect().left);
    const [before, pin] = [await at(), await (await page.$('.home-top .pin')).boundingBox()], x = pin.x + pin.width / 2, y = pin.y + pin.height / 2;
    if (opts.hasTouch) {
      const cdp = await ctx.newCDPSession(page), send = (type, dx) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y }] });
      await send('touchStart', 0); for (let i = 1; i <= 6; i++) await send('touchMove', i * -12); await send('touchEnd');
    } else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 80, y, { steps: 6 }); await page.mouse.up(); }
    await page.waitForTimeout(700);
    assert.ok(Math.abs(await at() - before) > 6 || !await shown('.home-top .pin'), 'the shop did not turn');
    assert.equal(await page.$('.home-top .shop.in'), null, 'a drag is not a press');
    assert.equal(page.url(), url);
  });
  await step(`${device}: the shop becomes the restaurant you are searching for`, async () => {
    await go('');
    await page.waitForSelector('.home-top .shop.real.open', { timeout: 20000 });
    const words = () => page.evaluate(() => [document.querySelector('.home-top .fact').textContent, document.querySelector('.try').getBoundingClientRect().top + scrollY]), own = await words();
    await page.fill('.find input', first.name.slice(0, 5));
    await page.waitForSelector('.find .sug:not([hidden]) li .tile');
    const tile = await page.$eval('.find .sug li .tile', (t) => t.className.slice(-1));
    await page.waitForFunction((g) => document.querySelector('.home-top .shop').dataset.g === g, tile);
    const [line, below] = await words();
    assert.match(line, { P: /grade is pending/, N: /no grade/, X: /ordered it closed/ }[tile] || new RegExp(`card says ${tile}\\.`), 'the words below are about the restaurant on the sign');
    assert.equal(below, own[1], 'and nothing on the page moves');
    await page.press('.find input', 'Escape');
    await page.waitForFunction(() => document.querySelector('.home-top .shop').dataset.g === 'A');
    assert.deepEqual(await words(), own);
    // Stepping inside while it plays somebody else: it is itself again, and you stay inside.
    await page.fill('.find input', first.name.slice(0, 6));
    await page.waitForSelector('.find .sug:not([hidden]) li .tile');
    await page.evaluate(() => document.querySelector('.home-top .enter').click());
    await page.waitForTimeout(600);
    assert.ok(await page.$('.home-top .shop.in'), 'thrown out again');
    assert.equal(await page.$eval('.home-top .shop', (s) => s.dataset.g), 'A');
    assert.deepEqual(await words(), own);
  });
  await step(`${device}: the kitchen follows as you read what was found`, async () => {
    const many = await page.evaluate(async (u) => { for (let s = 0; s < 80; s++) { const d = await (await fetch(`${u}data/r/${s}.json`)).json(); const r = Object.values(d).find((x) => x.pg && x.k && x.w[0] !== 'X' && x.h.find((h) => h[0] === x.k[0])?.[5].length > 4); if (r) return `r/${r.u}-${r.i}/`; } return null; }, url);
    if (!many) return;
    await go(many);
    await page.waitForSelector('.place-top .shop.real.open', { timeout: 20000 });
    const n = await page.$$eval('.vio li', (l) => l.length);
    assert.equal(await page.$$eval('.place-top .pin', (l) => l.length), n, 'one pin for every violation');
    await page.$eval('.vio li:nth-child(3)', (li) => scrollTo({ top: li.getBoundingClientRect().top + scrollY - (innerWidth > 900 ? innerHeight * 0.36 : 250), behavior: 'instant' }));
    await page.waitForFunction(() => document.querySelector('.vio li:nth-child(3)').classList.contains('now') && document.querySelector('.place-top .pin:nth-child(3)').classList.contains('now'));
    const seen = await page.evaluate(() => { const s = document.querySelector('.place-top .stage').getBoundingClientRect(), li = document.querySelector('.vio li:nth-child(3)').getBoundingClientRect(); return { stage: Math.min(s.bottom, innerHeight) - Math.max(0, s.top), clear: innerWidth > 900 || li.top > s.bottom }; });
    assert.ok(seen.stage > 150 && seen.clear, 'the shop stays in view and does not cover the words');
    await press('.place-top .next');
    await page.waitForFunction(() => document.querySelector('.vio li:nth-child(4)').classList.contains('now'));
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await fits('a restaurant with a walk');
  });
  await step(`${device}: the card in the explainer follows the city's rules`, async () => {
    await go('');
    await page.$eval('.try .stage', (s) => s.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForSelector('.try .shop.real.open', { timeout: 20000 });
    await page.waitForFunction(() => [...document.querySelectorAll('.try .pin')].every((p) => p.getBoundingClientRect().width > 30 && Number(getComputedStyle(p).opacity) > 0.9));
    const set = async (visit, points) => {
      await page.check(`.try input[value=${visit}]`, { force: true });
      await page.$$eval('.try .pin', (pins, left) => { for (const p of pins) { const n = Number(p.dataset.p), want = n <= left; if (want) left -= n; if ((p.getAttribute('aria-pressed') === 'true') !== want) p.click(); } }, points);
      assert.equal(await page.textContent('.try .flag'), `${points} points`);
      return page.$eval('.try .shop', (s) => s.dataset.g);
    };
    // A first visit never changes the card. A return visit sets it.
    for (const [visit, points, card] of [['first', 33, 'A'], ['first', 21, 'A'], ['return', 21, 'B'], ['return', 33, 'C'], ['first', 28, 'A'], ['return', 12, 'A'], ['return', 28, 'C'], ['return', 26, 'B'], ['return', 14, 'B']]) assert.equal(await set(visit, points), card, `${visit} visit, ${points} points`);
    assert.match(await page.textContent('.try .says'), /14 points on a return visit is a B/);
  });
  await step(`${device}: a column in the history opens its visit`, async () => {
    const many = await page.evaluate(async (u) => { for (let s = 0; s < 60; s++) { const d = await (await fetch(`${u}data/r/${s}.json`)).json(); const r = Object.values(d).find((x) => x.pg && x.h.filter((h) => h[2] != null && /^[CPX][IR]/.test(h[1])).length > 3); if (r) return `r/${r.u}-${r.i}/`; } return null; }, url);
    if (!many) return;
    await go(many);
    await page.click('.plot li:nth-child(2) a');
    await page.waitForSelector('.visit.here');
    assert.equal(await page.$eval('.visit.here', (v) => v.tagName === 'DETAILS' ? v.open : true), true);
  });
  await step(`${device}: borough filter and list tools work`, async () => {
    await go('closures/');
    const all = (await page.$$('.rows > li:not([hidden])')).length;
    if (await page.$('[data-filter]:not([hidden])')) {
      await page.click('[data-filter] [data-b="2"]');
      const some = (await page.$$('.rows > li:not([hidden])')).length;
      assert.ok(some < all);
      assert.ok((await page.$$eval('.rows > li:not([hidden])', (l) => l.every((x) => x.dataset.b === '2'))));
    }
    await go('zip/10003/');
    await page.selectOption('[data-tools] select', 'high');
    const pts = await page.$$eval('.places .chip', (l) => l.map((x) => parseInt(x.textContent, 10)).filter(Number.isFinite));
    assert.ok(pts[0] >= pts[1] && pts[1] >= pts[2]);
    await page.fill('[data-tools] input', 'pizza');
    await page.waitForFunction(() => /of/.test(document.querySelector('[data-tools] span').textContent));
  });
  await step(`${device}: no page is wider than the screen`, async () => {
    for (const p of ['', 'closures/', 'pests/', 'pests/rats/', 'mismatched-grades/', 'highest-scores/', 'perfect-scores/', 'brooklyn/', 'zip/11211/', 'cuisine/', 'cuisine/pizza/', 'chain/', 'chain/starbucks/', 'violations/', 'numbers/', 'weekly/', 'how-grades-work/', 'alerts/', 'about/', 'corrections/', 'privacy/', 'terms/', 'search/']) { await go(p); await fits(p || 'home'); }
    await page.goto(first.href); await fits('restaurant');
  });
  await step(`${device}: no script errors or missing files`, async () => assert.deepEqual(errors, []));
  await ctx.close();
}
const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
await step('without JavaScript the records are still readable', async () => {
  await plain.goto(`${url}closures/`);
  await plain.click('.rows .who a');
  assert.ok(await plain.$('.verdict') && await plain.$('.vio, .visits'));
  assert.equal(await plain.$eval('.shop .pin', (p) => getComputedStyle(p).opacity), '1', 'the pins stand in the still picture');
  assert.equal(await plain.$eval('.shop .pin', (p) => p.getAttribute('href')), '#f1');
});
await step('when the device takes the graphics away, the still picture steps in until they are back', async () => {
  const tab = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await tab.addInitScript('globalThis.drawAnyway = true');
  await tab.goto(url);
  await tab.waitForSelector('.home-top .shop.real.open', { timeout: 20000 });
  await tab.click('.home-top .enter');
  await tab.evaluate(() => { globalThis.cut = document.querySelector('.home-top canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); cut.loseContext(); });
  await tab.waitForSelector('.home-top .shop.plain.in');
  assert.equal(await tab.$eval('.home-top .flat', (f) => getComputedStyle(f).visibility), 'visible');
  await tab.waitForTimeout(300);
  await tab.evaluate(() => cut.restoreContext());
  await tab.waitForSelector('.home-top .shop.real.in:not(.plain)', { timeout: 20000 });
});
await step('a search that ends while the 3D shop is still getting ready leaves the right name on the sign', async () => {
  const tab = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await tab.addInitScript(() => {
    globalThis.drawAnyway = true; globalThis.painted = []; let first = true;
    const wait = setTimeout; globalThis.setTimeout = (job, ms, ...a) => wait(job, ms === 40 ? 500 : ms, ...a); // a slow graphics card: the first picture takes seconds
    const { fillText } = CanvasRenderingContext2D.prototype, { flush } = WebGL2RenderingContext.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...a) { painted.push(text); return fillText.call(this, text, ...a); };
    WebGL2RenderingContext.prototype.flush = function () { if (first) { first = false; document.querySelector('.find input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } return flush.call(this); };
  });
  let release; const held = new Promise((r) => { release = r; });
  await tab.route('**/3d/light-*', async (r) => { await held; await r.continue(); });
  await tab.goto(url);
  await tab.fill('.find input', someone.slice(0, 5));
  await tab.waitForSelector('.find .sug:not([hidden]) li .tile');
  await tab.waitForFunction(() => document.querySelector('.home-top .on-sign').textContent.trim() !== 'Your corner spot');
  release();
  await tab.waitForSelector('.home-top .shop.real', { timeout: 20000 });
  assert.ok((await tab.evaluate(() => painted)).includes('Your corner spot'), 'the shop has its own name again');
});
await step('on a slow connection the shop stands there before its picture has arrived', async () => {
  const slow = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await slow.route(/\/3d\/shop-/, () => {}); // it never arrives
  await slow.goto(url, { waitUntil: 'domcontentloaded' });
  await slow.waitForTimeout(500);
  const shot = (await slow.screenshot()).toString('base64');
  const [sign, page] = await slow.evaluate(async (data) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), g = new OffscreenCanvas(i.width, i.height).getContext('2d'); g.drawImage(i, 0, 0);
    const at = (x, y) => g.getImageData(x, y, 1, 1).data.slice(0, 3).reduce((a, b) => a + b), r = document.querySelector('.home-top .on-sign').getBoundingClientRect();
    return [at(r.left + r.width * .05, r.top + r.height / 2), at(8, 200)];
  }, shot);
  assert.ok(sign < page / 2, `the name stands on a dark sign, not on the bare page (${sign}, ${page})`);
});
await step('without 3D graphics the still picture does the same job', async () => {
  const flat = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await flat.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t.startsWith('webgl') ? null : f.call(this, t, ...a); }; });
  await flat.goto(url);
  await flat.waitForSelector('.home-top .shop.plain.open');
  await flat.waitForTimeout(1500);
  await flat.click('.home-top .enter');
  await flat.click('.home-top .next');
  await flat.waitForTimeout(1500);
  assert.ok(await flat.$eval('.home-top .flat', (f) => f.getBoundingClientRect().width / f.offsetWidth) > 2, 'it comes closer');
  const [pin, stage] = await flat.evaluate(() => ['.home-top .pin.now', '.home-top .stage'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  assert.ok(Math.hypot(pin[0] - stage[0], pin[1] - stage[1]) < 60, 'and the pin is in the middle');
});
await step('with less motion asked for, nothing moves and everything shows', async () => {
  const calm = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await calm.addInitScript('globalThis.drawAnyway = true');
  await calm.goto(url);
  await calm.waitForSelector('.home-top .shop.real.open', { timeout: 20000 });
  await calm.waitForTimeout(300);
  assert.equal(await calm.evaluate(() => document.getAnimations().length), 0);
  const at = () => calm.$eval('.home-top .pin', (p) => p.style.transform), first = await at();
  assert.match(first, /scale\(1\)/);
  await calm.waitForTimeout(600);
  assert.equal(await at(), first);
});
await browser.close();
console.log(`${done} passed, ${problems.length} failed`);
process.exit(problems.length ? 1 : 0);
