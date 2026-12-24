// Draws one restaurant's record. The nightly build uses it to make the pages,
// and the browser uses the same code for restaurants opened from search.
//
// Record format (short keys keep the data files small):
//  i id, n name, u slug, b borough, a address, z zip, zn neighborhood, when the ZIP has only one, zp zip has a page,
//  p phone, c cuisine, cs cuisine page, ch [chain, page], g [lat, lng],
//  w [window grade, date, points], x [closed on, reopened on], gp card and kitchen disagree,
//  k [date, type, points, critical count], q [better than % in zip, in city],
//  h visits, newest first: [date, type, points, grade, action, codes]
//  r repeat problems: [code, times, bits], nb nearby, pg has a ready-made page

import { esc, time, fmtDate, range, pts, plural, list, lower, phone, placeUrl, BOROUGHS, toDay, isOld } from './format.mjs';
import { storefront, stairs } from './shop.mjs';
import { spotOf } from './spots.mjs';

export const WINDOW = {
  A: 'Grade A', B: 'Grade B', C: 'Grade C',
  P: 'Grade pending', N: 'Not graded yet', X: 'Closed by order',
};

const STAGE = { I: 'First visit', R: 'Return visit', O: 'Reopening check', M: 'Follow-up check', N: 'Follow-up check', L: 'Follow-up check' };
const PROGRAM = { Q: 'Pre-opening check', T: 'Joint city agency visit', A: 'Signs and paperwork check', S: 'Smoking rules check', F: 'Trans fat check', L: 'Calorie posting check', N: 'Salt warning check' };
export const visitName = (t) => PROGRAM[t[0]] || STAGE[t[1]] || 'Inspection';
const isRoutine = (t) => 'CPX'.includes(t[0]);
const isFull = (h) => isRoutine(h[1]) && (h[1][1] === 'I' || h[1][1] === 'R') && h[2] != null;

/** Small letter tile used in lists. */
export function tile(g) {
  const label = WINDOW[g];
  const text = g === 'P' ? 'Pending' : g === 'N' ? 'None' : g === 'X' ? 'Closed' : g;
  return `<span class="tile t-${g}" title="${label} in the window">${text}</span>`;
}
/** Small points chip used in lists. */
export const chip = (s) => (s == null ? '<span class="chip">No score</span>' : `<span class="chip r-${range(s)}">${pts(s)}</span>`);

/** Explains the two marks at the end of each line in a list. */
export const KEY = `<p class="key">${tile('A')} the card in the window ${chip(28)} the latest inspection, fewer is better</p>`;

/** The colour the page stands on: how the latest inspection went, or grey when that is old news. */
export function fieldOf(p, today) {
  if (p.w[0] === 'X') return 'rose';
  if (!p.k || (p.gp && isOld(p.k[0], today))) return 'stone';
  return { A: 'mint', B: 'amber', C: 'coral' }[range(p.k[2])];
}

/** The whole story in one line. */
export function verdict(p, today) {
  const { w: [g, since, score], k, x } = p;
  if (g === 'X') return `Ordered closed on ${fmtDate(since)}.`;
  if (p.gp && isOld(k[0], today)) return `The last inspection on record is from ${fmtDate(k[0]).replace(/ \d+,/, '')}.`;
  if (p.gp) return `The card says ${g}. The latest inspection was in the ${range(k[2])} range.`;
  if (g === 'P') return score == null && x ? 'Open again after a closure, with the grade pending.' : k ? `Grade pending, after ${pts(k[2])} at the latest inspection.` : 'The grade is pending.';
  if (g === 'N') return k ? `No grade yet. The latest inspection gave ${pts(k[2])}.` : 'No full inspection yet.';
  if (k?.[2] === 0) return 'A perfect latest inspection: 0 points.';
  if (k && range(k[2]) === g) return `The card says ${g}, and the latest inspection agrees.`;
  return k ? `The card says ${g}. The latest inspection gave ${pts(k[2])}.` : `The card says ${g}.`;
}

