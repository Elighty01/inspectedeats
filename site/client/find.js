// Loads data files and searches them in the browser.
import { searchWords, placeUrl, BOROUGHS, esc } from '../shared/format.mjs';
import { tile, chip } from '../shared/place.mjs';

const root = document.documentElement.dataset;
export const base = root.base;

const files = new Map();
/** Fetches a data file once per page view. */
export function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(`${base}${path}?v=${root.v}`).then((r) => {
      if (!r.ok) throw Object.assign(new Error(`${path}: ${r.status}`), { status: r.status });
      return r.json();
    }).catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}

export const shardOf = (id) => `data/r/${Number(id) % 500}.json`;

const keyOf = (w) => (w.length > 1 ? w.slice(0, 2) : `${w}_`);

/** Each query word must begin one of the words in the text. */
const matches = (query, words) => query.every((q) => words.some((w) => w.startsWith(q)));

export async function findPlaces(text, limit = 60) {
  let query = searchWords(text);
  const { keys } = await load('search/index.json');
  let loose = false;
  while (query.length) {
    const order = [...new Set(query.map(keyOf))].filter((k) => keys[k]).sort((a, b) => keys[a] - keys[b]);
    for (const k of order.slice(0, 3)) {
      const list = await load(`search/${k}.json`);
      const phrase = query.join(' ');
      const hits = [];
      for (const p of list) {
        const name = searchWords(p[1]);
        const inName = query.filter((q) => name.some((w) => w.startsWith(q))).length;
        if (!inName) continue;
        const all = [...name, ...searchWords(p[3]), p[4], ...searchWords(BOROUGHS[p[5]].name)];
        if (!matches(query, all)) continue;
        const full = name.join(' ');
        hits.push([(full === phrase ? 100 : full.startsWith(phrase) ? 50 : 0) + inName * 5 - name.length * 0.1, p]);
      }
      if (hits.length) {
        hits.sort((a, b) => b[0] - a[0] || (a[1][8] < b[1][8] ? 1 : -1));
        return { places: hits.slice(0, limit).map((h) => h[1]), total: hits.length, loose };
      }
    }
    if (query.length === 1) break;
    query = query.slice(0, -1); // nothing matched every word: try without the last one
    loose = true;
  }
  return { places: [], total: 0, loose: false };
}

export async function findAreas(text, limit = 3) {
  const query = searchWords(text);
  if (!query.length) return [];
  const areas = await load('search/areas.json');
  const phrase = query.join(' ');
  return areas
    .map((a) => ({ a, words: searchWords(`${a[0]} ${a[1]}`) }))
    .filter(({ words }) => matches(query, words))
    .map(({ a, words }) => ({ a, r: (words.join(' ').startsWith(phrase) ? 10 : 0) - words.length * 0.1 }))
    .sort((x, y) => y.r - x.r)
    .slice(0, limit)
    .map((x) => x.a);
}

export const lineUrl = (p) => placeUrl(base, p[0], p[2], p[9]);
export const lineWhere = (p) => `${p[3] ? `${esc(p[3])}, ` : ''}${BOROUGHS[p[5]].name}${p[4] ? ` ${p[4]}` : ''}`;
export const lineHtml = (p, extra = '') => `<li><a href="${lineUrl(p)}">${esc(p[1])}</a><span class="small">${extra}${lineWhere(p)}</span><span class="end">${tile(p[6])}${chip(p[7])}</span></li>`;

export const trouble = '<p><b>The records didn’t load.</b> Check your connection and try again.</p>';
