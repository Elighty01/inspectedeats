// Boroughs, ZIP codes, cuisines, chains, violation codes and the city numbers page.
import { esc, num, plural, fmtDate, inBorough, BOROUGHS, list as join } from '../shared/format.mjs';
import { tile, chip, KEY } from '../shared/place.mjs';
import { KINDS } from '../../bot/violations.mjs';
import { corner, orders } from './art.mjs';

const pct = (x) => (x == null ? 0 : Math.round(x * 100));
/** "Sunset Park", "Chinatown and Lower East Side", or "Hudson Square, Little Italy and more" */
const placeNames = (names) => (names.length > 2 ? `${names[0]}, ${names[1]} and more` : names.join(' and '));
const compareTo = (a, b) => (Math.abs(a - b) <= 1 ? 'about the same as' : a > b ? 'above' : 'below');

/** A sortable, filterable table of restaurants. Works as a plain table without scripts. */
function table(kit, list, { boro = false } = {}) {
  const { href } = kit;
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id - b.id);
  return `<div class="tools" data-tools hidden><input type="search" placeholder="Filter this list" aria-label="Filter this list" autocomplete="off"><label>Sort <select aria-label="Sort"><option value="name">Name</option><option value="new">Latest inspection</option><option value="high">Most points</option><option value="low">Fewest points</option></select></label><span class="small" aria-live="polite"></span></div>${KEY}
<ul class="places">${sorted.map((p) => `<li data-s="${p.k ? p.k.s : ''}" data-d="${p.k ? p.k.d : ''}"><a href="${href(p)}">${esc(p.name)}</a><span class="small">${esc(p.addr)}${boro ? `, ${BOROUGHS[p.boro].name}` : ''}</span><span class="end">${tile(p.win.g)}${chip(p.k ? p.k.s : null)}</span></li>`).join('')}</ul>`;
}

const facts = (items) => `<dl class="nums">${items.map(([v, t]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

function windowBars(kit, st) {
  const n = st.window.A + st.window.B + st.window.C + st.window.P + st.window.N + st.window.X;
  return kit.bars([['A', 'A'], ['B', 'B'], ['C', 'C'], ['Grade pending', 'P'], ['Not graded yet', 'N'], ['Closed by order', 'X']].map(([label, k]) => ({ label, value: st.window[k], text: num(st.window[k]) })), { max: n || 1 });
}

export function boroughs(kit) {
  const { model: m, base, rows, shorts, crumbs, bars, sponsor, ad } = kit;
  return m.boroughs.map((b) => {
    const s = b.stat;
    const inIt = inBorough(b.i);
    const closed = m.closures.filter((c) => c.p.boro === b.i);
    const zips = m.zips.filter((z) => z.boro === b.i);
    const worst = m.worst.filter((x) => x.p.boro === b.i).slice(0, 5);
    const cityA = pct(m.totals.inA);
    return {
      path: `${b.slug}/`, og: 'record', field: 'sky', art: corner([[b.name, false], ...zips.slice(0, 2).map((z) => [z.names[0] || z.zip, false])]), title: `${b.name} restaurant health inspections`,
      desc: `Health inspection results for ${num(s.n)} restaurants in ${inIt}: recent closures, highest scores and every ZIP code compared.`,
      hero: `${crumbs([])}<h1>${b.name} restaurant inspections</h1><p class="lead">${num(s.n)} inspected restaurants. At the latest visit, ${pct(s.inA)}% scored in the A range, ${compareTo(pct(s.inA), cityA)} the citywide ${cityA}%.</p>`,
      body: `${facts([[num(s.gapC), 'show an A after a C-range visit'], [`${pct(s.pest)}%`, 'had pests at the latest visit'], [num(s.closed12), 'closed at least once in 12 months'], [s.median, 'points at a typical latest visit']])}
