import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { titleCase, street, address, slugify, repair } from '../bot/names.mjs';
import { typeCode, actionCode, isoDate, windowState, buildModel, returnWait } from '../bot/model.mjs';
import { describe } from '../bot/violations.mjs';
import { chainOf } from '../bot/chains.mjs';
import { check, contradictions, BadData } from '../bot/checks.mjs';
import { csv } from '../bot/csv.mjs';
import { sundayOnOrBefore, snapshot, updateWeekly } from '../bot/weekly.mjs';
import { leadRows, leadsCsv, onRecord } from '../bot/leads.mjs';
import { closureMessages, after } from '../bot/after.mjs';
import { untold } from '../bot/sent.mjs';
import { fetchAll, getJson } from '../bot/fetch.mjs';
import { fmtDate, fmtSpan, range, searchWords, list, roughly, addDays } from '../site/shared/format.mjs';
import { explain } from '../site/shared/place.mjs';
import { fixture, place, FIRST, AGAIN, REOPEN, SHUT, OPEN, TODAY } from './fixture.mjs';

const visit = (d, t, s, g = '', a = 'V', v = []) => ({ d, t, s, g, a, v });

test('names are written the way people write them', () => {
  const cases = {
    "JOE'S PIZZA": "Joe's Pizza", "MCDONALD'S": "McDonald's", "P.J. CLARKE'S": "P.J. Clarke's", "O'NEILL'S": "O'Neill's",
    "L'ARTUSI": "L'Artusi", 'BBQ CHICKEN': 'BBQ Chicken', 'HK KITCHEN': 'HK Kitchen', 'THE HALAL GUYS': 'The Halal Guys',
    'CAFE DE LA PAIX': 'Cafe de la Paix', 'TASTE OF TACO/YUMMY CHINA': 'Taste of Taco/Yummy China', 'IHOP': 'IHOP',
    'DUNKIN&#39; &amp; CO': "Dunkin' & Co", '16 HANDLES': '16 Handles', "D'S  PIZZA": "D's Pizza", 'CAFÉ MOGADOR': 'Café Mogador',
    'BAR 7TH': 'Bar 7th', 'ST. MARKS': 'St. Marks',
    'GREAT N.Y. NOODLETOWN': 'Great N.Y. Noodletown', 'UNITED MINERS S.C. RUDAR': 'United Miners S.C. Rudar', 'J.J. BROWN & CO.': 'J.J. Brown & Co.',
    'TAQUERIA BY EL PRIETO NYC': 'Taqueria by El Prieto NYC', 'DELI EL CHAPINCITO': 'Deli El Chapincito', 'PANADERIA LA ESTRELLA': 'Panaderia La Estrella',
    'RINCON DE LA ABUELA': 'Rincon de la Abuela', 'POLLOS A LA BRASA MARIO': 'Pollos a la Brasa Mario', 'TROPICAL TASTE BAKERY AND RESTAURANT': 'Tropical Taste Bakery and Restaurant',
    'FAY DA BAKERY': 'Fay Da Bakery', 'KOFOO / THE SPOT CAFE': 'Kofoo / The Spot Cafe', 'JOE & THE JUICE': 'Joe & the Juice', 'COME ON IN': 'Come on In',
    'ROLL-N-ROASTER': 'Roll-n-Roaster',
  };
  for (const [from, to] of Object.entries(cases)) assert.equal(titleCase(from), to);
  assert.equal(repair('CafÃ©'), 'Café');
  assert.equal(repair('Café'), 'Café');
});

test('addresses are tidy', () => {
  assert.equal(street('WEST   79 STREET'), 'West 79th Street');
  assert.equal(street('8 AVENUE'), '8th Avenue');
  assert.equal(street('AVENUE U'), 'Avenue U');
  assert.equal(street('EAST  111 STREET'), 'East 111th Street');
  assert.equal(street('AVENUE OF THE AMERICAS'), 'Avenue of the Americas');
  assert.equal(address('104-40', 'QUEENS BOULEVARD'), '104-40 Queens Boulevard');
  assert.equal(address('0', 'BROADWAY'), 'Broadway');
  assert.equal(slugify("Joe's Pizza & Café"), 'joes-pizza-and-cafe');
  assert.equal(slugify('老北京'), 'restaurant');
});

