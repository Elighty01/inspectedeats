// Home and the "what's new" lists.
import { esc, num, plural, fmtDate, fmtDay, fmtSpan, addDays, time, inBorough, BOROUGHS } from '../shared/format.mjs';
import { tile, chip, KEY } from '../shared/place.mjs';
import { storefront, lot } from '../shared/shop.mjs';
import { spotOf } from '../shared/spots.mjs';
import { explainer } from './explain.mjs';
import { corner, orders } from './art.mjs';

const pct = (x) => Math.round(x * 100);
export const PEST_PAGES = [
  { code: '04L', slug: 'mice', name: 'Mice', what: 'live mice or signs of mice' },
  { code: '04M', slug: 'roaches', name: 'Roaches', what: 'live roaches' },
  { code: '04N', slug: 'flies', name: 'Flies', what: 'flies linked to garbage, food waste or sewage' },
  { code: '04K', slug: 'rats', name: 'Rats', what: 'live rats or signs of rats' },
];

/** Restaurants that scored 0 to 2 points in the last 30 days. */
const nearPerfect = (m) => m.places.filter((p) => p.k && p.k.s <= 2 && p.k.d >= addDays(m.through, -29) && p.win.g !== 'X');

/** Restaurants with an A on the door after an inspection in the C range. */
export const mismatches = (m) => m.stillA.filter((p) => p.win.g === 'A' && p.k.s >= 28);

/** The idea behind the site in one picture, with pins on what inspectors find most at those places. */
export function gapPicture({ model: m, base }) {
  const all = mismatches(m), n = new Map();
  for (const p of all) for (const c of new Set(p.k.v)) if (m.codeInfo[c].k !== 'paper') n.set(c, (n.get(c) || 0) + 1);
  const taken = new Set(), pins = [];
  for (const [c, count] of [...n].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))) { const i = m.codeInfo[c], spot = spotOf(i); if (taken.has(spot)) continue; taken.add(spot); pins.push({ spot, t: i.t, k: i.k, crit: i.crit, href: `${base}violations/#c${i.c}`, x: `At ${num(count)} of these ${num(all.length)} restaurants` }); if (pins.length === 5) break; }
  return storefront({ base, sign: 'Your corner spot', g: 'A', points: '28+', r: 'C', pins, none: 'No restaurant is in this group today.' });
}

/** The street: one small shop per closure, shutter down until the city lets it reopen. */
const street = ({ href, where, shorts }, list) => `<ul class="street">${list.map((x) => `<li class="${x.re ? 'is-open' : 'is-shut'}">${lot(x.p.name, !x.re)}<div class="info"><a href="${href(x.p)}">${esc(x.p.name)}</a><p class="small">${where(x.p)}</p><p>${shorts(x.codes, 2)}</p><p class="state">${x.re ? `Reopened ${fmtDay(x.re)}` : `Closed since ${fmtDay(x.d)}`}</p></div></li>`).join('')}</ul>`;

const closureEnd = (x) => (x.re ? `<span class="note">Reopened ${time(x.re)}</span>` : tile('X'));

