// The weekly reports, Monday to Sunday. Each one is saved in data/weekly, so it
// keeps its numbers even after the city's data moves on.
//
// The city takes about a week to publish an inspection, and sometimes longer. A
// report comes out on Thursday all the same, and is worked out again at every
// update until about a month later. Then its numbers are saved for good.
import fs from 'node:fs';
import path from 'node:path';
import { addDays, toDay } from '../site/shared/format.mjs';

/** Sunday on or before the date. 1970-01-01 was a Thursday. */
export const sundayOnOrBefore = (iso) => addDays(iso, -((toDay(iso) + 4) % 7));

export function snapshot(model, to) {
  const from = addDays(to, -6);
  const within = (d) => d >= from && d <= to;
  const { isFull, isShut, isKitchen, pestsOf } = model.tools;
  const pests = { rats: 0, mice: 0, roaches: 0, flies: 0 };
  const top = [];
  let visits = 0, first = 0, firstA = 0;
  for (const p of model.places) {
    const kinds = new Set();
    for (const v of p.visits) {
      if (!within(v.d) || !isKitchen(v)) continue;
      pestsOf(v.v).forEach((k) => kinds.add(k));
      if (!isFull(v)) continue;
      visits++;
      if (v.t[1] === 'I') { first++; if (v.s <= 13) firstA++; }
      top.push({ p, v });
    }
    kinds.forEach((k) => pests[k]++);
  }
  top.sort((a, b) => b.v.s - a.v.s || a.p.id - b.p.id);
  const words = (codes) => [...new Set(codes.map((c) => model.codeInfo[c].s))];
  const item = (p, d, s, codes) => ({ id: p.id, name: p.name, addr: p.addr, boro: p.boro, zip: p.zip, d, s, found: words(codes) });
  return {
    from, to, visits, first, firstA, pests,
    closures: model.allClosures.filter((c) => within(c.d)).map((c) => ({ ...item(c.p, c.d, c.s, c.codes), re: c.re })),
    top: top.slice(0, 10).map(({ p, v }) => ({ ...item(p, v.d, v.s, v.v), shut: isShut(v) })),
  };
}

// How far the city's records have to reach past the end of a week, in days,
const COMPLETE = 9; // before practically all of its inspections are published,
const FINAL = 28; // and before the last stragglers are in as well.

const newestFirst = (a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.s ?? 0) - (a.s ?? 0) || a.id - b.id);

/** A saved report, worked out again from today's records. Restaurants that have left the records since keep their place in it. */
function upToDate(saved, model, live) {
  const now = snapshot(model, saved.to);
  const gone = (x) => !live.has(x.id);
  const { visits, first, firstA, pests } = now.visits >= saved.visits ? now : saved;
  return {
    ...now, visits, first, firstA, pests,
    closures: [...now.closures, ...saved.closures.filter(gone)].sort(newestFirst),
    top: [...now.top, ...saved.top.filter(gone)].sort((a, b) => b.s - a.s || a.id - b.id).slice(0, 10),
  };
}

/**
 * Adds any finished week that has no report yet, and brings the recent ones up to date.
 * Returns every report, newest first. soFar: the city is still publishing inspections from that week.
 */
export function updateWeekly(model, dir, { weeksBack = 8, log = console.log } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const save = (w) => fs.writeFileSync(path.join(dir, `${w.to}.json`), JSON.stringify(w, null, 1) + '\n');
  const reach = (to, days) => model.through >= addDays(to, days);
  let added = false;
  // By Thursday most of last week's inspections are published.
  let to = sundayOnOrBefore(addDays(model.today, -4));
  if (to > model.through) to = sundayOnOrBefore(model.through);
  for (let i = 0; i < weeksBack; i++, to = addDays(to, -7)) {
    if (fs.existsSync(path.join(dir, `${to}.json`))) continue;
    const s = snapshot(model, to);
    if (s.visits < 50) continue; // holiday week or missing data: nothing worth reporting
    save(s);
    added = true;
    log(`Weekly report written for ${s.from} to ${s.to}`);
  }

  const live = new Map(model.places.map((p) => [p.id, p]));
  const closuresOf = new Map();
  for (const c of model.allClosures) closuresOf.set(c.p.id, [...(closuresOf.get(c.p.id) || []), c]);
  /** When a closed restaurant reopened. Looked up every time, so that no report goes on calling an open restaurant closed. */
  const reopened = (c) => c.re || closuresOf.get(c.id)?.find((x) => x.d <= c.d && (!x.re || x.re >= c.d))?.re || '';

  return fs.readdirSync(dir).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse().map((f) => {
    let w = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!w.final) {
      w = upToDate(w, model, live);
      if (reach(w.to, FINAL)) w.final = true;
      // Saved only when a new report is, so the repository gets one change a week and not one at every update.
      if (added) save(w);
    }
    return { ...w, soFar: !reach(w.to, COMPLETE), closures: w.closures.map((c) => ({ ...c, re: reopened(c) })) };
  });
}