test('city wording is read correctly', () => {
  assert.equal(typeCode('Cycle Inspection / Initial Inspection'), 'CI');
  assert.equal(typeCode('Pre-permit (Operational) / Re-inspection'), 'PR');
  assert.equal(typeCode('Something New / Other'), '??');
  assert.equal(actionCode('Establishment Closed by DOHMH. Violations were cited...'), 'X');
  assert.equal(actionCode('Establishment re-closed by DOHMH.'), 'Y');
  assert.equal(actionCode('Establishment re-opened by DOHMH.'), 'O');
  assert.equal(isoDate('2026-12-02T00:00:00.000'), '2026-12-02');
  assert.equal(isoDate('12/02/2026'), '2026-12-02');
});

test('the window card follows the city rules', () => {
  // A first visit scoring 14 or more leaves the old card up.
  assert.equal(windowState([visit('2025-01-01', 'CI', 10, 'A'), visit('2026-01-01', 'CI', 40)]).win.g, 'A');
  // The return visit then sets the grade.
  assert.equal(windowState([visit('2025-01-01', 'CI', 10, 'A'), visit('2026-01-01', 'CI', 40), visit('2026-02-01', 'CR', 30, 'C')]).win.g, 'C');
  // Waiting for a hearing.
  assert.equal(windowState([visit('2026-01-01', 'CI', 20), visit('2026-02-01', 'CR', 20, 'Z')]).win.g, 'P');
  // Closed, no reopening on record. Paperwork checks don't count as reopening.
  const shut = windowState([visit('2025-01-01', 'CI', 10, 'A'), visit('2026-01-01', 'CI', 60, '', 'X'), visit('2026-01-05', 'AI', null, '', 'N')]);
  assert.equal(shut.win.g, 'X');
  assert.equal(shut.shut.re, '');
  // Closed twice, then reopened with no grade: the old A does not come back.
  const back = windowState([visit('2025-01-01', 'CI', 10, 'A'), visit('2026-01-01', 'CI', 60, '', 'X'), visit('2026-01-03', 'CO', 20, '', 'Y'), visit('2026-01-06', 'CO', 2, '', 'O')]);
  assert.deepEqual([back.win.g, back.shut.d, back.shut.re], ['P', '2026-01-01', '2026-01-06']);
  // Reopened after a closed return visit, graded C.
  assert.equal(windowState([visit('2026-01-01', 'CI', 30), visit('2026-02-01', 'CR', 50, '', 'X'), visit('2026-02-04', 'CO', 3, 'C', 'O')]).win.g, 'C');
  // "N" is not a grade.
  assert.equal(windowState([visit('2026-01-01', 'PI', 36, 'N')]).win.g, 'N');
});

test('score ranges match the city scale', () => {
  assert.deepEqual([0, 13, 14, 27, 28, 90, null].map(range), ['A', 'A', 'B', 'B', 'C', 'C', '']);
});

test('violations are explained, and never explained wrongly', () => {
  assert.equal(describe('04L', 'Evidence of mice or live mice in establishment.').s, 'Mice');
  // The same code with a new meaning falls back to the city's own words.
  const changed = describe('04L', 'Menu printed in the wrong color. Second sentence.');
  assert.equal(changed.t, 'Menu printed in the wrong color');
  assert.equal(changed.r, 80);
  // One code, two meanings over the years.
  assert.match(describe('05H', 'No facilities available to wash, rinse and sanitize utensils and/or equipment.').t, /sanitize/);
  assert.match(describe('05H', 'No approved written standard operating procedure for refillable, reusable containers.').t, /refillable/);
});

test('an old row filed under the wrong code is never called rats', () => {
  const m = buildModel({ ...fixture(), today: TODAY });
  const p = m.places.find((x) => x.name === 'No Rats Here');
  assert.equal(p.k.v[0], '04K~2');
  assert.match(m.codeInfo['04K~2'].t, /thermometer/);
  assert.equal(m.codeInfo['04K'].tag, 'rats');
  assert.ok(!m.pests.some((x) => x.p === p));
  assert.ok(!leadRows(m).some((x) => x.p === p));
  // And the other way round: mice filed under the roach code are still mice.
  assert.equal(describe('04M', "Evidence of mice or live mice present in facility's food areas.").tag, 'mice');
});