/** The same for a line from the search, which knows less: for the words under the shop on the front page. */
export function glance([, , , , , , g, s, day]) {
  const card = { P: 'the grade is pending', N: 'there is no grade yet', X: 'the city has ordered it closed' }[g] || `the card says ${g}`;
  if (s == null) return g === 'N' ? 'It has not had a full inspection yet, so there is no grade.' : `${card[0].toUpperCase()}${card.slice(1)}.`;
  return `<b>${s}</b> ${s === 1 ? 'point' : 'points'} at its latest inspection, on ${fmtDate(day, true)}. That is in the ${range(s)} range, ${'ABC'.includes(g) && g !== range(s) ? 'but' : 'and'} ${card}.`;
}

/** One plain sentence or two on why the card says what it says, and a warning when the record is old. */
export function explain(p, today) {
  const { w, k } = p;
  // The city normally comes back within about a year. After a year and a half, say so.
  const late = k && w[0] !== 'X' && !p.gp && toDay(today) - toDay(k[0]) > 540;
  return `${why(p, today)}${late ? ` The city has no full inspection on record since ${fmtDate(k[0])}, so this may be out of date.` : ''}`;
}

function why(p, today) {
  const { w, k, x } = p;
  const g = w[0];
  if (g === 'X') {
    const old = toDay(today) - toDay(w[1]) > 60;
    return `The Health Department ordered this restaurant closed on ${fmtDate(w[1])}. City records don’t show a reopening yet.${old ? ' That was a while ago, so it may have reopened or shut for good. Call before you go.' : ''}`;
  }
  if (g === 'P') {
    if (w[2] == null && x) return `The city ordered this restaurant closed on ${fmtDate(x[0])} and let it reopen on ${fmtDate(x[1])}. “Grade Pending” stays up until a later visit sets the grade.`;
    if (p.h.some((h) => h[0] === w[1] && h[1][1] === 'O' && 'PZ'.includes(h[3] || '-'))) return `The city let this restaurant reopen on ${fmtDate(w[1])}. “Grade Pending” stays up until a later visit sets the grade.`;
    return `${w[2] == null ? 'The grade from its return visit isn’t settled yet.' : `On its return visit this restaurant scored ${pts(w[2])}, which is in the ${range(w[2])} range.`} The owner can post “Grade Pending” until a hearing settles the grade.`;
  }
  if (g === 'N') {
    if (!k) return 'This restaurant has not had a full kitchen inspection yet, so there is nothing to grade.';
    if (k[1][1] === 'I' && k[2] >= 14) return `This restaurant has no letter grade yet. Its latest visit scored ${pts(k[2])}, and a first visit that scores 14 or more isn’t graded. The city comes back unannounced, and that visit sets the grade.`;
    return `This restaurant has no letter grade yet. Its latest visit scored ${pts(k[2])}, which is in the ${range(k[2])} range, but the city’s records don’t show a grade for it.`;
  }
  if (p.gp) {
    if (isOld(k[0], today)) return `The last inspection on record scored in the ${range(k[2])} range, but the card stayed ${g === 'A' ? 'an A' : `a ${g}`} because it was a first visit. That was on ${fmtDate(k[0])}, and the city’s records show no visit since. Both the card and the kitchen may have changed.`;
    if (k[1][1] === 'I') return `The card still says ${g} because the latest visit was a first visit. A first visit that scores 14 or more doesn’t change the card. The city comes back unannounced, and that return visit sets the new grade.`;
    return `The latest visit scored in the ${range(k[2])} range, but the city’s records don’t show a new grade for it yet.`;
  }
  if (k && k[0] === w[1]) {
    if (range(k[2]) !== g) return `The city’s records give this restaurant ${g === 'A' ? 'an A' : `a ${g}`} for its latest visit, though ${pts(k[2])} is in the ${range(k[2])} range. The city can change points or a grade after a hearing.`;
    const span = { A: '0 to 13', B: '14 to 27', C: '28 or more' }[g];
    return `The card matches the latest inspection. ${pts(k[2])[0].toUpperCase() + pts(k[2]).slice(1)} is in the ${range(k[2])} range (${span}). Fewer points is better.`;
  }
  return `The city gave this grade on ${fmtDate(w[1])}. Fewer points is better: 0 to 13 is an A, 14 to 27 is a B, and 28 or more is a C.`;
}

