// Small helpers used both when the pages are built and in the visitor's browser.

const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c]);

export const BOROUGHS = [
  { name: 'Manhattan', slug: 'manhattan' },
  { name: 'Bronx', slug: 'bronx', the: 'the Bronx' },
  { name: 'Brooklyn', slug: 'brooklyn' },
  { name: 'Queens', slug: 'queens' },
  { name: 'Staten Island', slug: 'staten-island' },
];
export const inBorough = (b) => BOROUGHS[b]?.the || BOROUGHS[b]?.name || 'New York City';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** '2026-12-02' -> 'December 2, 2026', or 'Dec 2, 2026' when short. */
export function fmtDate(iso, short = false) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const name = MONTHS[m - 1];
  return `${short && name.length > 4 ? name.slice(0, 3) : name} ${d}, ${y}`;
}
/** 'Dec 2' */
export function fmtDay(iso) {
  const [, m, d] = iso.split('-').map(Number);
  const name = MONTHS[m - 1];
  return `${name.length > 4 ? name.slice(0, 3) : name} ${d}`;
}
/** 'Dec 13 to 19, 2026' or 'Nov 28 to Dec 4, 2026' */
export function fmtSpan(a, b) {
  const [ya, ma] = a.split('-');
  const [yb, mb, db] = b.split('-');
  if (ya !== yb) return `${fmtDate(a, true)} to ${fmtDate(b, true)}`;
  return `${fmtDay(a)} to ${ma === mb ? Number(db) : fmtDay(b)}, ${yb}`;
}
export const time = (iso, short = true) => `<time datetime="${esc(iso)}">${fmtDate(iso, short)}</time>`;

export const num = (n) => Number(n).toLocaleString('en-US');
export const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;

export const DAY = 86400000;
export const toDay = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
export const fromDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (iso, n) => fromDay(toDay(iso) + n);

/** A length of time the way people say it: 97 -> 'about 3 months', 33 -> 'about 5 weeks'. */
export function roughly(days) {
  const n = days < 60 ? Math.max(1, Math.round(days / 7)) : Math.round(days / 30.4);
  return `about ${n} ${days < 60 ? 'week' : 'month'}${n === 1 ? '' : 's'}`;
}

/**
 * How old an inspection can be before the site stops calling it current. The city
 * plans at least one round a year, so after this long a visit is probably missing.
 */
export const OLD = 365;
export const isOld = (iso, today) => toDay(today) - toDay(iso) > OLD;

/** The city's scale: 0-13 points is A range, 14-27 is B range, 28 and up is C range. */
export const range = (score) => (score == null ? '' : score <= 13 ? 'A' : score <= 27 ? 'B' : 'C');

export const pts = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;

/** Joins words the way people write them: 'a, b and c'. */
export function list(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
export const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export const phone = (p) => (/^\d{10}$/.test(p || '') ? `(${p.slice(0, 3)}) ${p.slice(3, 6)}-${p.slice(6)}` : '');

/** Address of a restaurant page. Restaurants without a ready-made page open from /r/?id= */
export const placeUrl = (base, id, slug, hasPage) => (hasPage ? `${base}r/${slug}-${id}/` : `${base}r/?id=${id}`);

/** Turns text into plain search words: 'Joe’s Pizza, W. 4th St' -> 'joes pizza west 4 street' */
const WORDS = { st: 'street', ave: 'avenue', av: 'avenue', blvd: 'boulevard', rd: 'road', pl: 'place', w: 'west', e: 'east', and: '', the: '' };
export function searchWords(text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => w.replace(/^(\d+)(st|nd|rd|th)$/, '$1'))
    .map((w) => (w in WORDS ? WORDS[w] : w))
    .filter(Boolean);
}