export function home(kit) {
  const { model: m, base, rows, bars, sponsor, ad, settings, icon } = kit;
  const t = m.totals;
  const week = addDays(m.through, -6);
  const closed = m.closures.filter((c) => c.d >= week);
  const ac = mismatches(m);
  const pestCount = (kind) => m.pestsBy[kind].length;
  const top = Math.max(...PEST_PAGES.map((p) => pestCount(p.slug)), 1);
  const best = nearPerfect(m).sort((a, b) => (a.k.d < b.k.d ? 1 : a.k.d > b.k.d ? -1 : a.k.s - b.k.s));
  const round = Math.floor(t.inspected / 1000) * 1000;

  const hero = `<div class="home-top"><div>
<h1>The window shows a letter. We show you the kitchen.</h1>
<p class="lead">See what the health inspector found at any of New York City’s ${num(round)}+ restaurants, in plain English.</p>
<form class="find" action="${base}search/" role="search"><input type="search" name="q" placeholder="Restaurant, area or ZIP" aria-label="Search by restaurant, neighborhood or ZIP" autocomplete="off" data-suggest><button class="btn">Search</button></form>
<p class="after"><a href="${base}near-me/">${icon('pin')}Check places near me</a><a href="${base}closures/">${icon('shutter')}See who was closed</a></p>
</div>
<div class="scenebox" data-live>${gapPicture(kit)}
<p class="fact"><b>${num(ac.length)}</b> restaurants look like this today: an A on the door, and an inspection in the C range within the past year. <a href="${base}mismatched-grades/">See the list</a></p></div>
</div>`;

  const boroughs = m.boroughs.map((b) => `<tr><th scope="row"><a href="${base}${b.slug}/">${b.name}</a></th><td>${num(b.stat.n)}</td><td>${pct(b.stat.inA)}%</td><td>${pct(b.stat.pest)}%</td><td>${num(m.closures.filter((c) => c.p.boro === b.i && c.d >= addDays(m.through, -29)).length)}</td></tr>`).join('');

  const body = `${explainer(kit)}
<section><h2>Ordered closed, ${fmtSpan(week, m.through)}</h2>
<p>${closed.length ? `The city shut ${plural(closed.length, 'restaurant')} in this week of records.` : 'No closures are on record for this week.'} A shutter that is down means still closed. Most places fix the problem and reopen within days.</p>
${street(kit, (closed.length >= 5 ? closed : m.closures).slice(0, 10))}
<p><a class="btn" href="${base}closures/">See all recent closures</a></p>
${sponsor('home')}</section>
<div class="cols even"><section><h2>Pests found in the last 30 days</h2>
<p>Restaurants where an inspector recorded each one.</p>
${bars(PEST_PAGES.map((p) => ({ label: p.name, href: `${base}pests/${p.slug}/`, value: pestCount(p.slug), text: num(pestCount(p.slug)) })).sort((a, b) => b.value - a.value), { max: top })}</section>
<section class="side"><h2>Near-perfect this month</h2><p>2 points or fewer at their latest inspection.</p>${rows(best.slice(0, 4).map((p) => ({ p, d: p.k.d, s: p.k.s })), { boro: false })}<p><a href="${base}perfect-scores/">All near-perfect scores</a></p></section></div>
${ad()}
<section><h2>Borough by borough</h2>
<div class="scroll"><table><thead><tr><th scope="col">Borough</th><th scope="col">Restaurants</th><th scope="col">In the A range at the latest visit</th><th scope="col">Pests found at the latest visit</th><th scope="col">Closed in 30 days</th></tr></thead><tbody>${boroughs}</tbody></table></div></section>
<section><h2>Check a chain</h2><p>Same name, very different kitchens. Compare every New York location.</p>
<p class="tags">${m.chains.slice(0, 16).map((c) => `<a href="${base}chain/${c.slug}/">${esc(c.name)} <span>${c.list.length}</span></a>`).join('')}<a href="${base}chain/">All chains</a></p></section>
<section class="cta"><h2>Keep an eye on your regulars</h2><p>Add the places you eat at to your watchlist. Next time you visit, you’ll see which ones have a new inspection.</p><p class="acts"><a class="btn" href="${base}watchlist/">Open my watchlist</a> <a class="btn plain" href="${base}alerts/">Get alerts</a></p></section>`;

  return [{
    path: '', title: `${settings.name}: New York restaurant inspections in plain English`, plainTitle: true, og: 'home', hero, body, search: false, script: 'try',
    desc: `Look up any New York City restaurant and see what the health inspector found, why the window grade can be out of date, and who was closed this week.`,
    ld: { '@type': 'WebSite', name: settings.name, url: kit.url(''), potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${kit.url('search/')}?q={q}` }, 'query-input': 'required name=q' } },
  }];
}

export function closures(kit) {
  const { model: m, base, rows, shorts, crumbs, boroughFilter, sponsor, ad } = kit;
  const from = addDays(m.through, -29);
  const all = m.closures.filter((c) => c.d >= from);
  const week = all.filter((c) => c.d >= addDays(m.through, -6)).length;
  const shut = all.filter((c) => !c.re).length;
  const make = (list, b) => {
    const name = b ? inBorough(b.i) : 'New York City';
    return {
      path: b ? `closures/${b.slug}/` : 'closures/', og: 'closed', field: 'rose', art: corner(list.map((c) => [c.p.name, !c.re])),
      title: `Restaurants closed by the health department in ${name}`,
      desc: `${plural(list.length, 'restaurant')} in ${name} ordered closed by the city’s health inspectors between ${fmtDate(from)} and ${fmtDate(m.through)}, with what was found and who has reopened.`,
      hero: `${crumbs(b ? [['Closures', 'closures/']] : [])}<h1>Restaurants ordered closed in ${name}</h1><p class="lead">${b ? `${plural(list.length, 'restaurant')} in the 30 days to ${fmtDate(m.through)}.` : `${plural(all.length, 'restaurant')} in the 30 days to ${fmtDate(m.through)}, ${week} of them in the last week. ${num(shut)} ${shut === 1 ? 'has' : 'have'} no reopening on record yet.`}</p>`,
      body: `<p>Inspectors can shut a restaurant on the spot when a problem is an immediate danger to health. It can reopen once a follow-up visit confirms the problem is fixed, so many of these places are already back in business.</p>
${b ? `<p class="tags"><a href="${base}closures/">All boroughs</a>${BOROUGHS.map((x, i) => (i === b.i ? '' : `<a href="${base}closures/${x.slug}/">${x.name}</a>`)).join('')}</p>` : boroughFilter(list.length)}
${sponsor(b ? b.slug : 'closures')}${list.length ? rows(list.slice(0, 40), { found: (x) => shorts(x.codes), end: closureEnd }) : '<p>None in this period.</p>'}${ad()}${list.length > 40 ? rows(list.slice(40), { found: (x) => shorts(x.codes), end: closureEnd }) : ''}
<section><h2>For reporters and researchers</h2><p><a href="${base}data/closures-90-days.csv">Download every closure from the last 90 days</a> as a spreadsheet (CSV). Free to use with a link to this site.</p></section>`,
      ld: b ? [] : { '@type': 'Dataset', name: 'New York City restaurant closures, last 90 days', description: 'Restaurants ordered closed by the NYC Health Department, with dates, violations and reopenings.', license: 'https://creativecommons.org/licenses/by/4.0/', isBasedOn: 'https://data.cityofnewyork.us/Health/DOHMH-New-York-City-Restaurant-Inspection-Results/43nn-pn8j', distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: kit.url('data/closures-90-days.csv') } },
    };
  };
  return [make(all), ...m.boroughs.map((b) => make(all.filter((c) => c.p.boro === b.i), b))];
}

export function pests(kit) {
  const { model: m, base, rows, crumbs, bars, boroughFilter, sponsor, ad } = kit;
  const names = (x) => esc(x.kinds.join(', ').replace(/^./, (c) => c.toUpperCase()));
  const end = (x) => `${tile(x.p.win.g)}${chip(x.s)}`;
  const span = fmtSpan(addDays(m.through, -29), m.through);
  const share = pct(m.totals.pest);
  const main = {
    path: 'pests/', og: 'pests', field: 'coral', art: orders(PEST_PAGES.map((p) => [m.pestsBy[p.slug].length, p]).sort((a, b) => b[0] - a[0]).map(([n, p]) => [num(n), p.name, 'C'])), title: 'NYC restaurants cited for rats, mice, roaches and flies',
    desc: `${plural(m.pests.length, 'New York City restaurant')} cited for pests in the last 30 days: rats, mice, roaches and flies, by borough and date.`,
    hero: `${crumbs([])}<h1>Pests found in New York restaurants</h1><p class="lead">Inspectors recorded rats, mice, roaches or flies at ${plural(m.pests.length, 'restaurant')} from ${span}.</p>`,
    body: `<div class="cols wide"><section><h2>Latest citations</h2>${boroughFilter(m.pests.length)}${KEY}${sponsor('pests')}${rows(m.pests.slice(0, 60), { found: names, end })}${ad()}</section>
<div class="side"><section><h2>By pest</h2>${bars(PEST_PAGES.map((p) => { const n = m.pestsBy[p.slug].length; return { label: p.name, href: `${base}pests/${p.slug}/`, value: n, text: num(n) }; }).sort((a, b) => b.value - a.value), { max: Math.max(...PEST_PAGES.map((p) => m.pestsBy[p.slug].length), 1) })}</section>
<section><h2>How common is it?</h2><p>${share}% of the city’s restaurants had at least one of these at their latest full inspection.</p>${bars(m.boroughs.map((b) => ({ label: b.name, href: `${base}${b.slug}/`, value: pct(b.stat.pest) })), { max: Math.max(...m.boroughs.map((b) => pct(b.stat.pest))) * 1.1 })}</section></div></div>`,
  };
  const sub = PEST_PAGES.map((p) => {
    const list = m.pestsBy[p.slug];
    return {
      path: `pests/${p.slug}/`, og: 'pests', field: 'coral', art: orders([[num(list.length), p.name, 'C']]), title: `NYC restaurants cited for ${p.name.toLowerCase()}`,
      desc: `New York City restaurants where inspectors recorded ${p.what} in the last 30 days, with dates, scores and window grades.`,
      hero: `${crumbs([['Pests', 'pests/']])}<h1>Restaurants cited for ${p.name.toLowerCase()}</h1><p class="lead">Inspectors recorded ${p.what} at ${plural(list.length, 'restaurant')} from ${span}.</p>`,
      body: `<p>A citation describes one visit on one day. Many kitchens clear the problem before the city returns.</p>${boroughFilter(list.length)}${KEY}${rows(list.slice(0, 40), { found: names, end })}${ad()}${list.length > 40 ? rows(list.slice(40, 200), { found: names, end }) : ''}${list.length > 200 ? `<p>Showing the latest 200 of ${num(list.length)}.</p>` : ''}
<p><a href="${base}violations/#c${p.code}">What code ${p.code} covers</a></p>`,
    };
  });
  return [main, ...sub];
}

export function mismatched(kit) {
  const { model: m, base, rows, shorts, crumbs, boroughFilter, ad } = kit;
  const ac = mismatches(m);
  const ab = m.stillA.filter((p) => p.win.g === 'A' && p.k.s < 28).length;
  const bc = m.stillA.filter((p) => p.win.g === 'B').length;
  const items = ac.map((p) => ({ p, d: p.k.d, s: p.k.s }));
  const f = { found: (x) => shorts(x.p.k.v) };
  return [{
    path: 'mismatched-grades/', og: 'gap', title: 'NYC restaurants with an A in the window but a C-range inspection',
    desc: `${num(ac.length)} New York City restaurants still show an A even though their latest inspection scored 28 points or more. See the list and why it happens.`,
    hero: `<div class="home-top inner"><div>${crumbs([])}<h1>An A in the window, a C in the kitchen</h1><p class="lead">${plural(ac.length, 'restaurant')} still show an A, though their latest inspection scored 28 points or more. That is the C range. Inspections over a year old are left out.</p></div><div class="scenebox">${gapPicture(kit)}</div></div>`,
    body: `<p>This is allowed. A first visit that scores 14 or more doesn’t change the card. The old grade stays up until the city comes back for a second, unannounced visit, and many kitchens clean up and keep their A. <a href="${base}how-grades-work/">How grades work</a></p>
<p>Smaller gaps are common too: ${num(ab)} more restaurants show an A after a visit in the B range, and ${num(bc)} show a B after a visit in the C range.</p>
${boroughFilter(items.length)}${KEY}${rows(items.slice(0, 40), f)}${ad()}${items.length > 40 ? rows(items.slice(40, 400), f) : ''}${items.length > 400 ? `<p>Showing the latest 400 of ${num(items.length)}.</p>` : ''}`,
  }];
}

export function scores(kit) {
  const { model: m, rows, shorts, crumbs, boroughFilter, ad } = kit;
  const span = fmtSpan(addDays(m.through, -29), m.through);
  const best = nearPerfect(m).sort((a, b) => a.k.s - b.k.s || (a.k.d < b.k.d ? 1 : a.k.d > b.k.d ? -1 : a.id - b.id)).map((p) => ({ p, d: p.k.d, s: p.k.s }));
  const worst = m.worst.slice(0, 100);
  return [{
    path: 'perfect-scores/', og: 'A', field: 'mint', art: orders(best.map((x) => [x.s, x.p.name, 'A'])), title: 'NYC restaurants with perfect or near-perfect inspections',
    desc: `New York City restaurants that scored 0 to 2 points at a health inspection in the last 30 days. Fewer points is better.`,
    hero: `${crumbs([])}<h1>Perfect and near-perfect inspections</h1><p class="lead">${plural(best.length, 'restaurant')} scored 2 points or fewer from ${span}. Zero is the best score there is.</p>`,
    body: `<p>Most restaurants with an A pick up some points along the way: the typical score at a latest visit is ${m.totals.median}. These kitchens gave the inspector almost nothing to write down.</p>${boroughFilter(best.length)}${KEY}${best.length ? rows(best.slice(0, 200), { found: (x) => shorts(x.p.k.v, 2) }) : '<p>None in this period.</p>'}${ad()}`,
  }, {
    path: 'highest-scores/', og: 'C', field: 'coral', art: orders(worst.map((x) => [x.s, x.p.name, 'C'])), title: 'NYC restaurants with the most violation points',
    desc: `The 100 highest health inspection scores in New York City over the last 30 days, with what the inspectors found. More points means more or worse violations.`,
    hero: `${crumbs([])}<h1>The most violation points in 30 days</h1><p class="lead">The 100 highest inspection scores from ${span}. Anything from 28 points up is in the C range.</p>`,
    body: `${boroughFilter(worst.length)}${KEY}${rows(worst.slice(0, 40), { found: (x) => shorts(x.v.v) })}${ad()}${rows(worst.slice(40), { found: (x) => shorts(x.v.v) })}`,
  }];
}