const icon = (base, name) => `<svg class="icon" aria-hidden="true"><use href="${base}img/icons.svg#${name}"/></svg>`;
const violation = (c, info, base, i) => `<li class="${info.crit ? 'crit' : ''}" id="f${i + 1}">${icon(base, `k-${info.k || 'paper'}`)}<h3>${esc(info.t)}</h3><p>${esc(info.x)}</p><p class="small">${info.crit ? '<b>Critical violation.</b> ' : ''}City code ${c === info.c ? `<a href="${base}violations/#c${esc(c)}">${esc(c)}</a>` : esc(info.c)}</p></li>`;

/** The points over the years, as columns. Each one leads to that visit in the list below. */
function history(p) {
  const full = p.h.map((h, i) => ({ h, i })).filter(({ h }) => isFull(h)).slice(0, 10).reverse();
  if (full.length < 2) return '';
  const top = Math.max(40, ...full.map(({ h }) => h[2]));
  const at = (n) => `${((n / top) * 100).toFixed(1)}%`;
  const bars = full.map(({ h, i }) => {
    const shut = h[4] === 'X' || h[4] === 'Y';
    const [y, m] = h[0].split('-');
    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
    return `<li><a class="bar r-${range(h[2])}${shut ? ' shut' : ''}" href="#v${i}" style="height:max(3px,${at(h[2])})" aria-label="${fmtDate(h[0])}: ${pts(h[2])}${shut ? ', ordered closed' : ''}"><b>${h[2]}</b></a><span class="when" aria-hidden="true">${mon}<br>${y}</span></li>`;
  }).join('');
  return `<figure class="hist"><div class="plot"><span class="band" style="bottom:${at(13.5)}" aria-hidden="true">A up to 13</span><span class="band" style="bottom:${at(27.5)}" aria-hidden="true">B up to 27</span><ol>${bars}</ol></div>
<figcaption>Points at each full inspection, oldest to newest. Lower is better. Press a column to see that visit.</figcaption></figure>`;
}

function visits(p, codes) {
  return `<div class="visits">${p.h.map((h, i) => {
    const [d, t, s, g, a, vs] = h;
    const tag = a === 'X' || a === 'Y' ? '<span class="tile t-X">Closed</span>'
      : a === 'O' ? '<span class="note">Allowed to reopen</span>'
      : 'ABC'.includes(g || '-') ? `<span class="tile t-${g}">${g}</span>`
      : g === 'P' || g === 'Z' ? '<span class="tile t-P">Pending</span>' : '';
    const head = `<span class="d">${time(d)}</span><span class="n">${visitName(t)}</span>${s != null && isRoutine(t) ? chip(s) : '<span></span>'}${tag || '<span></span>'}`;
    if (!vs.length) return `<div class="visit" id="v${i}"><p>${head}</p></div>`;
    return `<details class="visit" id="v${i}"><summary>${head}</summary><ul>${vs.map((c) => { const v = codes[c] || {}; return `<li>${esc(v.t || `Code ${c}`)}${v.crit ? ' <span class="note">critical</span>' : ''}</li>`; }).join('')}</ul></details>`;
  }).join('')}</div>`;
}

/** The name over the page. Long ones are set smaller, and may break after a slash. */
const heading = (n) => `<h1${n.length > 60 ? ' class="longest"' : n.length > 32 ? ' class="long"' : ''}>${esc(n).replace(/\/(?=\S)/g, '/<wbr>')}</h1>`;

