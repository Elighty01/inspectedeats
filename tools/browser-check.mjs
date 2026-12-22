// Clicks through a built site in a real browser, on a phone and on a desktop.
//   node tests/serve.mjs dist 8080 / &  then  node tools/browser-check.mjs http://localhost:8080/
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require('playwright');

const url = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const problems = [];
let done = 0;
async function step(name, job) {
  try { await job(); done++; console.log(`ok   ${name}`); } catch (e) { problems.push(name); console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 4).join('\n     ')}`); }
}

for (const [device, opts] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['phone', { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ ...opts, geolocation: { latitude: 40.7359, longitude: -73.9911 }, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(url) && !r.url().includes('/r/nothing-here')) errors.push(`${r.status()} ${r.url()}`); });
  const go = (p) => page.goto(url + p, { waitUntil: 'networkidle' });
  const fits = async (p) => { const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 0, `${p} is ${o}px too wide`); };

  await go('');
  const first = await page.$eval('.rows .who a', (a) => ({ href: a.href, name: a.textContent }));

  await step(`${device}: suggestions appear while typing, and Enter opens one`, async () => {
    await page.fill('.find input', first.name.slice(0, 5));
    await page.waitForSelector('.find .sug:not([hidden]) li');
    assert.ok((await page.$$('.find .sug li')).length >= 2);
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
    await fits('record');
  });
  await step(`${device}: unknown records and pages explain themselves`, async () => {
    await go('r/?id=12345678');
    await page.waitForFunction(() => /No record for this restaurant/.test(document.body.textContent));
    await go('r/nothing-here/');
    assert.match(await page.textContent('h1'), /isn’t here/);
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
  assert.ok(await plain.$('.pair') && await plain.$('.vio, .visits'));
});
await browser.close();
console.log(`${done} passed, ${problems.length} failed`);
process.exit(problems.length ? 1 : 0);