test('chains are recognised, look-alikes are not', () => {
  assert.equal(chainOf("DUNKIN' DONUTS / BASKIN ROBBINS"), 'Dunkin’');
  assert.equal(chainOf('SUBWAY 12345'), 'Subway');
  assert.equal(chainOf('SUBWAYS OF THE WORLD'), null);
  assert.equal(chainOf('DIG'), 'Dig');
  assert.equal(chainOf('DIGGERS BAR'), null);
});

test('the model finds gaps, closures, repeats and neighbours', () => {
  const f = fixture();
  const m = buildModel({ ...f, today: TODAY });
  const by = (n) => m.places.find((p) => p.name.startsWith(n));
  assert.equal(m.totals.waiting, 1);
  assert.equal(by("Gap's").gap, true);
  assert.equal(by("Gap's").win.g, 'A');
  assert.equal(by("Gap's").k.s, 41);
  assert.equal(by('Shut').win.g, 'X');
  assert.equal(by('Back').win.g, 'P');
  assert.equal(by('Back').addr, '12 West 79th Street');
  assert.deepEqual(by('El Toro').repeats[0], { c: '04L', n: 3, bits: '111' });
  assert.equal(by("Gap's").near[0].p.name, 'Clean Plate Bistro');
  assert.deepEqual(m.closures.map((c) => [c.p.name, c.d, c.re]), [['Shut & Co', '2026-12-17', ''], ['Back Again Café', '2026-12-08', '2026-12-11'], ['Two Forms Pizza', '2026-10-07', '2026-10-12']]);
  assert.ok(m.stillA.some((p) => p.name === "Gap's Grill"));
  assert.equal(m.through, '2026-12-17');
  assert.equal(m.zips.find((z) => z.zip === '11211').names.length, 1, 'Williamsburg appears once, not twice');
});

test('two reports of one closure are joined, and each pest is counted once per restaurant', () => {
  const m = buildModel({ ...fixture(), today: TODAY });
  const shut = m.closures.find((c) => c.p.name === 'Two Forms Pizza');
  assert.equal(m.closures.filter((c) => c.p.name === 'Two Forms Pizza').length, 1);
  assert.equal(shut.s, 50);
  assert.deepEqual([...shut.codes].sort(), ['02G', '04K', '99Z']);
  assert.equal(shut.re, '2026-10-12');
  const names = (k) => m.pestsBy[k].map((x) => x.p.name);
  assert.ok(names('rats').includes('Rats Then Mice') && names('mice').includes('Rats Then Mice'));
  for (const k of ['rats', 'mice', 'roaches', 'flies']) assert.equal(new Set(m.pestsBy[k].map((x) => x.p.id)).size, m.pestsBy[k].length);
});

test('bad data stops the update', () => {
  const row = { camis: '1', dba: 'X', inspection_date: '2026-12-01', inspection_type: 'x', score: '1', violation_code: '04L', violation_description: 'mice', latitude: '40' };
  const good = { rows: Array(200000).fill(row), meta: { expected: 200000 } };
  const model = { codeInfo: Array(80).fill({}), through: '2026-12-19', places: [], tools: {}, totals: { inspected: 27000, window: { A: 20000, B: 1700 } } };
  assert.deepEqual(check(good, model, { inspected: 26900, through: '2026-12-18' }, TODAY), []);
  assert.throws(() => check({ ...good, rows: [] }, model, null, TODAY), BadData);
  assert.throws(() => check({ ...good, meta: { expected: 300000 } }, model, null, TODAY), /incomplete/);
  assert.throws(() => check(good, { ...model, totals: { inspected: 20000, window: { A: 15000 } } }, { inspected: 27000 }, TODAY), /changed by/);
  assert.throws(() => check({ ...good, rows: Array(200000).fill({ ...row, score: undefined }) }, model, null, TODAY), /score/);
  assert.throws(() => check(good, model, { inspected: 26900, window: { A: 20100, B: 3000 } }, TODAY), /with a B went from 3,000 to 1,700/);
  assert.equal(check(good, { ...model, through: '2026-11-01' }, null, TODAY).length, 1, 'old data is a warning, not a stop');
});

