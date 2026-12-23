// Builds a small site from made-up restaurants and checks what comes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildModel } from '../bot/model.mjs';
import { updateWeekly } from '../bot/weekly.mjs';
import { weekly } from '../site/pages/weekly.mjs';
import { build } from '../site/build.mjs';
import { audit, readSite, fromCity, fromPage, sample } from '../bot/audit.mjs';
import settings from '../settings.mjs';
import { fixture, TODAY } from './fixture.mjs';

const quiet = () => {};
function make(siteUrl, change = {}, pages = 90) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  const f = fixture();
  const model = buildModel({ ...f, today: TODAY, readyMadePages: pages });
  const weeks = updateWeekly(model, path.join(dir, 'weekly'), { log: quiet });
  // Weeks with few visits are skipped, so write one by hand to test the report page.
  if (!weeks.length) weeks.push({ from: '2026-12-07', to: '2026-12-13', visits: 60, first: 40, firstA: 20, pests: { rats: 0, mice: 2, roaches: 0, flies: 1 }, closures: [], top: [] });
  const out = path.join(dir, 'dist');
  const info = build({ model, weeks, settings: { ...structuredClone(settings), ...change }, siteUrl, outDir: out, zipNames: f.zipNames, repo: 'me/site', log: quiet });
  return { out, model, info, read: (p) => fs.readFileSync(path.join(out, p), 'utf8'), has: (p) => fs.existsSync(path.join(out, p)) };
}
const every = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? every(path.join(dir, e.name)) : [path.join(dir, e.name)]));

test('a full site is built, and every link works', () => {
  const s = make('https://me.github.io/site/');
  const seen = readSite(s.out, '/site/');
  assert.ok(seen.pages > 60 && seen.links > 1000);
  assert.deepEqual(seen.broken, []);
  assert.deepEqual(seen.slips, []);
  for (const p of ['index.html', '404.html', 'closures/index.html', 'closures/bronx/index.html', 'pests/mice/index.html', 'mismatched-grades/index.html', 'zip/11211/index.html', 'chain/dunkin/index.html', 'violations/index.html', 'weekly/index.html', 'feeds/closures.xml', 'sitemap.xml', 'data/closures-90-days.csv', 'search/index.json', 'geo/index.json', '.nojekyll']) assert.ok(s.has(p), p);
});

test('a weekly report says when numbers are still coming in, and compares complete weeks only', () => {
  const report = (from, to, n, more) => ({
    from, to, visits: 400, first: 200, firstA: 100, pests: { rats: 1, mice: 2, roaches: 0, flies: 3 }, top: [], ...more,
    closures: Array.from({ length: n }, (_, i) => ({ id: i, name: `Spot ${i}`, addr: '1 Main Street', boro: i % 2, zip: '10001', d: to, s: 50, found: ['Mice'], re: i < 2 ? to : '' })),
  });
  const show = (...weeks) => weekly({ weeks, model: { places: [] }, base: '/', crumbs: () => '', bars: () => '', said: (x) => x.join(', '), ad: () => '', href: () => '#', url: (u) => u, settings: { name: 'Site' } });
  const [index, newest, older] = show(report('2026-12-14', '2026-12-20', 4, { soFar: true }), report('2026-12-07', '2026-12-13', 7), report('2026-11-30', '2026-12-06', 9));
  assert.match(newest.hero, /<h1>4 restaurants ordered closed so far <span class="dates">Dec 14 to 20, 2026<\/span><\/h1>.*can still go up\./s);
  assert.doesNotMatch(newest.hero + newest.body, /than the week before|the most closures/, 'no claims from half a week, and none from a tie');
  assert.match(older.hero, /<h1>7 restaurants ordered closed <span class="dates">Dec 7 to 13, 2026<\/span><\/h1>.*shut 7 restaurants, 2 fewer than the week before\./s);
  assert.match(older.body, /Manhattan had the most closures, with 4\. 2 of the closed restaurants have reopened since\./);
  assert.equal(index.body.match(/so far/g).length, 1);
  assert.match(show(report('2026-12-07', '2026-12-13', 1))[1].body, /The restaurant is in Manhattan and has reopened since\./);
});

test('names from the city cannot run code on the page', () => {
  const s = make('https://me.github.io/site/');
  for (const f of every(s.out).filter((x) => x.endsWith('.html') || x.endsWith('.xml'))) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /<script>alert/i, f);
});

test('the starter address is hidden from Google, a real domain is not', () => {
  const starter = make('https://me.github.io/site/');
  assert.match(starter.read('index.html'), /noindex/);
  const real = make('https://inspectedeats.com/');
  assert.doesNotMatch(real.read('index.html'), /noindex/);
  assert.match(real.read('index.html'), /<link rel="canonical" href="https:\/\/inspectedeats\.com\/">/);
  assert.match(real.read('search/index.html'), /noindex/, 'the search tool page stays out of Google');
  assert.deepEqual(readSite(real.out, '/').broken, []);
});

