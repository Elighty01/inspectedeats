// Turns the city's raw rows into restaurants, visits, grades and lists.

import { titleCase, address, slugify, clean } from './names.mjs';
import { describe, PESTS } from './violations.mjs';
import { chainOf, MIN_LOCATIONS } from './chains.mjs';
import { BOROUGHS, range, toDay, addDays, isOld } from '../site/shared/format.mjs';

const PROGRAM = {
  'Cycle Inspection': 'C', 'Pre-permit (Operational)': 'P', 'Pre-permit (Non-operational)': 'Q',
  'Accelerated Inspection Program': 'X', 'Inter-Agency Task Force': 'T', 'Administrative Miscellaneous': 'A',
  'Smoke-Free Air Act': 'S', 'Trans Fat': 'F', 'Calorie Posting': 'L', 'Sodium Warning': 'N',
};
const STAGE = {
  'Initial Inspection': 'I', 'Re-inspection': 'R', 'Reopening Inspection': 'O',
  'Compliance Inspection': 'M', 'Second Compliance Inspection': 'N', 'Limited Inspection': 'L',
};
const BORO = new Map(BOROUGHS.map((b, i) => [b.name.toUpperCase(), i]));

export function typeCode(text) {
  const [program, stage] = String(text || '').split(' / ');
  return (PROGRAM[program] || '?') + (STAGE[stage] || '?');
}

export function actionCode(text) {
  const a = String(text || '').toLowerCase();
  if (a.includes('re-closed')) return 'Y';
  if (a.includes('re-opened') || a.includes('reopened')) return 'O';
  if (a.includes('establishment closed')) return 'X';
  if (a.startsWith('no violations')) return 'N';
  return a ? 'V' : '';
}

/** Accepts '2026-12-02T00:00:00.000' and '12/02/2026'. */
export function isoDate(text) {
  const s = String(text || '');
  if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10);
  const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(s);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : '';
}

const isShut = (v) => v.a === 'X' || v.a === 'Y';
/** Routine food safety visits that look at the whole kitchen and get a score. */
const isFull = (v) => 'CPX'.includes(v.t[0]) && (v.t[1] === 'I' || v.t[1] === 'R') && v.s != null;
const isKitchen = (v) => 'CPXT'.includes(v.t[0]);

/**
 * Works out what the card in the window should say, following the city's rules:
 * - a first visit scoring 14 or more does not change the card,
 * - a return visit sets the grade, or "Grade Pending" until a hearing,
 * - a closure takes the card down, and "Grade Pending" goes up on reopening.
 * @param {object[]} visits oldest first
 */
export function windowState(visits) {
  let win = { g: 'N', d: '', s: null };
  let shut = null;
  for (const v of visits) {
    if (isShut(v)) {
      if (!shut || shut.re) shut = { d: v.d, last: v.d, re: '', c: v.v, s: v.s };
      else shut = { ...shut, ...(v.d === shut.d ? join(shut.c, shut.s, v) : {}), last: v.d };
      continue;
    }
    if (shut && !shut.re && (v.a === 'O' || (isKitchen(v) && v.d > shut.last))) {
      shut = { ...shut, re: v.d };
      win = 'ABC'.includes(v.g || '-') ? { g: v.g, d: v.d, s: v.s } : { g: 'P', d: v.d, s: null };
      continue;
    }
    if (v.g === 'A' || v.g === 'B' || v.g === 'C') win = { g: v.g, d: v.d, s: v.s };
    else if (v.g === 'Z' || v.g === 'P') win = { g: 'P', d: v.d, s: v.s };
  }
  return { win: shut && !shut.re ? { g: 'X', d: shut.d, s: shut.s } : win, shut };
}

/** A closure is sometimes filed under two kinds of visit on the same day. */
const join = (c, s, v) => ({ c: [...new Set([...c, ...v.v])], s: s == null ? v.s : v.s == null ? s : Math.max(s, v.s) });

const median = (a) => (a.length ? a.sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);