test('a label the city has reworded stops the update', () => {
  const rows = Array.from({ length: 60 }, (_, i) => place(`PLACE ${i}`, i % 3
    ? [['2026-12-10', FIRST, 10, 'A', ['04L']]]
    : [['2026-12-07', FIRST, 50, '', ['04K', '02G'], SHUT], ['2026-12-10', REOPEN, 3, 'P', ['10F'], OPEN]])).flat();
  const found = (field, from, to) => {
    const changed = rows.map((r) => (r[field]?.includes(from) ? { ...r, [field]: r[field].replace(from, to) } : r));
    return contradictions(buildModel({ rows: changed, zipNames: {}, today: TODAY }));
  };
  assert.deepEqual(found('dba', 'nothing', ''), [], 'ordinary records raise no alarm');
  assert.match(found('action', 'Establishment Closed by DOHMH', 'Closed by the Health Department')[0], /20 of 20 restaurants that reopened have no closure on record/);
  assert.match(found('inspection_type', 'Cycle Inspection', 'Routine Inspection')[0], /Only 0 of 60 restaurants have a scored inspection/);
  assert.match(found('violation_description', 'Evidence of mice or live mice', 'Evidence of mouse activity')[0], /Only 20 of 60 citations under the city's pest codes/);
});

test('the wait for a return visit is measured, not assumed', () => {
  const rows = Array.from({ length: 11 }, (_, i) => place(`WAIT ${i}`, [['2025-06-01', FIRST, 20, '', ['04L']], [`2025-${i < 2 ? '06-20' : i < 8 ? '09-06' : '12-01'}`, AGAIN, 10, 'A', ['10F']]])).flat();
  const m = buildModel({ rows, zipNames: {}, today: TODAY });
  assert.equal(m.wait, null, 'too few visits to say anything');
  const w = returnWait(m.places, '2026-12-17', 10);
  assert.deepEqual([w.n, w.median, Math.round(w.month * 100)], [11, 97, 18]);
  assert.deepEqual([97, 33, 7, 60].map(roughly), ['about 3 months', 'about 5 weeks', 'about 1 week', 'about 2 months']);
});

test('an old inspection is never presented as today’s news', () => {
  const m = buildModel({ rows: [
    ...place('LONG AGO', [['2019-08-21', FIRST, 2, 'A', ['10F']], ['2022-07-07', FIRST, 33, '', ['04K', '04L']]]),
    ...place('THIS YEAR', [['2025-03-01', FIRST, 5, 'A', ['10F']], ['2026-11-10', FIRST, 33, '', ['04K', '04L']]]),
  ], zipNames: {}, today: TODAY });
  assert.deepEqual(m.stillA.map((p) => p.name), ['This Year']);
  assert.equal(m.totals.gapC, 1);
  const old = { w: ['A', '2019-08-21', 2], k: ['2022-07-07', 'CI', 33, 2], h: [], gp: 1 };
  assert.match(explain(old, TODAY), /That was on July 7, 2022, and the city’s records show no visit since\. Both the card and the kitchen may have changed\./);
  assert.match(explain({ ...old, k: ['2026-11-10', 'CI', 33, 2] }, TODAY), /^The card still says A/);
  assert.match(explain({ w: ['A', '2024-05-01', 9], k: ['2024-05-01', 'CI', 9, 0], h: [] }, TODAY), /no full inspection on record since May 1, 2024, so this may be out of date/);
  assert.doesNotMatch(explain({ w: ['P', '2026-12-01', null], k: null, h: [] }, TODAY), /0 points/, 'a missing score is not a zero');
});

test('downloads are retried, and wrong questions are not', async () => {
  const real = globalThis.fetch;
  let n = 0;
  try {
    globalThis.fetch = async () => (++n < 3 ? new Response('busy', { status: 503 }) : Response.json([{ ok: 1 }]));
    assert.deepEqual(await getJson('http://x', { pause: 1, log: () => {} }), [{ ok: 1 }]);
    assert.equal(n, 3);
    n = 0;
    globalThis.fetch = async () => { n++; return new Response('no', { status: 400 }); };
    await assert.rejects(getJson('http://x', { pause: 1, log: () => {} }), /400/);
    assert.equal(n, 1);
  } finally { globalThis.fetch = real; }
  const all = Array.from({ length: 25 }, (_, i) => ({ i }));
  const got = await fetchAll({ pageSize: 10, log: () => {}, get: async (url) => {
    const q = new URL(url).searchParams;
    if (q.get('$select').startsWith('count')) return [{ rows: '25', places: '3', latest: '2026-12-19T00', recorded: '2026-12-21T06' }];
    return all.slice(Number(q.get('$offset')), Number(q.get('$offset')) + Number(q.get('$limit')));
  } });
  assert.equal(got.rows.length, 25);
});

test('weekly reports cover Monday to Sunday', () => {
  assert.equal(sundayOnOrBefore('2026-12-22'), '2026-12-20');
  assert.equal(sundayOnOrBefore('2026-12-20'), '2026-12-20');
  const s = snapshot(buildModel({ ...fixture(), today: TODAY }), '2026-12-13');
  assert.equal(s.from, '2026-12-07');
  assert.deepEqual(s.closures.map((c) => c.name), ['Back Again Café']);
  assert.ok(s.top[0].s >= s.top[1].s);
});

test('a weekly report grows while the city catches up, and is then kept for good', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-'));
  const saved = () => JSON.parse(fs.readFileSync(path.join(dir, '2026-12-13.json'), 'utf8'));
  /** 60 inspections in the week that ends on this Sunday. The second one is a closure. */
  let id = 50300000;
  const week = (sunday) => Array.from({ length: 60 }, (_, i) => {
    const camis = String(id++), shut = i === 1;
    return (more = []) => place(`SPOT ${camis}`, [[addDays(sunday, -(i % 5) - 2), FIRST, shut ? 70 : 10 + (i % 20), '', ['04L'], ...(shut ? [SHUT] : [])], ...more], { camis });
  });
  const [dec13, dec20, jan10] = ['2026-12-13', '2026-12-20', '2027-01-10'].map(week);
  const all = (...lists) => lists.flat().flatMap((make) => make());
  const report = (rows, today) => updateWeekly(buildModel({ rows: [...rows, ...place('LATEST', [[addDays(today, -2), FIRST, 5, 'A', []]], { camis: '50399999' })], zipNames: {}, today }), dir, { log: () => {} });

  // Thursday: six inspections, the closure among them, aren't published yet.
  const [first] = report(all(dec13.filter((_, i) => i % 10 !== 1)), '2026-12-17');
  assert.deepEqual([first.to, first.visits, first.closures.length, first.soFar], ['2026-12-13', 54, 0, true]);
  // Saturday: they are in. The page shows them, and the repository isn't changed for it.
  const [now] = report(all(dec13), '2026-12-19');
  assert.deepEqual([now.visits, now.closures.length, now.soFar, saved().visits], [60, 1, true, 54]);
  // The next Thursday, a new report comes out and this one is saved with it.
  const both = report(all(dec13, dec20), '2026-12-24');
  assert.deepEqual(both.map((w) => [w.to, w.visits, w.soFar]), [['2026-12-20', 60, true], ['2026-12-13', 60, false]]);
  assert.deepEqual([saved().visits, saved().closures.length, saved().final], [60, 1, undefined]);

  // A closed restaurant that leaves the city's records keeps its place in the report.
  const without = report(all(dec13.filter((_, i) => i !== 1), dec20), '2026-12-30').at(-1);
  assert.deepEqual([without.visits, without.closures.length, without.top[0].s], [60, 1, 70]);

  // A month later it is final. What the city changes after that no longer touches its numbers.
  report(all(dec13, dec20, jan10), '2027-01-14');
  assert.equal(saved().final, true);
  assert.equal(saved().closures[0].re, '');
  const later = report([...all(dec13.slice(2, 9), dec20, jan10), ...dec13[1]([['2027-03-01', REOPEN, 0, 'P', [], OPEN]])], '2027-03-10').at(-1);
  assert.deepEqual([later.visits, later.closures.length], [60, 1]);
  assert.equal(later.closures[0].re, '2027-03-01', 'but a restaurant that has reopened is never shown as closed');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '2026-12-20.json'), 'utf8')).final, undefined, 'the week after it is still open');
});

