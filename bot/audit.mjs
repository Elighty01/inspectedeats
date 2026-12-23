// The last check before new pages go online. It reads the finished site the
// way a visitor would:
// 1. every link must lead to a page, and no page may show a slip such as "undefined";
// 2. some restaurant pages are compared with the city's own record, which is
//    asked for again and worked out by separate, simpler code.
// A few differences give a warning. Many of them stop the update, and
// yesterday's site stays online.
import fs from 'node:fs';
import path from 'node:path';
import { DATASET, getJson } from './fetch.mjs';
import { BadData } from './checks.mjs';
import { num, plural } from '../site/shared/format.mjs';

const walk = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(dir, `${at}${e.name}/`) : [at + e.name]));

export function readSite(out, base) {
  const files = new Set(walk(out));
  const broken = new Set();
  const slips = new Set();
  let pages = 0, links = 0;
  for (const f of files) {
    if (!f.endsWith('.html')) continue;
    pages++;
    const html = fs.readFileSync(path.join(out, f), 'utf8');
    for (const [, u] of html.matchAll(/(?:href|src|action)="([^"]*)"/g)) {
      if (/^(https?:|mailto:|tel:|#|data:)/.test(u)) continue;
      links++;
      const p = decodeURIComponent(u.replace(/&amp;/g, '&').replace(/[?#].*$/, ''));
      const target = p.slice(base.length);
      if (!p.startsWith(base) || !files.has(target === '' || target.endsWith('/') ? `${target}index.html` : target)) broken.add(`${f} -> ${u}`);
    }
    if (/undefined|NaN|\[object /.test(html)) {
      const text = html.replace(/<script[^]*?<\/script>|<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      const slip = /.{0,30}(?:\bundefined\b|\bNaN\b|\[object ).{0,30}/.exec(text);
      if (slip) slips.add(`${f}: ${slip[0].trim()}`);
    }
  }
  return { pages, links, broken: [...broken], slips: [...slips] };
}

/** What a restaurant's page should say, worked out from the city's rows. */
export function fromCity(rows) {
  const visits = new Map();
  for (const r of rows) {
    const day = String(r.inspection_date || '').slice(0, 10);
    if (day < '2000') continue;
    const type = r.inspection_type || '';
    const v = visits.get(day + type) || visits.set(day + type, { day, type, points: null, grade: '', did: '', codes: new Set() }).get(day + type);
    if (r.score != null && r.score !== '' && Number(r.score) >= 0) v.points = Math.max(v.points ?? 0, Number(r.score));
    v.grade ||= r.grade || '';
    if (!/closed by dohmh/i.test(v.did)) v.did = r.action || v.did;
    if (r.violation_code) v.codes.add(r.violation_code);
  }
  const reopened = (v) => /re-?opened/i.test(v.did);
  const list = [...visits.values()].sort((a, b) => a.day.localeCompare(b.day) || reopened(a) - reopened(b));

  let card = 'Not graded yet', closed = '';
  for (const v of list) {
    const letter = /^[ABC]$/.test(v.grade) ? v.grade : '';
    if (/closed by dohmh/i.test(v.did)) closed = v.day;
    else if (closed && (reopened(v) || (v.day > closed && /^(Cycle|Pre-permit \(Op|Accelerated|Inter-Agency)/.test(v.type)))) { closed = ''; card = letter || 'Grade pending'; }
    else if (letter) card = letter;
    else if (/^[PZ]$/.test(v.grade)) card = 'Grade pending';
  }
  const full = list.filter((v) => /^(Cycle Inspection|Pre-permit \(Operational\)|Accelerated Inspection Program) \/ (Initial|Re-)/i.test(v.type) && v.points != null);
  const last = full[full.length - 1];
  return { card: closed ? 'Closed' : card, points: last ? last.points : null, day: last ? last.day : '', violations: last ? last.codes.size : 0, visits: list.length };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** What the finished page says. */
export function fromPage(html) {
  const one = (re) => re.exec(html)?.[1] ?? '';
  const when = /, inspected ([A-Z][a-z]{2})[a-z]* (\d+), (\d{4})<\/p>/.exec(html);
  const points = one(/<p class="points [^"]*"><b>(\d+)<\/b>/);
  return {
    card: one(/<span class="letter[^"]*">([^<]+)</),
    points: points === '' ? null : Number(points),
    day: when ? `${when[3]}-${String(MONTHS.indexOf(when[1]) + 1).padStart(2, '0')}-${when[2].padStart(2, '0')}` : '',
    violations: (html.match(/<li class="(?:crit)?" id="f\d+">/g) || []).length,
    visits: (html.match(/class="visit"/g) || []).length,
  };
}

/** Some of every kind of card, then others at random. */
export function sample(places, size = 60, random = Math.random) {
  const pool = places.filter((p) => p.page).map((p) => [random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const picked = new Set();
  for (const g of ['X', 'P', 'N', 'C', 'B']) pool.filter((p) => p.win.g === g).slice(0, 6).forEach((p) => picked.add(p));
  pool.filter((p) => p.gap).slice(0, 8).forEach((p) => picked.add(p));
  for (const p of pool) { if (picked.size >= size) break; picked.add(p); }
  return [...picked];
}

export async function compare({ out, places, token, log, get = getJson }) {
  const ids = places.map((p) => `'${p.id}'`).join(',');
  const rows = await get(`${DATASET}?${new URLSearchParams({
    $select: 'camis,inspection_date,inspection_type,action,score,grade,violation_code', $where: `camis in(${ids})`, $limit: '50000',
  })}`, { token, log });
  const wrong = [];
  for (const p of places) {
    const city = fromCity(rows.filter((r) => String(r.camis) === String(p.id)));
    const page = fromPage(fs.readFileSync(path.join(out, `r/${p.slug}-${p.id}/index.html`), 'utf8'));
    const diff = Object.keys(city).filter((k) => city[k] !== page[k]).map((k) => `${k} is ${page[k]} on the page, ${city[k]} in the record`);
    if (diff.length) wrong.push(`${p.name} (${p.id}): ${diff.join('; ')}`);
  }
  return wrong;
}

export async function audit({ out, base, model, token, online = true, log = console.log, warn = log, get, size }) {
  const site = readSite(out, base);
  const faults = [...site.broken.map((x) => `Broken link: ${x}`), ...site.slips.map((x) => `Slip on ${x}`)];
  faults.slice(0, 20).forEach(warn);
  if (faults.length > 20) throw new BadData(`${num(faults.length)} broken links or slips were found in the new pages. The first one: ${faults[0]}`);
  log(`Read ${plural(site.pages, 'page')} and checked ${plural(site.links, 'link')}: ${faults.length ? plural(faults.length, 'fault') : 'no faults'}`);

  if (!online) return;
  const places = sample(model.places, size);
  let wrong;
  try {
    wrong = await compare({ out, places, token, log, get });
  } catch (e) {
    warn(`The pages could not be compared with the city's record this time: ${e.message}`);
    return;
  }
  wrong.forEach((x) => warn(`Different from the city's record: ${x}`));
  if (wrong.length > Math.max(3, places.length * 0.05)) throw new BadData(`${wrong.length} of ${places.length} pages differ from the city's record. The first one: ${wrong[0]}`);
  log(`Compared ${places.length} restaurant pages with the city's record: ${wrong.length ? `${wrong.length} differ` : 'all match'}`);
}