${sponsor(b.slug)}<div class="cols wide"><section><h2>Closed recently</h2>${closed.length ? rows(closed.slice(0, 8), { found: (x) => shorts(x.codes, 2), end: (x) => (x.re ? `<span class="note">Reopened</span>` : tile('X')), boro: false }) : '<p>No closures in the last 90 days.</p>'}<p><a class="btn" href="${base}closures/${b.slug}/">All ${b.name} closures</a></p></section>
<div class="side"><section><h2>In the windows now</h2>${windowBars(kit, s)}</section>
<section><h2>Highest points in 30 days</h2>${worst.length ? rows(worst, { found: (x) => shorts(x.v.v, 2), end: (x) => chip(x.s), boro: false }) : '<p>None in this period.</p>'}</section></div></div>${ad()}
<section><h2>Every ZIP code in ${inIt}</h2><p>Share of restaurants in the A range at their latest visit.</p>${bars(zips.map((z) => ({ label: `${z.zip} ${placeNames(z.names)}`.trim(), href: `${base}zip/${z.zip}/`, value: pct(z.stat.inA) })), { long: true })}</section>`,
      ld: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: kit.url('') }, { '@type': 'ListItem', position: 2, name: b.name, item: kit.url(`${b.slug}/`) }] },
    };
  });
}

export function zips(kit) {
  const { model: m, base, crumbs, ad } = kit;
  return m.zips.map((z) => {
    const b = BOROUGHS[z.boro];
    const s = z.stat;
    const area = z.names.length ? join(z.names) : `ZIP ${z.zip}`;
    const near = m.zips.filter((o) => o !== z && o.boro === z.boro).sort((x, y) => Math.abs(x.zip - z.zip) - Math.abs(y.zip - z.zip)).slice(0, 6);
    const boroughA = pct(m.boroughs[z.boro].stat.inA);
    return {
      path: `zip/${z.zip}/`, og: 'record', field: 'sky', art: corner([...z.names.slice(0, 2), z.zip].map((n) => [n, false])), index: z.list.length >= 15, title: z.names.length > 1 ? `${z.zip} restaurant inspections: ${z.names.join(', ')}` : `${z.names[0] ? `${z.names[0]} (${z.zip})` : z.zip} restaurant inspections, ${b.name}`,
      desc: `Health inspection results for ${plural(z.list.length, 'restaurant')} in ${area}, ${b.name} ${z.zip}. Compare window grades with what inspectors found.`,
      hero: `${crumbs([[b.name, `${b.slug}/`]])}<h1>Restaurant inspections in ${z.names.length === 1 ? `${esc(z.names[0])}, ${z.zip}` : `ZIP code ${z.zip}`}</h1><p class="lead">${z.names.length > 1 ? `This ZIP code covers ${esc(area)}. ` : ''}${plural(z.list.length, 'inspected restaurant')}, ${pct(s.inA)}% in the A range at the latest visit (${b.name}: ${boroughA}%).</p>`,
      body: `${facts([[num(s.gapC), 'show an A after a C-range visit'], [`${pct(s.pest)}%`, 'had pests at the latest visit'], [num(s.closed12), 'closed at least once in 12 months']])}${ad()}
<section><h2>All restaurants in ${z.zip}</h2>${table(kit, z.list)}</section>
<section><h2>Nearby ZIP codes</h2><p class="tags">${near.map((o) => `<a href="${base}zip/${o.zip}/">${o.zip}${o.names.length ? ` ${esc(placeNames(o.names))}` : ''}</a>`).join('')}</p></section>`,
      ld: { '@type': 'BreadcrumbList', itemListElement: [['Home', ''], [b.name, `${b.slug}/`], [z.zip, `zip/${z.zip}/`]].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: kit.url(p) })) },
    };
  });
}

function groupPages(kit, { dir, all, single, many, indexTitle, indexLead, indexDesc, noun, limit }) {
  const { model: m, base, crumbs, bars, rows, shorts, ad } = kit;
  const cityA = pct(m.totals.inA);
  const byA = [...all].sort((x, y) => y.stat.inA - x.stat.inA);
  const index = {
    path: `${dir}/`, og: 'record', field: 'sky', art: corner(all.slice(0, 3).map((g) => [g.name, false])), title: indexTitle, desc: indexDesc,
    hero: `${crumbs([])}<h1>${indexTitle}</h1><p class="lead">${indexLead}</p>`,
    body: `<p>Share of ${many} in the A range at the latest visit. The citywide figure is ${cityA}%.</p>${bars(byA.map((g) => ({ label: g.name, href: `${base}${dir}/${g.slug}/`, value: pct(g.stat.inA) })))}`,
  };
  const pages = all.map((g) => {
    const s = g.stat;
    const ids = new Set(g.list.map((p) => p.id));
    const recent = m.closures.filter((c) => ids.has(c.p.id)).slice(0, 6);
    const newest = [...g.list].filter((p) => p.k).sort((a, b) => (a.k.d < b.k.d ? 1 : a.k.d > b.k.d ? -1 : b.k.s - a.k.s));
    const whole = g.list.length <= limit;
    return {
      path: `${dir}/${g.slug}/`, og: 'record', field: 'sky', art: corner([[g.name, false], [g.name, false]]), title: single(g).title, desc: single(g).desc,
      hero: `${crumbs([[noun, `${dir}/`]])}<h1>${single(g).h1}</h1><p class="lead">${num(g.list.length)} inspected locations. ${pct(s.inA)}% were in the A range at the latest visit, ${compareTo(pct(s.inA), cityA)} the citywide ${cityA}%.</p>`,
      body: `${facts([[num(s.gapC), 'show an A after a C-range visit'], [`${pct(s.pest)}%`, 'had pests at the latest visit'], [num(s.closed12), 'closed at least once in 12 months'], [s.median, 'points at a typical latest visit']])}
