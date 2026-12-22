// The weekly list for pest control companies: restaurants the city has just
// cited for pests, or for having no pest control contract. Business details
// from the public record only.
import { csv } from './csv.mjs';
import { addDays, BOROUGHS, phone } from '../site/shared/format.mjs';

export function leadRows(model, days = 7) {
  const from = addDays(model.through, -(days - 1));
  const { isShut, isPest, pestsOf } = model.tools;
  const out = [];
  for (const p of model.places) {
    const recent = p.visits.filter((v) => v.d >= from);
    if (!recent.length) continue;
    const kinds = pestsOf(recent.flatMap((v) => v.v));
    const noContract = recent.some((v) => v.v.some((c) => model.codeInfo[c].tag === 'no-contract'));
    if (!kinds.length && !noContract) continue;
    const shut = recent.some(isShut);
    const last = recent[recent.length - 1];
    const score = Math.max(...recent.map((v) => v.s ?? -1));
    out.push({
      p, d: last.d, kinds, noContract, shut,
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