test('the leads list has the right restaurants and is safe to open', () => {
  const m = buildModel({ ...fixture(), today: TODAY });
  const rows = leadRows(m);
  assert.equal(rows[0].p.name, 'Shut & Co');
  assert.ok(rows.some((r) => r.p.name === 'No Contract Diner' && r.noContract && !r.kinds.length));
  assert.match(leadsCsv(rows, () => 'https://x'), /Shut & Co,12 West 79th Street,Brooklyn,11211,\(718\) 555-0100/);
  assert.equal(csv([['=1+1', 'a"b', 'x,y', -5]]), '\uFEFF\'=1+1,"a""b","x,y",-5\r\n');
});

test('every pest citation ends up on exactly one Monday list, however late the city publishes it', () => {
  // Two inspections a day for ten weeks, each published 2 to 20 days later. One in five has no pests.
  const all = Array.from({ length: 140 }, (_, i) => {
    const d = addDays('2026-09-01', Math.floor(i / 2));
    return { name: `Spot ${i}`, rows: place(`SPOT ${i}`, [[d, FIRST, 30, 'N', i % 5 ? ['04L'] : ['10F']]]), pests: i % 5 > 0, published: addDays(d, 2 + ((i * 7) % 19)) };
  });
  const first = '2026-09-14', times = new Map();
  let listed;
  for (let monday = first; monday <= '2026-12-07'; monday = addDays(monday, 7)) {
    const m = buildModel({ rows: all.filter((x) => x.published <= monday).flatMap((x) => x.rows), zipNames: {}, today: monday });
    for (const x of leadRows(m, listed)) times.set(x.p.name, (times.get(x.p.name) || 0) + 1);
    listed = onRecord(m);
  }
  const after = all.filter((x) => x.published > first);
  assert.ok(after.length > 100);
  for (const x of after) assert.equal(times.get(x.name) || 0, x.pests ? 1 : 0, x.name);
  assert.ok(all.every((x) => (times.get(x.name) || 0) <= 1), 'nothing is listed twice');
});

