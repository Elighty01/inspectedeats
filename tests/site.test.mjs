// Builds a small site from made-up restaurants and checks what comes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildModel } from '../bot/model.mjs';
import { updateWeekly } from '../bot/weekly.mjs';
import { build } from '../site/build.mjs';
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

/** Every link on every page must lead somewhere. */
export function brokenLinks(out, base) {
  const bad = new Set();
  const known = new Map();
  const there = (p) => {
    if (!known.has(p)) known.set(p, fs.existsSync(path.join(out, p)) && (fs.statSync(path.join(out, p)).isFile() || fs.existsSync(path.join(out, p, 'index.html'))));
    return known.get(p);
  };
  for (const f of every(out).filter((x) => x.endsWith('.html'))) {
    const html = fs.readFileSync(f, 'utf8');
    for (const [, u] of html.matchAll(/(?:href|src|action)="([^"]*)"/g)) {
      if (/^(https?:|mailto:|tel:|#|data:)/.test(u)) continue;
      const p = u.replace(/&amp;/g, '&').replace(/[?#].*$/, '');
      if (!p.startsWith(base) || !there(decodeURIComponent(p.slice(base.length)))) bad.add(`${path.relative(out, f)} -> ${u}`);
    }
  }
  return [...bad];
}

test('a full site is built, and every link works', () => {
  const s = make('https://me.github.io/site/');
  assert.deepEqual(brokenLinks(s.out, '/site/'), []);
  for (const p of ['index.html', '404.html', 'closures/index.html', 'closures/bronx/index.html', 'pests/mice/index.html', 'mismatched-grades/index.html', 'zip/11211/index.html', 'chain/dunkin/index.html', 'violations/index.html', 'weekly/index.html', 'feeds/closures.xml', 'sitemap.xml', 'data/closures-90-days.csv', 'search/index.json', 'geo/index.json', '.nojekyll']) assert.ok(s.has(p), p);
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
  assert.deepEqual(brokenLinks(real.out, '/'), []);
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
  assert.deepEqual(brokenLinks(on.out, '/'), []);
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
});

test('restaurants without a ready-made page can still be opened', () => {
  const s = make('https://inspectedeats.com/', {}, 20);
  assert.equal(s.info.ready, 20);
  const p = s.model.places.find((x) => !x.page);
  const rec = JSON.parse(s.read(`data/r/${p.id % 500}.json`))[p.id];
  assert.equal(rec.n, p.name);
  assert.equal(rec.pg, undefined);
  assert.deepEqual(brokenLinks(s.out, '/'), []);
});

test('sitemaps list only pages worth finding', () => {
  const s = make('https://inspectedeats.com/');
  const urls = [...s.read('sitemap-pages.xml').matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
  assert.ok(urls.includes('https://inspectedeats.com/'));
  for (const no of ['search/', 'watchlist/', 'r/', '404.html']) assert.ok(!urls.includes(`https://inspectedeats.com/${no}`), no);
});
