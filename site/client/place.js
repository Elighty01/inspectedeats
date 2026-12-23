// Opens the record of a restaurant that has no ready-made page: /r/?id=50166415
import { placeView, placeMeta, fieldOf } from '../shared/place.mjs';
import { base, load, shardOf, trouble } from './find.js';
import { wireButtons, wireHistory } from './app.js';
import { wireShops } from './shop.js';

const hero = document.getElementById('hero');
const out = document.getElementById('out');
const id = Number(new URLSearchParams(location.search).get('id'));

const missing = () => {
  hero.innerHTML = '<h1>No record for this restaurant</h1><p class="lead">It isn’t on the city’s current list. It may have closed for good or changed owners.</p>';
  out.innerHTML = `<p><a class="btn" href="${base}search/">Search again</a></p>`;
};

if (!Number.isInteger(id) || id <= 0) missing();
else {
  try {
    const [shard, codes, site] = await Promise.all([load(shardOf(id)), load('data/codes.json'), load('data/site.json')]);
    const p = shard[id];
    if (!p) missing();
    else {
      const view = placeView(p, { base, codes, today: site.today, through: site.through, report: () => `<a href="${base}corrections/">Report a mistake</a>` });
      hero.innerHTML = view.hero;
      out.innerHTML = view.main;
      document.title = placeMeta(p, codes).title;
      document.body.className = `f-${fieldOf(p, site.today)}`;
      wireButtons(hero);
      wireShops(hero);
      wireHistory(out);
    }
  } catch (e) {
    if (e.status === 404) missing();
    else { hero.innerHTML = '<h1>Restaurant record</h1>'; out.innerHTML = trouble; }
  }
}
