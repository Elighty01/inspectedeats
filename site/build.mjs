// Writes the whole website into a folder of plain files.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { esc, num, fmtDate, addDays, BOROUGHS, searchWords, plural, pts, fmtSpan, inBorough, range } from './shared/format.mjs';
import { placeView, placeMeta, fieldOf } from './shared/place.mjs';
import { makeKit } from './layout.mjs';
import { compact, line } from '../bot/compact.mjs';
import { csv } from '../bot/csv.mjs';
import { stillCss } from './still.mjs';
import { TINY } from './tiny.mjs';
import * as lists from './pages/lists.mjs';
import * as areas from './pages/areas.mjs';
import * as info from './pages/info.mjs';
import { weekly } from './pages/weekly.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function build({ model, weeks, settings, siteUrl, outDir, zipNames, repo = '', log = console.log }) {
  siteUrl = siteUrl.replace(/\/*$/, '/');
  const { pathname: base, hostname } = new URL(siteUrl);
  // The free starter address is for trying things out. Search engines are told to wait for the real domain.
  const hidden = /\.github\.io$|\.pages\.dev$|^localhost$|^127\./.test(hostname) && process.env.SITE_INDEX !== '1';

  fs.rmSync(outDir, { recursive: true, force: true });
  const made = new Set();
  const write = (file, text) => {
    const f = path.join(outDir, file);
    const dir = path.dirname(f);
    if (!made.has(dir)) { fs.mkdirSync(dir, { recursive: true }); made.add(dir); }
    fs.writeFileSync(f, text);
  };

  // ---- Styles, scripts, pictures -----------------------------------------
  const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
  // A new picture gets a new address, so nobody sees an old one next to new styles
  const stills = Object.fromEntries(fs.readdirSync(path.join(HERE, 'static/3d')).map((f) => [`3d/${f}`, `3d/${f}?${hash(fs.readFileSync(path.join(HERE, 'static/3d', f)))}`]));
  const css = (fs.readdirSync(path.join(HERE, 'styles')).sort().map((f) => fs.readFileSync(path.join(HERE, 'styles', f), 'utf8')).join('\n') + stillCss())
    // Behind it stands a tiny one for the moment before it has arrived. The page itself brings that along: see site/layout.mjs
    .replace(/url\((3d\/([\w-]+?)(?:-2x)?\.webp)\)/g, (_, f, name) => `url(${stills[f]})${TINY[name] ? `,var(--${name},none)` : ''}`);
  const scripts = {};
  for (const dir of ['client', 'shared']) {
    for (const f of fs.readdirSync(path.join(HERE, dir))) {
      scripts[`${dir}/${f.replace(/\.mjs$/, '.js')}`] = fs.readFileSync(path.join(HERE, dir, f), 'utf8').replace(/(from\s+'[^']+)\.mjs'/g, "$1.js'");
    }
  }
  const jsHash = hash(Object.values(scripts).join('\n'));
  const assets = { css: `style-${hash(css)}.css`, app: `js-${jsHash}/client/app.js`, stills, version: `${jsHash}-${model.today.replace(/-/g, '')}` };
  for (const f of fs.readdirSync(path.join(HERE, 'client'))) assets[f.replace(/\.js$/, '')] ??= `js-${jsHash}/client/${f}`;
  write(assets.css, css.replace(/\/\*[^]*?\*\//g, '').replace(/\n\s*/g, '\n').trim() + '\n');
  for (const [f, text] of Object.entries(scripts)) write(`js-${jsHash}/${f}`, text);
  fs.cpSync(path.join(HERE, 'static'), outDir, { recursive: true });

  const kit = makeKit({ settings, base, siteUrl, assets, model, hidden, weeks, repo });

  // ---- Pages ---------------------------------------------------------------
  const pages = [
    ...lists.home(kit), ...lists.closures(kit), ...lists.pests(kit), ...lists.mismatched(kit), ...lists.scores(kit),
    ...areas.boroughs(kit), ...areas.zips(kit), ...areas.cuisines(kit), ...areas.chains(kit), ...areas.violations(kit), ...areas.numbers(kit),
    ...weekly(kit), ...info.tools(kit), ...info.guides(kit), ...info.about(kit), ...info.notFound(kit),
  ];
  for (const p of pages) write(p.file || `${p.path}index.html`, kit.layout(p));

  // ---- One page per restaurant ------------------------------------------------
  const codes = model.codeInfo;
  const shards = new Map();
  const report = () => `<a href="${base}corrections/">Report a mistake</a>`;
  let ready = 0;
  for (const p of model.places) {
    const rec = compact(p, zipNames);
    const s = p.id % 500;
    (shards.get(s) || shards.set(s, {}).get(s))[p.id] = rec;
    if (!p.page) continue;
    ready++;
    const { hero, main } = placeView(rec, { base, codes, today: model.today, through: model.through, report });
    const { title, desc } = placeMeta(rec, codes);
    const file = `r/${p.slug}-${p.id}/`;
    write(`${file}index.html`, kit.layout({
      path: file, title, desc, hero, index: p.indexed, field: fieldOf(rec, model.today),
      body: main.replace('<!--ad-->', kit.sponsor('restaurant') + kit.ad()),
      og: sharePicture(p),
      ld: [{
        '@type': 'FoodEstablishment', name: p.name, url: kit.url(file),
        address: { '@type': 'PostalAddress', streetAddress: p.addr, addressLocality: p.boro === 0 ? 'New York' : BOROUGHS[p.boro].name, addressRegion: 'NY', postalCode: p.zip, addressCountry: 'US' },
        ...(p.phone ? { telephone: `+1${p.phone}` } : {}), ...(p.cuisine ? { servesCuisine: p.cuisine } : {}),
        ...(p.at ? { geo: { '@type': 'GeoCoordinates', latitude: rec.g[0], longitude: rec.g[1] } } : {}),
      }, {
        '@type': 'BreadcrumbList', itemListElement: [['Home', ''], [BOROUGHS[p.boro].name, `${BOROUGHS[p.boro].slug}/`], ...(p.zipPage ? [[p.zip, `zip/${p.zip}/`]] : []), [p.name, file]].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: kit.url(u) })),
      }],
    }));
  }
  log(`Pages: ${pages.length} lists and guides, ${ready.toLocaleString('en-US')} restaurants`);

  // ---- Data used in the browser ------------------------------------------------
  const json = (file, data) => write(file, JSON.stringify(data));
  for (const [s, recs] of shards) json(`data/r/${s}.json`, recs);
  for (let s = 0; s < 500; s++) if (!shards.has(s)) json(`data/r/${s}.json`, {});
  json('data/codes.json', codes);
  json('data/site.json', { today: model.today, through: model.through, inspected: model.totals.inspected, window: model.totals.window, closures7: model.closures.filter((c) => c.d >= addDays(model.through, -6)).length });

  const index = new Map();
  for (const p of model.places) {
    const row = line(p);
    const words = searchWords(p.name);
    const long = words.filter((w) => w.length > 1);
    for (const k of new Set((long.length ? long : words).map((w) => (w.length > 1 ? w.slice(0, 2) : `${w}_`)))) (index.get(k) || index.set(k, []).get(k)).push(row);
  }
  for (const [k, rows] of index) json(`search/${k}.json`, rows);
  json('search/index.json', { keys: Object.fromEntries([...index].map(([k, r]) => [k, r.length])) });
  json('search/areas.json', [
    ...BOROUGHS.map((b) => [b.name, 'Borough', `${b.slug}/`]),
    ...model.zips.flatMap((z) => (z.names.length ? z.names : [z.zip]).map((n) => [n, `${z.zip}, ${BOROUGHS[z.boro].name}`, `zip/${z.zip}/`])),
    ...model.cuisines.map((c) => [c.name, 'Cuisine', `cuisine/${c.slug}/`]),
    ...model.chains.map((c) => [c.name, `Chain, ${c.list.length} locations`, `chain/${c.slug}/`]),
  ]);

  const cells = new Map();
  for (const p of model.places) {
    if (!p.at) continue;
    const k = `${Math.floor(p.at[0] / 0.02)}_${Math.floor(p.at[1] / 0.02)}`;
    (cells.get(k) || cells.set(k, []).get(k)).push([...line(p), Number(p.at[0].toFixed(5)), Number(p.at[1].toFixed(5))]);
  }
  for (const [k, rows] of cells) json(`geo/${k}.json`, rows);
  json('geo/index.json', { cells: [...cells.keys()] });

  // ---- Downloads and feeds --------------------------------------------------------
  const short = (list) => [...new Set(list.map((c) => codes[c].s))].join('; ');
  write('data/closures-90-days.csv', csv([
    ['closed_on', 'reopened_on', 'restaurant', 'address', 'borough', 'zip', 'cuisine', 'points', 'found', 'city_record', 'page'],
    ...model.closures.map((c) => [c.d, c.re, c.p.name, c.p.addr, BOROUGHS[c.p.boro].name, c.p.zip, c.p.cuisine, c.s, short(c.codes), c.p.id, kit.url(c.p.page ? `r/${c.p.slug}-${c.p.id}/` : `r/?id=${c.p.id}`)]),
  ]));

  const feed = (name, title, desc, items) => write(`feeds/${name}.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(title)} | ${esc(settings.name)}</title><link>${esc(siteUrl)}</link><description>${esc(desc)}</description><language>en-us</language><atom:link href="${esc(kit.url(`feeds/${name}.xml`))}" rel="self" type="application/rss+xml"/>
${items.map((x) => `<item><title>${esc(x.title)}</title><link>${esc(x.link)}</link><guid isPermaLink="false">${esc(x.id)}</guid><pubDate>${new Date(`${x.d}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(x.text)}</description></item>`).join('\n')}
</channel></rss>
`);
  const link = (p) => kit.url(p.page ? `r/${p.slug}-${p.id}/` : `r/?id=${p.id}`);
  const spot = (p) => `${p.addr}, ${BOROUGHS[p.boro].name}`;
  const shutItem = (c) => ({ title: `Closed: ${c.p.name}, ${BOROUGHS[c.p.boro].name}`, link: link(c.p), id: `closed-${c.p.id}-${c.d}`, d: c.d, text: `Ordered closed ${fmtDate(c.d)}. ${spot(c.p)}. Found: ${short(c.codes) || 'not listed'}.${c.re ? ` Reopened ${fmtDate(c.re)}.` : ''}` });
  feed('closures', 'NYC restaurant closures', 'Restaurants ordered closed by New York City health inspectors.', model.closures.slice(0, 80).map(shutItem));
  BOROUGHS.forEach((b, i) => feed(`closures-${b.slug}`, `Restaurant closures in ${inBorough(i)}`, `Restaurants ordered closed in ${inBorough(i)}.`, model.closures.filter((c) => c.p.boro === i).slice(0, 60).map(shutItem)));
  feed('pests', 'NYC restaurants cited for pests', 'Restaurants where inspectors recorded rats, mice, roaches or flies.', model.pests.slice(0, 80).map((x) => ({ title: `${x.kinds.join(', ').replace(/^./, (c) => c.toUpperCase())}: ${x.p.name}, ${BOROUGHS[x.p.boro].name}`, link: link(x.p), id: `pest-${x.p.id}-${x.d}`, d: x.d, text: `Inspected ${fmtDate(x.d)}. ${spot(x.p)}.${x.s != null ? ` Scored ${pts(x.s)}.` : ''}` })));
  feed('mismatched-grades', 'NYC restaurants with an A in the window and a C-range inspection', 'The card says A, but the latest visit scored 28 points or more.', model.stillA.filter((p) => p.win.g === 'A' && p.k.s >= 28).slice(0, 80).map((p) => ({ title: `${p.name}, ${BOROUGHS[p.boro].name}: A in the window, ${pts(p.k.s)} at the latest visit`, link: link(p), id: `gap-${p.id}-${p.k.d}`, d: p.k.d, text: `${spot(p)}. Inspected ${fmtDate(p.k.d)}. Found: ${short(p.k.v)}.` })));
  feed('weekly', 'Weekly NYC restaurant closure reports', 'One report a week on closures, high scores and pests.', weeks.slice(0, 20).map((w) => ({ title: `${plural(w.closures.length, 'restaurant')} ordered closed${w.soFar ? ' so far' : ''}, ${fmtSpan(w.from, w.to)}`, link: kit.url(`weekly/${w.to}/`), id: `week-${w.to}`, d: w.to, text: `${plural(w.closures.length, 'closure')} from ${num(w.visits)} full inspections${w.soFar ? ' published so far' : ''}.` })));

  // ---- For search engines and ad networks ---------------------------------------------
  const urls = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map(([u, d]) => `<url><loc>${esc(kit.url(u))}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  write('sitemap-pages.xml', urls(pages.filter((p) => p.index !== false).map((p) => [p.path])));
  write('sitemap-restaurants.xml', urls(model.places.filter((p) => p.indexed).map((p) => [`r/${p.slug}-${p.id}/`, p.lastDay])));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['pages', 'restaurants'].map((s) => `<sitemap><loc>${esc(kit.url(`sitemap-${s}.xml`))}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  write('robots.txt', `User-agent: *\nDisallow: ${base}search/?\nDisallow: ${base}r/?\n\nSitemap: ${kit.url('sitemap.xml')}\n`);
  const pub = /^ca-(pub-\d{10,})$/.exec(settings.ads.adsenseClient)?.[1];
  const adsTxt = [pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0` : '', settings.ads.adsTxt.trim()].filter(Boolean).join('\n');
  if (adsTxt) write('ads.txt', adsTxt + '\n');
  json('site.webmanifest', { name: settings.name, short_name: settings.name, start_url: base, scope: base, display: 'standalone', background_color: '#ffffff', theme_color: '#0b4f3e', icons: [192, 512].map((n) => ({ src: `${base}img/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) });
  write('.nojekyll', '');

  const files = countFiles(outDir);
  log(`Files: ${files.toLocaleString('en-US')}${hidden ? ' (hidden from search engines until a real domain is connected)' : ''}`);
  return { files, pages: pages.length, ready, hidden, base, kit };
}

/** The preview picture must be true for this restaurant, or say nothing about it. */
function sharePicture(p) {
  const g = p.win.g;
  if (g === 'X') return 'closed';
  if (g === 'P') return 'pending';
  if (p.k && range(p.k.s) === g) return g;
  return g === 'A' && p.k?.s >= 28 ? 'gap' : 'record';
}

function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1;
  return n;
}
