import test from 'node:test';
import assert from 'node:assert/strict';
import { verdict, glance, fieldOf, placeView, placeMeta } from '../site/shared/place.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { storefront, stairs, stairAt, lot, signLines } from '../site/shared/shop.mjs';
import { SPOTS, REST, INSIDE, PLAY, SHAPE, spotOf, project, eyeOf, spread, hidden } from '../site/shared/spots.mjs';
import { stillCss } from '../site/still.mjs';
import { scene, MATERIALS } from '../site/client/model.js';
import { PLACES, SIZE, LIGHT } from '../site/client/places.js';
import { describe } from '../bot/violations.mjs';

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
  assert.match(clean, /No violations were recorded/);
  assert.match(clean, /The kitchen in the picture is a drawing, the same for every restaurant/);
  assert.match(bare, /data-none="The city’s record lists no details"/);
  assert.doesNotMatch(clean, /data-none/);
});

test('a long name is set smaller, breaks after a slash, and stays safe', () => {
  const h1 = (n) => placeView({ ...rec(['N', null, null], null), n }, { base: '/', codes: {}, today, through: today, report: () => '' }).hero.match(/<h1[^>]*>.*?<\/h1>/)[0];
  assert.equal(h1('Joe & Co'), '<h1>Joe &amp; Co</h1>');
  assert.equal(h1('Pour Authority/Little Flower/Orpheus Apollo'), '<h1 class="long">Pour Authority/<wbr>Little Flower/<wbr>Orpheus Apollo</h1>');
  assert.match(h1(`${'Eats '.repeat(15)}<b>`), /^<h1 class="longest">.*&lt;b&gt;<\/h1>$/);
});

test('the words under the shop fit the restaurant it is showing', () => {
  const words = (g, s, day = '2026-10-19') => glance([50000001, 'EL TORO', 'el-toro', '1 MAIN ST', '10001', 0, g, s, day, 1]).replace(/<\/?b>/g, '');
  assert.equal(words('A', 9), '9 points at its latest inspection, on Oct 19, 2026. That is in the A range, and the card says A.');
  assert.equal(words('A', 39), '39 points at its latest inspection, on Oct 19, 2026. That is in the C range, but the card says A.');
  assert.equal(words('B', 1), '1 point at its latest inspection, on Oct 19, 2026. That is in the A range, but the card says B.');
  assert.equal(words('P', 52), '52 points at its latest inspection, on Oct 19, 2026. That is in the C range, and the grade is pending.');
  assert.equal(words('N', 20), '20 points at its latest inspection, on Oct 19, 2026. That is in the B range, and there is no grade yet.');
  assert.equal(words('X', 72), '72 points at its latest inspection, on Oct 19, 2026. That is in the C range, and the city has ordered it closed.');
  // Without a full inspection there are no points to speak of
  assert.equal(words('N', null), 'It has not had a full inspection yet, so there is no grade.');
  assert.equal(words('P', null), 'The grade is pending.');
  assert.equal(words('X', null), 'The city has ordered it closed.');
  assert.equal(words('B', null), 'The card says B.');
});

test('the shop shows the right name, letter, points and pins', () => {
  const pins = [{ spot: 'hole', t: 'Evidence of <mice>', k: 'pest', crit: true, href: '#f1' }, { spot: 'fridge', t: 'Cold food', k: 'temp', href: '#f2' }];
  const shop = (g, points, r, more) => storefront({ base: '/', sign: 'EL <b>TORO</b>', g, points, r, pins, ...more });
  assert.match(shop('A', 41, 'C'), /^<div class="shop g-A" data-shop data-sign="EL &lt;b&gt;TORO&lt;\/b&gt;" data-g="A" data-points="41" data-r="C">/);
  assert.match(shop('A', 41, 'C'), /<span class="letter A">A<\/span>[^]*<p class="points r-C"><b>41<\/b> points<\/p>/);
  assert.match(shop('A', 41, 'C'), /<a class="pin crit" data-spot="hole" aria-label="Evidence of &lt;mice&gt;"[^>]* href="#f1">[^]*<a class="pin" data-spot="fridge" aria-label="Cold food"/);
  assert.match(shop('A', 1, 'A'), /<b>1<\/b> point</);
  assert.match(shop('X', 60, 'C'), /<span class="letter words">Closed<\/span>/);
  assert.match(shop('N', null, ''), /<div class="shop g-N" data-shop data-sign="[^"]*" data-g="N">[^]*No full inspection yet/);
  assert.match(shop('A', 5, 'A', { play: true, pins: [{ spot: 'sink', t: 'x', k: 'temp', p: 2 }] }), /<button type="button" class="pin" data-spot="sink"[^>]* data-p="2" aria-pressed="false">/);
  assert.doesNotMatch(shop('A', 41, 'C'), /<b>TORO/);
  assert.doesNotMatch(lot('<img src=x>', true), /<img src=x/);
  assert.match(lot('Shut', true), /down[^]*Shut/);
  assert.match(lot('Open', false), /up[^]*Open/);

  for (const [score, step] of [[0, 'A'], [13, 'A'], [14, 'B'], [27, 'B'], [28, 'C'], [150, 'C']]) assert.match(stairs(score), new RegExp(`class="stairs on-${step}"[^]*aria-label="${score} points on the city’s scale`));
  // The flag has to stand on the step it belongs to: A ends at 14 of 60, B at 28 of 60.
  assert.ok(stairAt(13) < (14 / 60) * 100 && stairAt(14) >= 23.3 && stairAt(27) < (28 / 60) * 100 && stairAt(28) >= 46.6);
  assert.equal(stairAt(400), 100);
});