test('a restaurant comes back on the list only for a new citation, with today’s facts', () => {
  const at = (visits, today) => buildModel({ rows: place('AGAIN AND AGAIN', visits, { camis: '50199999' }), zipNames: {}, today });
  const one = at([['2026-12-01', FIRST, 30, 'N', ['04L']]], '2026-12-07');
  assert.equal(leadRows(one).length, 1);
  // Closed without new pests: no new row. Closed after a new citation: the row says so.
  const shut = [['2026-12-01', FIRST, 30, 'N', ['04L']], ['2026-12-10', AGAIN, 60, '', ['02G'], SHUT]];
  assert.equal(leadRows(at(shut, '2026-12-14'), onRecord(one)).length, 0);
  const [row] = leadRows(at([shut[0], ['2026-12-08', AGAIN, 35, 'N', ['04K']], shut[1]], '2026-12-14'), onRecord(one));
  assert.deepEqual([row.d, row.kinds, row.shut, row.reopened, row.times], ['2026-12-08', ['rats'], true, false, 2]);
});

// ---- Telegram ----------------------------------------------------------------------------------------------

const closure = (n, more = {}) => ({ key: `${n}-2026-12-19`, name: `Place ${n}`, addr: '1 Main', boro: 2, d: '2026-12-19', re: '', found: ['Mice', 'Cold food too warm'], url: 'https://x/?a=1&b=2', ...more });
const ALL_ON = { TELEGRAM_BOT_TOKEN: 'SECRET', TELEGRAM_CHANNEL: 'chan', TELEGRAM_OWNER_CHAT: '42' };
/** A pretend Telegram. answer(method, body, n) decides what happens to message number n. */
function pretend(answer = () => ({ ok: true })) {
  const sent = [], tried = [];
  const send = async (url, o) => {
    const method = url.split('/').pop(), body = typeof o.body === 'string' ? JSON.parse(o.body) : Object.fromEntries(o.body);
    tried.push(method);
    const a = answer(method, body, tried.length);
    if (a instanceof Error) throw a;
    if (a.ok) sent.push({ method, body, url });
    return Response.json(a, { status: a.ok ? 200 : a.error_code });
  };
  return { send, sent, tried };
}
const run = async (tg, { closures = [], record = {}, now = '2026-12-21T14:00:00Z', env = ALL_ON, week = null, count = 3, more = {} } = {}) => {
  const lines = [];
  let saved = 0;
  const news = { siteUrl: 'https://example.com/', hidden: true, closures, told: ['7-2026-11-01'], keepFrom: '2026-09-22', week, leads: { from: '2026-12-13', to: '2026-12-19', count, listed: ['9-2026-12-15'] }, changed: ['https://example.com/r/a-1/'], ...more };
  const missed = await after({ news, leadsFile: new URL('./fixture.mjs', import.meta.url).pathname, env, record, save: () => saved++, send: tg.send, pause: 1, log: (l) => lines.push(l), now: new Date(now) });
  return { missed, record, lines, saved };
};

