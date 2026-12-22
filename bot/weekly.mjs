// Writes a permanent record of each finished week (Monday to Sunday), so the
// weekly reports keep their numbers even after the city's data moves on.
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

/** Adds any finished week that has no record yet. Returns every record, newest first. */
export function updateWeekly(model, dir, { weeksBack = 8, log = console.log } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  // The city takes a few days to add inspections, so a week is written up on the Thursday after it ends.
  let to = sundayOnOrBefore(addDays(model.today, -4));
  if (to > model.through) to = sundayOnOrBefore(model.through);
  for (let i = 0; i < weeksBack; i++, to = addDays(to, -7)) {
    const file = path.join(dir, `${to}.json`);
    if (fs.existsSync(file)) continue;
    const s = snapshot(model, to);
    if (s.visits < 50) continue; // holiday week or missing data: nothing worth reporting
    fs.writeFileSync(file, JSON.stringify(s, null, 1) + '\n');
    log(`Weekly report written for ${s.from} to ${s.to}`);
  }
  return fs.readdirSync(dir).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().reverse()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}