test('every kind of violation has a place in the kitchen, and every place can be seen', () => {
  const codes = [...fs.readFileSync(path.join(import.meta.dirname, '../bot/violations.mjs'), 'utf8').matchAll(/^  V\('([^']+)'/gm)].map((m) => m[1]);
  assert.ok(codes.length > 90);
  for (const c of codes) assert.ok(SPOTS[spotOf(describe(c))], c);
  assert.equal(spotOf(describe('04L')), 'hole');
  assert.equal(spotOf(describe('02G')), 'fridge');
  assert.equal(spotOf(describe('05H', 'No approved written standard operating procedure for refillable containers')), 'papers', 'the same code with another meaning');
  assert.equal(spotOf(describe('99Z', 'Something new the city made up.')), 'papers');
  for (const [name, { at, view }] of Object.entries(SPOTS)) {
    assert.equal(hidden(eyeOf(REST), at, false), false, `${name} is hidden from across the street`);
    assert.equal(hidden(eyeOf(view), at, false), false, `${name} is hidden from its own view`);
    for (const v of [REST, view]) { const [x, y] = project(v, at); assert.ok(x > .06 && x < .94 && y > .06 && y < .94, `${name} is outside the picture`); }
  }
  assert.equal(hidden(eyeOf(REST), SPOTS.fridge.at, true), true, 'the front hides the kitchen while it is down');
  assert.equal(hidden(eyeOf({ ...REST, turn: 170 }), SPOTS.fridge.at, false), true, 'and so does the back wall');
  for (const p of ['card', 'hole', 'fridge', 'floor']) { const [x, y] = project(PLAY, SPOTS[p].at); assert.ok(x > .06 && x < .94 && y > .06 && y < .94, p); }
  assert.ok(INSIDE.far < REST.far);
});

test('pins never cover each other, however many there are', () => {
  const names = Object.keys(SPOTS), all = [...names, 'hole', 'hole', 'papers', 'papers', 'papers'].map((n) => { const [x, y] = project(REST, SPOTS[n].at); return [x * 100, (y * 100) / SHAPE]; });
  const gaps = (l) => { let least = Infinity; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) least = Math.min(least, Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1])); return least; };
  assert.ok(gaps(spread(all.slice(0, 9), 6)) > 5.4);
  assert.ok(gaps(spread([[50, 50], [50, 50], [50, 50], [50, 50]], 6)) > 5.4);
  assert.deepEqual(spread([[10, 10], [40, 40]], 6), [[10, 10], [40, 40]], 'pins with room stay where they are');
});

test('the name fits on the sign', () => {
  for (const name of ['A', 'Lucky Star', 'Little Fern Trattoria', 'Three Brothers Pizzeria & Restaurant', 'WWWWWWWWWWWWWWWWWWWWWWWW', 'POUR AUTHORITY/LITTLE FLOWER/ORPHEUS APOLLO', 'The Very Long Name Of A Place That Goes On And On With Catering And Events By The River At Pier 17']) {
    const { size, lines } = signLines(name);
    assert.ok(size > .05 && size * lines.length * 1.04 <= .56, `${name}: ${size} x ${lines.length}`);
    assert.equal(lines.join(' ').replace(/\/ /g, '/'), name);
  }
});

test('the light map belongs to the model, and the still pictures are there', () => {
  const { patches } = scene(), folder = path.join(import.meta.dirname, '../site/static');
  assert.equal(PLACES.length, patches.length * 4, 'the model has changed: run tools/shop3d.mjs');
  assert.ok(patches.reduce((n, p) => n + p.nu * p.nv, 0) < 65536, 'more points than the graphics card can count to');
  patches.forEach((p, i) => { const [x, y, w, h] = PLACES.slice(i * 4, i * 4 + 4); assert.ok(x >= 0 && y >= 0 && x + w <= SIZE && y + h <= SIZE); assert.ok(p.pos.every(Number.isFinite) && p.nrm.every(Number.isFinite) && MATERIALS[p.mat], p.group); });
  for (const f of [LIGHT, ...[...fs.readFileSync(path.join(import.meta.dirname, '../site/styles/2-shop.css'), 'utf8').matchAll(/url\((3d\/[^)]+)\)/g)].map((m) => m[1])]) assert.ok(fs.statSync(path.join(folder, f)).size > 5000, f);
});

test('the words on the still picture stand where the camera saw the sign', () => {
  // The styles turn an element around its middle and move it. The middle has to land where the camera sees it.
  const css = stillCss(), metre = Number(/^\.flat\{font-size:([\d.]+)cqw/.exec(css)[1]), far = Number(/perspective:([\d.]+)em/.exec(css)[1]);
  for (const [name, at] of [['sign', [0, 3.88, .129]], ['card', [-.89, 1.54, -.01]], ['board', [2.993, .575, 1.007]]]) {
    const [, x, y, z] = new RegExp(`\\.on-${name}\\{[^}]*translate3d\\(([-\\d.]+)em,([-\\d.]+)em,([-\\d.]+)em\\)`).exec(css).map(Number), near = far / (far - z), seen = project(REST, at);
    assert.ok(Math.abs(50 + x * near * metre - seen[0] * 100) < .1, name);
    assert.ok(Math.abs(50 / SHAPE + y * near * metre - (seen[1] * 100) / SHAPE) < .1, name);
  }
});