test('Telegram messages are escaped, split, and say when a restaurant is open again', () => {
  const [one] = closureMessages([closure(1, { name: 'A <b> & Co' })]);
  assert.match(one.text, /A &lt;b&gt; &amp; Co/);
  assert.match(one.text, /Dec 19\. Mice, cold food too warm\./);
  assert.match(closureMessages([closure(1, { re: '2026-12-21' })])[0].text, /Dec 19, reopened Dec 21\. Mice/);
  const many = closureMessages(Array.from({ length: 90 }, (_, i) => closure(i)));
  assert.ok(many.length > 1 && many.every((m) => m.text.length <= 4096));
  assert.equal(new Set(many.flatMap((m) => m.keys)).size, 90, 'each message knows which closures it holds');
  assert.deepEqual(closureMessages([]), []);
});

test('nothing goes to Telegram until it is switched on, and then each message goes out once', async () => {
  const tg = pretend();
  const off = await run(tg, { env: {}, closures: [closure(1)], more: { hidden: false } });
  assert.deepEqual([tg.tried, off.saved, off.record], [['indexnow'], 0, {}], 'only search engines are told');

  // Switched on: what the site already showed isn't sent again, and the first leads list comes at once.
  const on = pretend();
  const { record } = await run(on, { closures: [closure(1)], now: '2026-12-23T14:00:00Z' });
  assert.deepEqual(on.sent.map((x) => x.method), ['sendMessage', 'sendDocument']);
  assert.equal(on.sent[0].body.chat_id, '@chan');
  assert.deepEqual(record.closures, ['7-2026-11-01', '1-2026-12-19']);
  assert.deepEqual(record.leads, { monday: '2026-12-21', listed: ['9-2026-12-15'] });

  // Later the same week: only the new closure. The next Monday: the next list.
  const later = pretend();
  await run(later, { record, closures: [closure(2)], now: '2026-12-25T14:00:00Z' });
  assert.deepEqual(later.sent.map((x) => x.method), ['sendMessage']);
  const monday = pretend();
  await run(monday, { record, now: '2026-12-28T14:00:00Z' });
  assert.deepEqual(monday.sent.map((x) => x.method), ['sendDocument']);
  assert.match(monday.sent[0].body.caption, /^3 restaurants newly cited for pests, inspected Dec 13 to 19, 2026\.$/);
});

test('what Telegram misses goes out at the next update', async () => {
  const record = { closures: [], leads: { monday: '2026-12-14', listed: [] } };
  const down = pretend(() => new Error('connect failed: api.telegram.org/botSECRET/sendMessage'));
  const bad = await run(down, { record, closures: [closure(1), closure(2)] });
  assert.equal(down.tried.length, 4, 'four tries, and the rest isn’t tried once Telegram is known to be down');
  assert.deepEqual([bad.saved, record.closures, record.leads.monday], [0, [], '2026-12-14'], 'nothing counts as sent');
  assert.deepEqual(bad.missed.map((m) => m.what), ['2 closures to the Telegram channel', 'the weekly pest leads to the owner']);
  assert.ok(!JSON.stringify([bad.missed, bad.lines]).includes('SECRET'), 'the token never shows');

  // The Monday run failed, so the Tuesday one sends everything. After that there is nothing left to send.
  const up = pretend();
  const good = await run(up, { record, closures: [closure(1), closure(2)], now: '2026-12-22T14:00:00Z' });
  assert.deepEqual([up.sent.map((x) => x.method), good.missed], [['sendMessage', 'sendDocument'], []]);
  assert.deepEqual([record.closures, record.leads.monday], [['1-2026-12-19', '2-2026-12-19'], '2026-12-21']);
  const again = pretend();
  await run(again, { record, now: '2026-12-22T22:00:00Z' });
  assert.equal(again.tried.length, 0);
});