export function buildModel({ rows, zipNames, today, readyMadePages = 16000 }) {
  // ---- What each violation means -------------------------------------------
  // Grouped by code and by meaning, because a few old rows carry another rule's
  // wording. The usual meaning keeps the plain code ("04K"); others get "04K~2".
  const wording = new Map();
  for (const r of rows) {
    if (!r.violation_code) continue;
    const id = `${r.violation_code}\n${r.violation_description || ''}`;
    const w = wording.get(id) || wording.set(id, { code: r.violation_code, text: clean(r.violation_description), n: 0, crit: 0 }).get(id);
    w.n++;
    if (r.critical_flag === 'Critical') w.crit++;
  }
  const codeInfo = {};
  const keyOf = new Map();
  const meanings = new Map();
  for (const [id, w] of [...wording].sort((a, b) => b[1].n - a[1].n)) {
    const d = describe(w.code, w.text);
    const mine = meanings.get(w.code) || meanings.set(w.code, []).get(w.code);
    let m = mine.find((x) => x.d.t === d.t) || (w.text ? null : mine[0]);
    if (!m) mine.push((m = { d, n: 0, crit: 0, key: mine.length ? `${w.code}~${mine.length + 1}` : w.code }));
    m.n += w.n; m.crit += w.crit;
    keyOf.set(id, m.key);
    codeInfo[m.key] = { ...m.d, crit: m.crit > m.n / 2 };
  }
  const info = (key) => codeInfo[key];
  const isPest = (key) => PESTS.includes(codeInfo[key].tag);

  // ---- Rows -> restaurants and visits --------------------------------------
  const horizon = addDays(today, 1);
  const raw = new Map();
  for (const r of rows) {
    if (!r.camis) continue;
    let p = raw.get(r.camis);
    if (!p) raw.set(r.camis, (p = { r, visits: new Map() }));
    const d = isoDate(r.inspection_date);
    if (!d || d < '2000' || d > horizon) continue;
    const key = d + r.inspection_type;
    let v = p.visits.get(key);
    if (!v) p.visits.set(key, (v = { d, t: typeCode(r.inspection_type), s: null, g: '', a: '', v: [], n: 0 }));
    const s = r.score === '' || r.score == null || r.score === 'NA' ? null : Number(r.score);
    if (Number.isFinite(s) && s >= 0 && (v.s == null || s > v.s)) v.s = s;
    if (r.grade && !v.g) v.g = r.grade === 'Not Yet Graded' ? 'N' : r.grade;
    const a = actionCode(r.action);
    if (!v.a || a === 'X' || a === 'Y') v.a = a;
    if (r.violation_code) {
      const key = keyOf.get(`${r.violation_code}\n${r.violation_description || ''}`);
      if (!v.v.includes(key)) { v.v.push(key); if (r.critical_flag === 'Critical') v.n++; }
    }
  }

  // ---- One tidy record per restaurant --------------------------------------
  const places = [];
  let through = '';
  let waiting = 0;
  for (const [camis, { r, visits }] of raw) {
    const boro = BORO.get(String(r.boro || '').toUpperCase());
    if (!visits.size) { waiting++; continue; }
    if (boro == null || !clean(r.dba)) continue;
    const asc = [...visits.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.a === 'O') - (b.a === 'O')));
    for (const v of asc) v.v.sort((a, b) => info(a).r - info(b).r);
    const { win, shut } = windowState(asc);
    const full = asc.filter(isFull);
    const k = full[full.length - 1] || null;
    const lastDay = asc[asc.length - 1].d;
    if (lastDay > through) through = lastDay;

    const lat = Number(r.latitude), lng = Number(r.longitude);
    const name = titleCase(r.dba);
    const zip = /^\d{5}$/.test(r.zipcode || '') ? r.zipcode : '';
    places.push({
      id: Number(camis), name, slug: slugify(name), boro, zip,
      addr: address(r.building, r.street), phone: /^\d{10}$/.test(r.phone || '') ? r.phone : '',
      cuisine: cuisineName(r.cuisine_description), chain: chainOf(clean(r.dba)),
      at: lat > 40 && lat < 41.2 && lng < -73 && lng > -75 ? [lat, lng] : null,
      win, shut, k, lastDay, visits: asc, full,
      // "gap": the card is better than the latest inspection. "gapNow" leaves out old
      // inspections, because after a year nobody can say what is in the window.
      gap: !!(k && (win.g === 'A' || win.g === 'B') && k.d > win.d && range(k.s) > win.g),
      repeats: findRepeats(full, info),
    });
  }

  for (const p of places) p.gapNow = p.gap && !isOld(p.k.d, through);
  const wait = returnWait(places, through);

  // ---- Comparisons ---------------------------------------------------------
  const recent = addDays(through, -730);
  const scored = places.filter((p) => p.k && p.k.d >= recent);
  const city = scored.map((p) => p.k.s).sort((a, b) => a - b);
  const byZip = groupBy(scored, (p) => p.zip);
  const zipScores = new Map([...byZip].map(([z, list]) => [z, list.map((p) => p.k.s).sort((a, b) => a - b)]));
  for (const p of scored) {
    const z = p.zip && zipScores.get(p.zip);
    p.better = [z && z.length >= 10 ? shareAbove(z, p.k.s) : null, shareAbove(city, p.k.s)];
  }

  // ---- Which restaurants get a ready-made page ------------------------------
  // The ones with the most to say come first. Pages with little on them stay
  // out of Google (see "indexed"), so the site is judged on useful pages.
  const yearAgo = addDays(through, -365);
  for (const p of places) {
    const cited = p.full.reduce((n, v) => n + v.v.length, 0);
    p.weight = p.full.length * 2 + cited + (p.shut ? 12 : 0) + (p.gap ? 8 : 0) + (p.win.g === 'C' ? 6 : 0) + (p.chain ? 1 : 0);
    p.indexed = p.full.length >= 2 && cited >= 4;
  }
  const ranked = [...places].sort((a, b) => b.weight - a.weight || a.id - b.id);
  ranked.forEach((p, i) => { p.page = i < readyMadePages; if (!p.page) p.indexed = false; });

  addNearby(places, through);

  // ---- Lists -----------------------------------------------------------------
  const closures = [];
  const pests = [];
  const visits30 = [];
  const from90 = addDays(through, -89), from30 = addDays(through, -29);
  for (const p of places) {
    let open = null;
    for (const v of p.visits) {
      if (isShut(v)) {
        if (!open) closures.push((open = { p, d: v.d, last: v.d, re: '', codes: v.v, s: v.s }));
        else {
          if (v.d === open.d) { const both = join(open.codes, open.s, v); open.codes = both.c; open.s = both.s; }
          open.last = v.d;
        }
      } else if (open && (v.a === 'O' || (isKitchen(v) && v.d > open.last))) { open.re = v.d; open = null; }
      if (v.d >= from30 && isKitchen(v)) {
        const kinds = PESTS.filter((k) => v.v.some((c) => info(c).tag === k));
        if (kinds.length) pests.push({ p, d: v.d, kinds, s: v.s, shut: isShut(v), v });
        if (isFull(v)) visits30.push({ p, d: v.d, s: v.s, v });
      }
    }
  }
  const newest = (a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.s ?? 0) - (a.s ?? 0) || a.p.id - b.p.id);
  closures.sort(newest);
  const latestPerPlace = (list) => { const seen = new Set(); return list.filter((x) => !seen.has(x.p.id) && seen.add(x.p.id)); };
  const stillA = places.filter((p) => p.gapNow).sort((a, b) => (a.k.d < b.k.d ? 1 : a.k.d > b.k.d ? -1 : b.k.s - a.k.s));

  // ---- Totals ------------------------------------------------------------------
  const stat = (list) => {
    const window = { A: 0, B: 0, C: 0, P: 0, N: 0, X: 0 };
    const scores = [];
    let inA = 0, pest = 0, closed12 = 0, gapC = 0, gapAny = 0;
    for (const p of list) {
      window[p.win.g]++;
      if (p.gapNow) { gapAny++; if (p.win.g === 'A' && p.k.s >= 28) gapC++; }
      if (p.visits.some((v) => isShut(v) && v.d >= yearAgo)) closed12++;
      if (p.k && p.k.d >= recent) {
        scores.push(p.k.s);
        if (p.k.s <= 13) inA++;
        if (p.k.v.some(isPest)) pest++;
      }
    }
    const n = scores.length;
    return { n: list.length, scored: n, window, inA: n ? inA / n : null, pest: n ? pest / n : null, median: median(scores), closed12, gapC, gapAny };
  };

  const zips = [...groupBy(places.filter((p) => p.zip), (p) => p.zip)]
    .filter(([, list]) => list.length >= 5)
    .map(([zip, list]) => ({ zip, boro: mostCommon(list.map((p) => p.boro)), names: zipLabel(zipNames[zip]), list, stat: stat(list) }))
    .sort((a, b) => (a.zip < b.zip ? -1 : 1));
  const cuisines = [...groupBy(places.filter((p) => p.cuisine), (p) => p.cuisine)]
    .filter(([, list]) => list.length >= 60)
    .map(([name, list]) => ({ name, slug: slugify(name), list, stat: stat(list) }))
    .sort((a, b) => b.list.length - a.list.length);
  const chains = [...groupBy(places.filter((p) => p.chain), (p) => p.chain)]
    .filter(([, list]) => list.length >= MIN_LOCATIONS)
    .map(([name, list]) => ({ name, slug: slugify(name), list, stat: stat(list) }))
    .sort((a, b) => b.list.length - a.list.length);
  const chainSlug = new Map(chains.map((c) => [c.name, c.slug]));
  const zipSet = new Set(zips.map((z) => z.zip));
  const cuisineSlug = new Map(cuisines.map((c) => [c.name, c.slug]));
  for (const p of places) {
    p.zipPage = zipSet.has(p.zip);
    p.cuisineSlug = cuisineSlug.get(p.cuisine) || '';
    p.chainSlug = chainSlug.get(p.chain) || '';
  }

  // How often each rule is broken, counted per routine visit in the last year.
  const codeUse = new Map();
  let visitsYear = 0;
  for (const p of places) {
    for (const v of p.full) {
      if (v.d < yearAgo) continue;
      visitsYear++;
      for (const c of v.v) {
        const u = codeUse.get(c) || codeUse.set(c, { n: 0, boro: [0, 0, 0, 0, 0], latest: [] }).get(c);
        u.n++; u.boro[p.boro]++; u.latest.push({ p, d: v.d, s: v.s });
      }
    }
  }
  const visitsByBoro = BOROUGHS.map((_, b) => places.reduce((n, p) => n + (p.boro === b ? p.full.filter((v) => v.d >= yearAgo).length : 0), 0));
  for (const u of codeUse.values()) { u.latest.sort(newest); u.latest = latestPerPlace(u.latest).slice(0, 40); }

  const all = stat(places);
  return {
    today, through, places, codeInfo, codeUse, visitsYear, visitsByBoro, wait,
    closures: closures.filter((c) => c.d >= from90), allClosures: closures,
    pests: latestPerPlace(pests.sort(newest)), pestVisits: pests,
    // A restaurant with rats one week and only flies the next still counts for rats.
    pestsBy: Object.fromEntries(PESTS.map((k) => [k, latestPerPlace(pests.filter((x) => x.kinds.includes(k)).sort(newest))])),
    stillA,
    worst: latestPerPlace([...visits30].sort((a, b) => b.s - a.s || newest(a, b))),
    perfect: places.filter((p) => p.k && p.k.s === 0 && p.k.d >= from30 && p.win.g !== 'X').sort((a, b) => (a.k.d < b.k.d ? 1 : a.k.d > b.k.d ? -1 : a.id - b.id)),
    visits30,
    zips, cuisines, chains,
    boroughs: BOROUGHS.map((b, i) => { const list = places.filter((p) => p.boro === i); return { ...b, i, list, stat: stat(list) }; }),
    totals: { ...all, inspected: places.length, waiting },
    tools: { isShut, isFull, isKitchen, isPest, pestsOf: (codes) => PESTS.filter((k) => codes.some((c) => info(c).tag === k)) },
  };
}

