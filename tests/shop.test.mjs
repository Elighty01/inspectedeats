import test from 'node:test';
import assert from 'node:assert/strict';
import { verdict, fieldOf, placeView, placeMeta } from '../site/shared/place.mjs';
import { storefront, stairs, stairAt, lot } from '../site/shared/shop.mjs';

const today = '2026-12-23';
/** A record as the pages get it: the card in the window, then the latest full inspection. */
const rec = (w, k, more = {}) => ({ i: 1, n: 'Test Kitchen', b: 0, a: '1 Main Street', z: '10001', w, k, h: k ? [[k[0], k[1], k[2], '-', more.act || 'V', more.codes || []]] : [], ...more });

test('the one-line summary says what the city’s record says, and no more', () => {
  const cases = [
    [rec(['X', '2026-11-09', null], ['2026-11-09', 'CI', 39, 2]), 'Ordered closed on November 9, 2026.', 'rose'],
    [rec(['A', '2026-03-26', 9], ['2026-10-19', 'CI', 39, 2], { gp: 1 }), 'The card says A. The latest inspection was in the C range.', 'coral'],
    [rec(['A', '2021-03-26', 9], ['2022-07-19', 'CI', 39, 2], { gp: 1 }), 'The last inspection on record is from July 2022.', 'stone'],
    [rec(['A', '2026-05-21', 9], ['2026-05-21', 'CI', 9, 0]), 'The card says A, and the latest inspection agrees.', 'mint'],
    [rec(['A', '2026-05-21', 0], ['2026-05-21', 'CI', 0, 0]), 'A perfect latest inspection: 0 points.', 'mint'],
    [rec(['B', '2026-09-28', 40], ['2026-09-28', 'CR', 40, 2]), 'The card says B. The latest inspection gave 40 points.', 'coral'],
    [rec(['P', '2026-12-15', 20], ['2026-12-15', 'CR', 20, 1]), 'Grade pending, after 20 points at the latest inspection.', 'amber'],
    [rec(['P', '2026-12-11', null], ['2026-12-08', 'CI', 45, 2], { x: ['2026-12-08', '2026-12-11'] }), 'Open again after a closure, with the grade pending.', 'coral'],
    [rec(['N', null, null], ['2026-12-16', 'CI', 20, 1]), 'No grade yet. The latest inspection gave 20 points.', 'amber'],
    [rec(['N', null, null], null), 'No full inspection yet.', 'stone'],
  ];
  for (const [p, line, field] of cases) {
    assert.equal(verdict(p, today), line);
    assert.equal(fieldOf(p, today), field, line);
  }
});

test('points with nothing listed beside them are never called “no violations”', () => {
  const show = (p) => { const v = placeView(p, { base: '/', codes: {}, today, through: today, report: () => '' }); return `${v.hero}${v.main}${placeMeta(p, {}).desc}`; };
  const bare = show(rec(['A', '2026-05-21', 12], ['2026-05-21', 'CI', 12, 0]));
  assert.doesNotMatch(bare, /no violations/i);
  assert.match(bare, /gives the points, but not what they were for/);
  const clean = show(rec(['A', '2026-05-21', 0], ['2026-05-21', 'CI', 0, 0]));
  assert.match(clean, /No violations found/);
  assert.match(clean, /No violations were recorded/);
});

test('a long name is set smaller, breaks after a slash, and stays safe', () => {
  const h1 = (n) => placeView({ ...rec(['N', null, null], null), n }, { base: '/', codes: {}, today, through: today, report: () => '' }).hero.match(/<h1[^>]*>.*?<\/h1>/)[0];
  assert.equal(h1('Joe & Co'), '<h1>Joe &amp; Co</h1>');
  assert.equal(h1('Pour Authority/Little Flower/Orpheus Apollo'), '<h1 class="long">Pour Authority/<wbr>Little Flower/<wbr>Orpheus Apollo</h1>');
  assert.match(h1(`${'Eats '.repeat(15)}<b>`), /^<h1 class="longest">.*&lt;b&gt;<\/h1>$/);
});

test('the pictures show the right letter, points and step, and stay hidden from screen readers', () => {
  const shop = (g, points, r) => storefront({ sign: 'EL <b>TORO</b>', g, points, r, items: ['Mice', 'Rats & roaches'], more: 2 });
  assert.match(shop('A', 41, 'C'), /^<div class="shop g-A" aria-hidden="true"/);
  assert.match(shop('A', 41, 'C'), /<span class="letter A">A<\/span>[^]*<b>41<\/b> points[^]*C range[^]*<li>Rats &amp; roaches<\/li><li class="more">and 2 more/);
  assert.match(shop('A', 1, 'A'), /<b>1<\/b> point</);
  assert.match(shop('X', 60, 'C'), /<span class="letter words">Closed<\/span>/);
  assert.match(shop('N', null, ''), /No full inspection on record yet/);
  assert.doesNotMatch(shop('A', 41, 'C'), /<b>TORO/);
  assert.doesNotMatch(lot('<img src=x>', true), /<img/);
  assert.match(lot('Shut', true), /down[^]*Closed/);
  assert.doesNotMatch(lot('Open', false), /Closed/);

  for (const [score, step] of [[0, 'A'], [13, 'A'], [14, 'B'], [27, 'B'], [28, 'C'], [150, 'C']]) assert.match(stairs(score), new RegExp(`class="stairs on-${step}"[^]*aria-label="${score} points on the city’s scale`));
  // The flag has to stand on the step it belongs to: A ends at 14 of 60, B at 28 of 60.
  assert.ok(stairAt(13) < (14 / 60) * 100 && stairAt(14) >= 23.3 && stairAt(27) < (28 / 60) * 100 && stairAt(28) >= 46.6);
  assert.equal(stairAt(400), 100);
});