test('a refused message doesn’t hold up the others, and a busy Telegram is asked again', async () => {
  const closures = Array.from({ length: 60 }, (_, i) => closure(i)), parts = closureMessages(closures);
  const record = { closures: [], leads: { monday: '2026-12-21', listed: [] } };
  const picky = pretend((method, body, n) => (n === 1 ? { ok: false, error_code: 400, description: 'Bad Request: chat not found' } : { ok: true }));
  const { missed } = await run(picky, { record, closures });
  assert.equal(picky.tried.length, parts.length, 'a clear no isn’t asked again');
  assert.deepEqual(record.closures, parts.slice(1).flatMap((p) => p.keys));
  assert.match(missed[0].why, /chat not found/);

  const busy = pretend((method, body, n) => (n < 3 ? { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 0.01 } } : { ok: true }));
  assert.deepEqual((await run(busy, { closures: [closure(1)], env: { ...ALL_ON, TELEGRAM_OWNER_CHAT: '' } })).missed, []);
  assert.deepEqual([busy.tried.length, busy.sent.length], [3, 1]);
});

test('the weekly report is announced once, also after an outage', async () => {
  const week = { from: '2026-12-14', to: '2026-12-20', closures: 9, soFar: true, url: 'https://x/', told: '2026-12-13' };
  const env = { ...ALL_ON, TELEGRAM_OWNER_CHAT: '' }, record = {};
  await run(pretend(() => new Error('down')), { week, env, record });
  assert.equal(record.week, '2026-12-13');
  // By now the site that is online shows the new week, so only the record knows it was never announced.
  const up = pretend();
  await run(up, { week: { ...week, told: week.to }, env, record });
  await run(up, { week: { ...week, told: week.to }, env, record });
  assert.equal(up.sent.length, 1);
  assert.match(up.sent[0].body.text, /This week’s report is out<\/b>\n9 restaurants ordered closed so far, Dec 14 to 20, 2026\./);
});

test('only closures nobody was told about are news', () => {
  const c = (id, d, re = '') => ({ p: { id }, d, re });
  const told = ['1-2026-12-10', '2-2026-12-12', '3-2026-12-10', '4-2026-12-01'];
  const news = untold([
    c(1, '2026-12-10', '2026-12-10'), // closed and reopened the same day, already told
    c(2, '2026-12-09'), // the first day of a known closure, filed late
    c(3, '2026-12-15'), // closed again after reopening
    c(4, '2026-11-20', '2026-11-25'), // an earlier closure that was over before the known one
    c(5, '2026-10-01'), // too long ago
    c(6, '2026-12-18'),
  ], told, '2026-11-15');
  assert.deepEqual(news.map((x) => x.p.id), [3, 4, 6]);
});

test('dates and lists read naturally', () => {
  assert.equal(fmtDate('2026-12-02'), 'December 2, 2026');
  assert.equal(fmtDate('2026-06-02', true), 'June 2, 2026');
  assert.equal(fmtDate('2026-09-02', true), 'Sep 2, 2026');
  assert.equal(fmtSpan('2026-12-13', '2026-12-19'), 'Dec 13 to 19, 2026');
  assert.equal(fmtSpan('2026-11-28', '2026-12-04'), 'Nov 28 to Dec 4, 2026');
  assert.equal(fmtSpan('2026-12-28', '2027-01-03'), 'Dec 28, 2026 to Jan 3, 2027');
  assert.equal(list(['a', 'b', 'c']), 'a, b and c');
  assert.deepEqual(searchWords('Joe’s Pizza, W. 4th St.'), ['joes', 'pizza', 'west', '4', 'street']);
});