// --------------------------------------------------------------------------------

function cuisineName(text) {
  const s = clean(text).replace(/^Latin \(.*\)$/i, 'Latin American').replace(/^Other$|^Not Listed\/Not Applicable$/i, '');
  return s.replace(/\bCafé\b/i, 'Café').replace(/\s*\/\s*/g, '/');
}

/** Problems cited on at least two of the last six routine visits, still seen recently. */
function findRepeats(full, info) {
  const last = full.slice(-6);
  if (last.length < 2) return [];
  const seen = new Map();
  last.forEach((v, i) => v.v.forEach((c) => (seen.get(c) || seen.set(c, Array(last.length).fill(0)).get(c)).splice(i, 1, 1)));
  const out = [];
  for (const [c, bits] of seen) {
    const n = bits.reduce((a, b) => a + b, 0);
    if (n < 2 || info(c).k === 'paper' || !(bits[bits.length - 1] || bits[bits.length - 2])) continue;
    out.push({ c, n, bits: bits.join('') });
  }
  return out.sort((a, b) => b.n - a.n || info(a.c).r - info(b.c).r).slice(0, 4);
}

/**
 * How long the city really takes to come back after a first visit of 14 points or
 * more. Counted on first visits from one to two years ago, because nearly all of
 * those have had their return visit. Null when there are too few to say.
 * @returns {{n: number, median: number, month: number, from: string, to: string} | null}
 *   n visits counted, median days, share back within 30 days
 */
