import { esc, fmtDate, pts, placeUrl, BOROUGHS } from '../shared/format.mjs';
import { tile, chip } from '../shared/place.mjs';
import { base, load, shardOf, trouble } from './find.js';
import { saved, store } from './saved.js';

const out = document.getElementById('out');

async function draw() {
  const list = saved();
  if (!list.length) {
    out.innerHTML = `<h2>Nothing saved yet</h2><p>Find a restaurant and press “Add to watchlist”. It will show up here, and you’ll see when the city inspects it again.</p><p><a class="btn" href="${base}search/">Find a restaurant</a></p>`;
    return;
  }
  try {
    const recs = await Promise.all(list.map((x) => load(shardOf(x.i)).then((s) => s[x.i])));
    const rows = list.map((x, j) => {
      const p = recs[j];
      if (!p) return `<li><span class="who"><b>${esc(x.n)}</b><span class="small">No longer on the city’s list. It may have closed for good.</span></span><span class="end"><button class="x" data-x="${x.i}" type="button">Remove</button></span></li>`;
      const latest = p.h[0][0];
      const isNew = x.d && latest > x.d;
      return `<li><span class="who"><a href="${placeUrl(base, p.i, p.u, p.pg)}">${esc(p.n)}</a>${isNew ? '<span class="new">New inspection</span>' : ''}<span class="small">${esc(p.a)}, ${BOROUGHS[p.b].name}</span></span><span class="why">${p.k ? `${pts(p.k[2])} on ${fmtDate(p.k[0], true)}` : 'No full inspection yet'}</span><span class="end">${tile(p.w[0])}${chip(p.k ? p.k[2] : null)} <button class="x" data-x="${x.i}" type="button" aria-label="Remove ${esc(p.n)}">Remove</button></span></li>`;
    });
    out.innerHTML = `<ul class="rows watch">${rows.join('')}</ul><p class="small">Saved on this device only.</p>`;
    // Remember what has been shown, so "New inspection" marks only what is new next time.
    store(list.map((x, j) => ({ ...x, d: recs[j]?.h[0][0] || x.d })));
  } catch { out.innerHTML = trouble; }
}
out.addEventListener('click', (e) => {
  const b = e.target.closest('[data-x]');
  if (!b) return;
  store(saved().filter((x) => x.i !== Number(b.dataset.x)));
  draw();
});
draw();