<section><h2>By borough</h2><p>Share in the A range at the latest visit.</p>${bars(BOROUGHS.map((b, i) => { const l = g.list.filter((p) => p.boro === i && p.k); return { b, l }; }).filter((x) => x.l.length >= 3).map(({ b, l }) => ({ label: `${b.name} (${num(l.length)})`, value: pct(l.filter((p) => p.k.s <= 13).length / l.length) })))}</section>
${recent.length ? `<section><h2>Closed in the last 90 days</h2>${rows(recent, { found: (x) => shorts(x.codes, 2), end: (x) => (x.re ? '<span class="note">Reopened</span>' : tile('X')) })}</section>` : ''}${ad()}
<section><h2>${whole ? 'Every location' : `The ${limit} most recently inspected`}</h2>${table(kit, whole ? g.list : newest.slice(0, limit), { boro: true })}</section>`,
    };
  });
  return [index, ...pages];
}

export const cuisines = (kit) => groupPages(kit, {
  dir: 'cuisine', all: kit.model.cuisines, noun: 'Cuisines', many: 'restaurants', limit: 150,
  indexTitle: 'NYC restaurant inspections by cuisine',
  indexLead: 'How the kitchens compare, grouped the way the city groups them.',
  indexDesc: 'Compare New York City health inspection results by cuisine, from bagels to Thai.',
  single: (g) => ({ title: `${g.name} restaurants in NYC: health inspections`, h1: `${esc(g.name)} restaurants in New York City`, desc: `Inspection results for ${num(g.list.length)} ${g.name} restaurants in New York City, by borough, with recent closures and window grades.` }),
});

export const chains = (kit) => groupPages(kit, {
  dir: 'chain', all: kit.model.chains, noun: 'Chains', many: 'locations', limit: 700,
  indexTitle: 'NYC chain restaurants compared',
  indexLead: 'Same name on the sign, very different kitchens behind it.',
  indexDesc: 'Compare health inspection results for every New York City location of Dunkin’, Starbucks, Subway, McDonald’s and more.',
  single: (g) => ({ title: `${g.name} health inspections in NYC, location by location`, h1: `${esc(g.name)} in New York City`, desc: `Health inspection results for all ${num(g.list.length)} ${g.name} locations in New York City. Find the cleanest and the worst near you.` }),
});

export function violations(kit) {
  const { model: m, crumbs, ad, icon } = kit;
  // The usual meaning of each code. Rare old rows filed under the wrong code are left out here.
  const used = Object.entries(m.codeInfo).filter(([key, c]) => key === c.c).map(([, c]) => ({ ...c, n: m.codeUse.get(c.c)?.n || 0 }));
  const known = used.filter((c) => c.r < 80);
  const other = used.filter((c) => c.r >= 80 && c.o).sort((a, b) => (a.c < b.c ? -1 : 1));
  const every = (n) => {
    const x = m.visitsYear / n;
    return n === 0 ? 'Not cited at a full inspection in the last 12 months.' : x < 1.95 ? `Cited at ${Math.round((n / m.visitsYear) * 100)}% of full inspections in the last 12 months.` : `Cited at about 1 in ${num(x < 10 ? Math.round(x) : x < 100 ? Math.round(x) : Math.round(x / 10) * 10)} full inspections in the last 12 months.`;
  };
  const sections = Object.entries(KINDS).map(([k, name]) => {
    const list = known.filter((c) => c.k === k).sort((a, b) => b.n - a.n || a.r - b.r);
    return list.length ? `<section><h2>${name}</h2><ul class="vio">${list.map((c) => `<li id="c${esc(c.c)}" class="${c.crit ? 'crit' : ''}">${icon(`k-${c.k}`)}<h3>${esc(c.t)}</h3><p>${esc(c.x)}</p><p class="small">${c.crit ? '<b>Critical violation.</b> ' : ''}City code ${esc(c.c)}. ${every(c.n)}</p></li>`).join('')}</ul></section>` : '';
  });
  return [{
    path: 'violations/', og: 'record', art: orders(known.filter((c) => c.n && c.k !== 'paper').sort((a, b) => b.n - a.n).slice(0, 3).map((c) => [`${Math.round((c.n / m.visitsYear) * 100)}%`, c.s, ''])), title: 'NYC restaurant violation codes in plain English',
    desc: 'What every New York City restaurant violation code means, which ones are critical, and how often inspectors cite them.',
    hero: `${crumbs([])}<h1>What the violations mean</h1><p class="lead">The city’s violation codes in plain English, and how often inspectors use them.</p>`,
    body: `<p>A <b>critical</b> violation is one that is more likely to make someone ill. Each violation adds points, and worse ones add more. The city publishes the total for a visit but not the points for each violation.</p>${sections[0]}${sections[1]}${ad()}${sections.slice(2).join('')}