export function returnWait(places, through, least = 100) {
  const from = addDays(through, -730), to = addDays(through, -365);
  const days = [];
  for (const p of places) {
    p.full.forEach((v, i) => {
      if (v.t !== 'CI' || v.s < 14 || isShut(v) || v.d < from || v.d > to) return;
      const next = p.full[i + 1];
      if (next?.t[1] === 'R') days.push(toDay(next.d) - toDay(v.d));
    });
  }
  if (days.length < least) return null;
  return { n: days.length, median: median(days), month: days.filter((d) => d <= 30).length / days.length, from, to };
}

/** Percent of the sorted scores that are worse (higher) than this one. */
function shareAbove(sorted, score) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= score) lo = m + 1; else hi = m; }
  return Math.round(((sorted.length - lo) / sorted.length) * 100);
}

/** For each restaurant, up to four close by whose latest visit went well. */
function addNearby(places, through) {
  const CELL = 0.006;
  const key = (lat, lng) => `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;
  const since = addDays(through, -480);
  const closedSince = addDays(through, -540);
  const grid = new Map();
  for (const p of places) {
    if (!p.at || !p.page || p.gap || p.win.g !== 'A' || !p.k || p.k.s > 9 || p.k.d < since) continue;
    if (p.shut && p.shut.d >= closedSince) continue;
    const k = key(...p.at);
    (grid.get(k) || grid.set(k, []).get(k)).push(p);
  }
  for (const p of places) {
    if (!p.at) continue;
    const [lat, lng] = p.at;
    const y = Math.floor(lat / CELL), x = Math.floor(lng / CELL);
    const found = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const q of grid.get(`${y + i}:${x + j}`) || []) {
        if (q === p || q.name === p.name) continue;
        const m = metres(lat, lng, q.at[0], q.at[1]);
        if (m <= 800) found.push({ q, m, rank: m - (q.cuisine && q.cuisine === p.cuisine ? 350 : 0) });
      }
    }
    found.sort((a, b) => a.rank - b.rank || a.q.id - b.q.id);
    p.near = found.slice(0, 4).map(({ q, m }) => ({ p: q, m: Math.round(m) }));
  }
}

export function metres(lat1, lng1, lat2, lng2) {
  const k = Math.PI / 180;
  const x = (lng2 - lng1) * k * Math.cos(((lat1 + lat2) / 2) * k);
  const y = (lat2 - lat1) * k;
  return Math.sqrt(x * x + y * y) * 6371000;
}

function groupBy(list, f) {
  const m = new Map();
  for (const x of list) { const k = f(x); if (k) (m.get(k) || m.set(k, []).get(k)).push(x); }
  return m;
}
function mostCommon(list) {
  const m = new Map();
  for (const x of list) m.set(x, (m.get(x) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1])[0][0];
}
/** 'Williamsburg (North)', 'Williamsburg (South)' -> one 'Williamsburg' */
/** Neighborhoods in a ZIP code: "Williamsburg (North)" and "Williamsburg (South)" become one. */
function zipLabel(z) {
  return z ? [...new Set(z.n.map((s) => s.replace(/\s*\([^)]*\)/g, '').trim()))] : [];
}
export { zipLabel, toDay };
