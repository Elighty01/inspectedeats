// Weekly reports, written by the bot from the permanent weekly records.
import { esc, num, plural, fmtDate, fmtSpan, time, list as join, inBorough, BOROUGHS, pts } from '../shared/format.mjs';
import { chip, tile } from '../shared/place.mjs';
import { corner, orders } from './art.mjs';

const change = (now, before, what) => {
  if (before == null || (!now && !before)) return '';
  const d = now - before;
  return d === 0 ? `, the same as the week before` : `, ${num(Math.abs(d))} ${d > 0 ? 'more' : 'fewer'} ${what}than the week before`;
};

export function weekly(kit) {
  const { weeks, model: m, base, crumbs, bars, said, ad, href } = kit;
  if (!weeks.length) return [];
  const live = new Map(m.places.map((p) => [p.id, p]));
  const row = (x, end) => {
    const p = live.get(x.id);
    return `<li><span class="d">${time(x.d)}</span><span class="who">${p ? `<a href="${href(p)}">${esc(p.name)}</a>` : esc(x.name)}<span class="small">${esc(x.addr)}, ${BOROUGHS[x.boro].name}</span></span><span class="why">${said(x.found)}</span><span class="end">${end}</span></li>`;
  };
  const pages = weeks.map((w, i) => {
    const prev = weeks[i + 1];
    const next = weeks[i - 1];
    const span = fmtSpan(w.from, w.to);
    const reopened = w.closures.filter((c) => c.re).length;
    const [most, second] = BOROUGHS.map((b, j) => ({ j, n: w.closures.filter((c) => c.boro === j).length })).sort((a, b) => b.n - a.n);
    const title = `${plural(w.closures.length, 'restaurant')} ordered closed${w.soFar ? ' so far' : ''}`;
    const where = w.closures.length === 1 ? `The restaurant is in ${inBorough(most.j)}${reopened ? ' and has reopened since' : ''}. `
      : `${most.n > second.n ? `${inBorough(most.j)[0].toUpperCase() + inBorough(most.j).slice(1)} ${w.soFar ? 'has the most closures so far' : 'had the most closures'}, with ${num(most.n)}. ` : ''}${reopened ? `${num(reopened)} of the closed restaurants ${reopened === 1 ? 'has' : 'have'} reopened since. ` : ''}`;
    const pestTotal = Object.entries(w.pests).filter(([, n]) => n).map(([k, n]) => `${k} at ${num(n)}`);
    const worst = w.top[0];
    return {
      path: `weekly/${w.to}/`, og: 'closed', field: 'rose', art: corner(w.closures.map((c) => [live.get(c.id)?.name || c.name, !c.re])), title: `NYC restaurant closures and inspections, ${span}`,
      desc: `${plural(w.closures.length, 'New York City restaurant')} ordered closed from ${span}. The list, the reasons, the highest scores and where inspectors found pests.`,
      hero: `${crumbs([['Weekly reports', 'weekly/']])}<h1>${title} <span class="dates">${span}</span></h1><p class="lead">${w.soFar
        ? `The city has published ${num(w.visits)} full kitchen inspections and ${plural(w.closures.length, 'closure')} from this week so far. It takes about a week to publish them all, so these numbers can still go up.`
        : `City inspectors made ${num(w.visits)} full kitchen inspections and shut ${plural(w.closures.length, 'restaurant')}${change(w.closures.length, prev?.closures.length, '')}.`}</p>`,
      body: `<div class="prose"><p>${where}${w.first ? `Of ${num(w.first)} first visits, ${Math.round((w.firstA / w.first) * 100)}% earned an A on the spot. ` : ''}${pestTotal.length ? `Inspectors recorded ${join(pestTotal)} restaurants.` : ''}</p>${worst ? `<p>The highest score ${w.soFar ? 'so far' : 'of the week'} was ${pts(worst.s)}, at ${live.get(worst.id) ? `<a href="${href(live.get(worst.id))}">${esc(worst.name)}</a>` : esc(worst.name)} in ${inBorough(worst.boro)}. Anything from 28 points up is in the C range.</p>` : ''}</div>
<section><h2>Every closure</h2>${w.closures.length ? `<ul class="rows">${w.closures.map((c) => row(c, c.re ? `<span class="note">Reopened ${time(c.re)}</span>` : tile('X'))).join('')}</ul>` : '<p>None this week.</p>'}</section>${ad()}
<section><h2>Highest scores</h2><ul class="rows">${w.top.map((x) => row(x, chip(x.s))).join('')}</ul></section>
<section><h2>Pests</h2><p>Restaurants where an inspector recorded each one.</p>${bars(Object.entries(w.pests).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: k[0].toUpperCase() + k.slice(1), value: n, text: num(n) })), { max: Math.max(1, ...Object.values(w.pests)) })}</section>
<p class="tags">${prev ? `<a href="${base}weekly/${prev.to}/">Week before</a>` : ''}${next ? `<a href="${base}weekly/${next.to}/">Week after</a>` : ''}<a href="${base}weekly/">All weekly reports</a></p>`,
      ld: { '@type': 'NewsArticle', headline: `NYC: ${title}, ${span}`, datePublished: w.to, author: { '@type': 'Organization', name: kit.settings.name, url: kit.url('') }, publisher: { '@type': 'Organization', name: kit.settings.name }, mainEntityOfPage: kit.url(`weekly/${w.to}/`) },
    };
  });
  const index = {
    path: 'weekly/', og: 'closed', art: orders(weeks.map((w) => [num(w.closures.length), `closed${w.soFar ? ' so far' : ''}, ${fmtSpan(w.from, w.to).replace(/, \d{4}$/, '')}`, ''])), title: 'Weekly NYC restaurant closure reports',
    desc: 'Every week’s New York City restaurant closures, highest inspection scores and pest findings, with links to each restaurant.',
    hero: `${crumbs([])}<h1>Weekly reports</h1><p class="lead">Who was closed, who scored worst and what turned up, one page a week. New reports come out on Thursdays, and are updated while the city publishes the last inspections.</p>`,
    body: `<ul class="rows weeks">${weeks.map((w) => `<li><span class="who"><a href="${base}weekly/${w.to}/">${fmtSpan(w.from, w.to)}</a></span><span class="why">${plural(w.closures.length, 'closure')} from ${num(w.visits)} full inspections${w.soFar ? ' so far' : ''}</span></li>`).join('')}</ul><p class="small">Latest week ends ${fmtDate(weeks[0].to)}.</p>`,
  };
  return [index, ...pages];
}
