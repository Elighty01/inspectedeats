// The list for pest control companies: restaurants the city has just cited for
// pests, or for having no pest control contract. Business details from the
// public record only.
//
// The city takes about a week to publish an inspection, sometimes longer, so a
// list can't go by the inspection date. It holds whatever has appeared in the
// records since the list before it. Every citation ends up on exactly one list.
import { csv } from './csv.mjs';
import { addDays, BOROUGHS, phone } from '../site/shared/format.mjs';

/** Days. A citation that takes longer than this to appear is no longer a lead. */
const TOO_OLD = 60;
const key = (p, v) => `${p.id}-${v.d}`;
const noContractIn = (model, v) => v.v.some((c) => model.codeInfo[c].tag === 'no-contract');

/** Each restaurant with its visits that belong on a list, oldest first. */
function cited(model) {
  const since = addDays(model.through, -TOO_OLD);
  return model.places
    .map((p) => [p, p.visits.filter((v) => v.d >= since && (v.v.some(model.tools.isPest) || noContractIn(model, v)))])
    .filter(([, visits]) => visits.length);
}

/** The citations on record now. Kept when a list has gone out, so that the next list leaves them out. */
export const onRecord = (model) => cited(model).flatMap(([p, visits]) => visits.map((v) => key(p, v)));

/** listed: what was on record when the last list went out. Without it this is the first list, and covers the latest week. */
export function leadRows(model, listed) {
  const { isShut, isPest, pestsOf } = model.tools;
  const before = listed && new Set(listed);
  const week = addDays(model.through, -6);
  const out = [];
  for (const [p, visits] of cited(model)) {
    const fresh = visits.filter((v) => (before ? !before.has(key(p, v)) : v.d >= week));
    if (!fresh.length) continue;
    const kinds = pestsOf(fresh.flatMap((v) => v.v));
    const noContract = fresh.some((v) => noContractIn(model, v));
    const shut = p.visits.some((v) => v.d >= fresh[0].d && isShut(v));
    const score = Math.max(...fresh.map((v) => v.s ?? -1));
    out.push({
      p, first: fresh[0].d, d: fresh[fresh.length - 1].d, kinds, noContract, shut,
      reopened: shut && p.win.g !== 'X', score: score < 0 ? null : score,
      times: p.visits.filter((v) => v.v.some(isPest)).length,
      heat: (shut ? 40 : 0) + (noContract ? 25 : 0) + kinds.length * 10 + Math.min(score, 60) / 3,
    });
  }
  return out.sort((a, b) => b.heat - a.heat || a.p.id - b.p.id);
}

export const LEAD_COLUMNS = ['Inspected', 'Restaurant', 'Address', 'Borough', 'ZIP', 'Phone', 'Cuisine', 'Pests recorded', 'No pest control contract', 'Closed by the city', 'Points', 'Visits with pests in 3 years', 'Record'];
export const leadCells = (x, link) => [
  x.d, x.p.name, x.p.addr, BOROUGHS[x.p.boro].name, x.p.zip, phone(x.p.phone), x.p.cuisine, x.kinds.join(', '),
  x.noContract ? 'Yes' : '', x.shut ? (x.reopened ? 'Yes, since reopened' : 'Yes') : '', x.score, x.times, link(x.p),
];
export const leadsCsv = (rows, link) => csv([LEAD_COLUMNS, ...rows.map((x) => leadCells(x, link))]);