test('ads, sponsors and business pages appear only when switched on', () => {
  const off = make('https://inspectedeats.com/');
  assert.ok(!off.has('ads.txt') && !off.has('for-business/index.html') && !off.has('advertise/index.html'));
  assert.doesNotMatch(off.read('index.html'), /adsbygoogle|googlesyndication/);
  const on = make('https://inspectedeats.com/', {
    contactEmail: 'hello@example.com',
    ads: { adsenseClient: 'ca-pub-1234567890123456', adsenseSlot: '99', headHtml: '', adsTxt: 'other.com, 1, DIRECT' },
    sponsors: [{ where: 'closures', name: 'Acme', text: 'Hi', url: 'https://acme.test' }, { where: 'home', name: 'Bad', text: '', url: 'javascript:alert(1)' }],
  });
  assert.equal(on.read('ads.txt'), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\nother.com, 1, DIRECT\n');
  assert.match(on.read('index.html'), /client=ca-pub-1234567890123456/);
  assert.match(on.read('closures/index.html'), /Paid sponsor[^]*rel="sponsored noopener"/);
  assert.doesNotMatch(on.read('index.html'), /javascript:/);
  assert.ok(on.has('for-business/index.html'));
  assert.match(on.read('privacy/index.html'), /Google/);
  assert.deepEqual(readSite(on.out, '/').broken, []);
});

test('each restaurant page tells the right story', () => {
  const s = make('https://inspectedeats.com/', {}, 200);
  const page = (n) => { const p = s.model.places.find((x) => x.name.startsWith(n)); return s.read(`r/${p.slug}-${p.id}/index.html`); };
  assert.match(page("Gap's"), /The card still says A because the latest visit was a first visit/);
  assert.match(page("Gap's"), /<b>41<\/b> points/);
  assert.match(page('Shut'), /ordered this restaurant closed on December 17, 2026\. City records don’t show a reopening yet/);
  assert.match(page('Back'), /let it reopen on December 11, 2026/);
  assert.match(page('Clean Plate'), /No violations were recorded/);
  assert.match(page('No Contract'), /has no letter grade yet/);
  assert.match(page('No Contract'), /A brand new rule nobody has explained yet/);
  assert.match(page('Odd Grade'), /give this restaurant a B for its latest visit, though 40 points is in the C range/);
  assert.match(page('Low But'), /Its latest visit scored 4 points, which is in the A range, but the city’s records don’t show a grade for it/);
  assert.match(page('Open Again'), /The city let this restaurant reopen on December 9, 2026/);
});

test('group pages say what they compare', () => {
  const s = make('https://inspectedeats.com/');
  assert.match(s.read('chain/index.html'), /Share of locations in the A range/);
  assert.match(s.read('cuisine/index.html'), /Share of restaurants in the A range/);
});

test('finished pages are compared with the city record, and big differences stop the update', async () => {
  const { rows } = fixture();
  const s = make('https://inspectedeats.com/', {}, 200);
  const get = async (url) => { const ids = [...decodeURIComponent(url).matchAll(/'(\d+)'/g)].map((m) => m[1]); return rows.filter((r) => ids.includes(r.camis)); };
  const run = (opts) => { const said = [], warned = []; return audit({ out: s.out, base: '/', model: s.model, get, size: 200, log: (x) => said.push(x), warn: (x) => warned.push(x), ...opts }).then(() => ({ said, warned })); };

  const fine = await run();
  assert.deepEqual(fine.warned, []);
  assert.match(fine.said.join('\n'), /Read [\d,]+ pages and checked [\d,]+ links: no faults/);
  assert.match(fine.said.join('\n'), /Compared 1\d\d restaurant pages with the city's record: all match/);

  // The service being down is not a reason to hold back good pages.
  const down = await run({ get: async () => { throw new Error('503'); } });
  assert.match(down.warned.join(), /could not be compared/);

  // One page with the wrong points is reported. A site full of them is not published.
  const spoil = (p) => { const f = path.join(s.out, `r/${p.slug}-${p.id}/index.html`); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/(<p class="points [^"]*"><b>)\d+/, '$1' + 99)); };
  const [first, ...rest] = s.model.places.filter((p) => p.k);
  spoil(first);
  const one = await run();
  assert.equal(one.warned.length, 1);
  assert.match(one.warned[0], /points is 99 on the page/);
  rest.slice(0, 30).forEach(spoil);
  await assert.rejects(run(), /pages differ from the city's record/);

  fs.writeFileSync(path.join(s.out, 'about/index.html'), '<p>Share of undefined</p>' + '<a href="/nope/">x</a><a href="/also-nope/">x</a>');
  const slip = readSite(s.out, '/');
  assert.equal(slip.slips.length, 1);
  assert.match(slip.slips[0], /^about\/index\.html: Share of undefined/);
  assert.equal(slip.broken.length, 2);
});

test('the check picks every kind of card', () => {
  const { model } = make('https://inspectedeats.com/', {}, 200);
  const kinds = new Set(sample(model.places, 30).map((p) => p.win.g));
  for (const g of ['A', 'B', 'P', 'N', 'X']) assert.ok(kinds.has(g), g);
});

test('restaurants without a ready-made page can still be opened', () => {
  const s = make('https://inspectedeats.com/', {}, 20);
  assert.equal(s.info.ready, 20);
  const p = s.model.places.find((x) => !x.page);
  const rec = JSON.parse(s.read(`data/r/${p.id % 500}.json`))[p.id];
  assert.equal(rec.n, p.name);
  assert.equal(rec.pg, undefined);
  assert.deepEqual(readSite(s.out, '/').broken, []);
});

test('sitemaps list only pages worth finding', () => {
  const s = make('https://inspectedeats.com/');
  const urls = [...s.read('sitemap-pages.xml').matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
  assert.ok(urls.includes('https://inspectedeats.com/'));
  for (const no of ['search/', 'watchlist/', 'r/', '404.html']) assert.ok(!urls.includes(`https://inspectedeats.com/${no}`), no);
});