${other.length ? `<section><h2>Less common rules</h2><p>In the city’s own words.</p><ul class="vio plain">${other.map((c) => `<li id="c${esc(c.c)}"><p>${esc(c.x)}</p><p class="small">City code ${esc(c.c)}</p></li>`).join('')}</ul></section>` : ''}`,
  }];
}

export function numbers(kit) {
  const { model: m, base, crumbs, bars, ad } = kit;
  const t = m.totals;
  const visits = m.visits30;
  const first = visits.filter((x) => x.v.t[1] === 'I');
  const firstA = first.length ? pct(first.filter((x) => x.s <= 13).length / first.length) : 0;
  const top = [...m.codeUse].map(([c, u]) => ({ c, n: u.n, i: m.codeInfo[c] })).filter((x) => x.i && x.i.k !== 'paper').sort((a, b) => b.n - a.n).slice(0, 12);
  const buckets = [[0, 6], [7, 13], [14, 20], [21, 27], [28, 40], [41, 999]].map(([a, b]) => ({ label: b === 999 ? '41 or more' : `${a} to ${b}`, value: m.places.filter((p) => p.k && p.k.s >= a && p.k.s <= b).length }));
  const share = (n) => Math.round((n / m.visitsYear) * 1000) / 10;
  return [{
    path: 'numbers/', og: 'record', art: orders(['A', 'B', 'C'].map((g) => [num(t.window[g]), `${g} in the window`, g])), title: 'NYC restaurant inspections in numbers',
    desc: `How New York City’s ${num(t.inspected)} inspected restaurants are doing: grades in windows, scores, the most common violations and pests, updated daily.`,
    hero: `${crumbs([])}<h1>The city’s kitchens in numbers</h1><p class="lead">${num(t.inspected)} restaurants, updated daily. Figures run through ${fmtDate(m.through)}.</p>`,
    body: `${facts([[num(t.window.A), 'have an A in the window'], [`${pct(t.inA)}%`, 'scored in the A range at the latest visit'], [`${firstA}%`, 'of first visits in the last 30 days earned an A'], [num(t.closed12), 'closed at least once in 12 months']])}
<div class="cols even"><section><h2>What’s in the windows</h2>${windowBars(kit, t)}</section>
<section><h2>Points at the latest visit</h2><p>0 to 13 is the A range, 14 to 27 is B, 28 and up is C.</p>${bars(buckets.map((x) => ({ ...x, text: num(x.value) })), { max: Math.max(...buckets.map((x) => x.value)) })}</section></div>${ad()}
<section><h2>Most common violations</h2><p>Share of ${num(m.visitsYear)} full inspections in the last 12 months that cited each one.</p>${bars(top.map((x) => ({ label: x.i.t, href: `${base}violations/#c${x.c}`, value: share(x.n) })), { max: share(top[0]?.n || 1) })}</section>
<section><h2>About these figures</h2><p>The city’s records only include restaurants that are still active, so places that shut for good drop out. Compare areas and cuisines with care: city inspectors visit restaurants with poor results more often.</p></section>`,
  }];
}