/** What the score means: where it stands on the city's scale, and against other restaurants. */
function meter(p, area) {
  const { k, q } = p;
  if (!k) return '';
  const cmp = !q ? '' : q[1] <= 1 ? ' Nearly every restaurant in the city did better at its latest inspection.'
    : ` At its latest inspection this place did better than ${q[1]}% of the city’s restaurants${q[0] != null ? ` and ${q[0]}% of those in ${area ? `${area} (${p.z})` : `ZIP code ${p.z}`}` : ''}.`;
  return `<section class="meter"><h2>What ${pts(k[2])} means</h2>${stairs(k[2])}<p>Inspectors add points for every violation, so fewer is better.${cmp}</p></section>`;
}

/**
 * The whole record.
 * @returns {{hero: string, main: string}}
 */
export function placeView(p, { base, codes, today, through, report }) {
  const boro = BOROUGHS[p.b];
  const { w, k } = p;
  const kv = k ? p.h.find((h) => h[0] === k[0] && h[1] === k[1]) : null;
  const vs = kv ? kv[5] : [];
  const info = (c) => codes[c] || { c, t: `Code ${c}`, s: `Code ${c}`, x: '', crit: false };
  const crit = vs.filter((c) => info(c).crit);
  const rest = vs.filter((c) => !info(c).crit);
  const ordered = [...crit, ...rest];
  const area = p.zn || '';

  const shutThen = kv && (kv[4] === 'X' || kv[4] === 'Y');
  const later = k ? p.h.filter((h) => h[0] > k[0] && (h[4] === 'O' || h[4] === 'Y')) : [];
  const found = k ? `<section class="found"><h2>What the inspector found on ${fmtDate(k[0])}</h2>
<p>${vs.length ? `${plural(vs.length, 'violation')}, ${crit.length ? `${crit.length === vs.length ? 'all' : crit.length} critical` : 'none critical'}, for a total of ${pts(k[2])}.` : k[2] ? 'The city’s record gives the points, but not what they were for.' : 'No violations were recorded.'}${shutThen ? ' The restaurant was ordered closed that day.' : ''}${later.length && later[0][4] === 'O' ? ` It was allowed to reopen on ${fmtDate(later[0][0])}.` : ''}</p>
${ordered.length ? `<ul class="vio">${ordered.map((c, i) => violation(c, info(c), base, i)).join('')}</ul>` : ''}
<p class="small">The kitchen in the picture is a drawing, the same for every restaurant. Only the pins, the card and the points are from this record.</p></section>` : '';

  const crumbs = `<nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Home</a> <a href="${base}${boro.slug}/">${boro.name}</a>${p.zp ? ` <a href="${base}zip/${p.z}/">${esc(area || 'ZIP')} ${p.z}</a>` : ''}</nav>`;
  const g = w[0];
  const card = 'ABC'.includes(g) ? `Grade ${g}` : g === 'X' ? 'Ordered closed' : WINDOW[g];
  const hero = `${crumbs}
<div class="place-top"><div class="say">
${heading(p.n)}
<p class="where">${p.a ? `${esc(p.a)}, ` : ''}${boro.name}${p.z ? ` ${p.z}` : ''}${p.c ? `<br>${esc(p.c)}` : ''}</p>
<p class="verdict">${verdict(p, today)}</p>
</div><div class="scenebox">${storefront({ base, sign: p.n, g, points: k ? k[2] : null, r: k ? range(k[2]) : '', pins: ordered.map((c, i) => ({ spot: spotOf(info(c)), t: info(c).t, k: info(c).k || 'paper', crit: info(c).crit, href: `#f${i + 1}` })), none: !k ? 'No full inspection on record yet' : k[2] ? 'The city’s record lists no details' : '' })}</div><div class="more-say"><div class="facts2"><div><strong>In the window</strong><p>${card}${w[1] ? `${g === 'X' ? '' : ' since'} ${fmtDate(w[1], true)}` : ''}</p></div><div><strong>In the kitchen</strong><p>${k ? `${pts(k[2])}, inspected ${fmtDate(k[0], true)}` : 'Waiting for a first full inspection'}</p></div></div>
<p class="why">${explain(p, today)}</p>
<p class="acts"><button type="button" class="btn" data-watch="${p.i}" data-d="${p.h[0]?.[0] || ''}" data-name="${esc(p.n)}">${icon(base, 'saved')}<span>Add to watchlist</span></button> <button type="button" class="btn plain" data-share>${icon(base, 'share')}<span>Share</span></button></p>
</div>${found}</div>`;

  const repeats = p.r?.length ? `<section><h2>Problems that keep coming back</h2><ul class="reps">${p.r.map(([c, n, bits]) => `<li><span>${esc(info(c).t)}</span><span class="bits" aria-hidden="true">${[...bits].map((b) => `<i${b === '1' ? ' class="on"' : ''}></i>`).join('')}</span><span class="small">${n} of the last ${bits.length} visits</span></li>`).join('')}</ul></section>` : '';

  const near = p.nb?.length ? `<section><h2>Close by, with a good recent visit</h2><ul class="near">${p.nb.map(([i, n, u, a, s, m]) => `<li><a href="${placeUrl(base, i, u, 1)}">${esc(n)}</a><span class="small">${esc(a)}, ${Math.max(1, Math.round(m / 80))} min walk</span><span>${tile('A')} ${chip(s)}</span></li>`).join('')}</ul></section>` : '';

  const map = encodeURIComponent(`${p.n}, ${p.a}, ${boro.name}, NY ${p.z || ''}`);
  const facts = `<section><h2>Details</h2><dl class="facts">
${p.p ? `<dt>Phone</dt><dd><a href="tel:+1${p.p}">${phone(p.p)}</a></dd>` : ''}
<dt>Map</dt><dd><a href="https://www.google.com/maps/search/?api=1&amp;query=${map}" rel="noopener">Open in Google Maps</a></dd>
${p.c ? `<dt>Cuisine</dt><dd>${p.cs ? `<a href="${base}cuisine/${p.cs}/">${esc(p.c)}</a>` : esc(p.c)}</dd>` : ''}
${p.ch ? `<dt>Chain</dt><dd><a href="${base}chain/${p.ch[1]}/">All ${esc(p.ch[0])} locations</a></dd>` : ''}
<dt>City record</dt><dd><a href="https://data.cityofnewyork.us/resource/43nn-pn8j.json?camis=${p.i}" rel="noopener">Number ${p.i}</a></dd></dl></section>`;

  const main = `<div class="cols"><div>
${meter(p, esc(area))}<!--ad-->
<section><h2>Inspection history</h2>${history(p)}${visits(p, codes)}</section>
</div><div class="side">${repeats}${near}${facts}
<p class="small src">From New York City Health Department records with inspections through ${fmtDate(through, true)}. Conditions can change after a visit. ${report(p)}</p></div></div>`;
  return { hero, main };
}

/** Title and description for search engines and shared links. */
export function placeMeta(p, codes) {
  const { w, k } = p;
  const boro = BOROUGHS[p.b].name;
  const vs = k ? p.h.find((h) => h[0] === k[0] && h[1] === k[1])[5] : [];
  const top = vs.slice(0, 3).map((c) => lower(codes[c]?.s || ''));
  const title = `${p.n} health inspection, ${boro}: ${w[0] === 'X' ? 'closed by order' : k ? `${pts(k[2])}, ${WINDOW[w[0]].toLowerCase().replace(/grade ([abc])$/, (_, l) => 'grade ' + l.toUpperCase())}` : WINDOW[w[0]].toLowerCase()}`;
  const desc = k
    ? `${p.n}, ${p.a ? `${p.a}, ` : ''}${boro}. Latest inspection ${fmtDate(k[0], true)}: ${pts(k[2])}${top.length ? `, including ${list(top)}` : k[2] ? '' : ', no violations'}. See the full history and what the window grade means.`
    : `${p.n}, ${p.a ? `${p.a}, ` : ''}${boro}. New York City inspection record and grade status.`;
  return { title, desc };
}
