// Shrinks a restaurant to the short record described in site/shared/place.mjs.
import { zipLabel } from './model.mjs';

export function compact(p, zipNames) {
  const rec = {
    i: p.id, n: p.name, u: p.slug, b: p.boro, a: p.addr, z: p.zip,
    w: [p.win.g, p.win.d, p.win.s],
    h: [...p.visits].reverse().map((v) => [v.d, v.t, v.s, v.g, v.a, v.v]),
  };
  const zn = zipLabel(zipNames[p.zip]);
  if (zn.length === 1) rec.zn = zn[0];
  if (p.zipPage) rec.zp = 1;
  if (p.phone) rec.p = p.phone;
  if (p.cuisine) rec.c = p.cuisine;
  if (p.cuisineSlug) rec.cs = p.cuisineSlug;
  if (p.chainSlug) rec.ch = [p.chain, p.chainSlug];
  if (p.at) rec.g = p.at.map((n) => Number(n.toFixed(5)));
  if (p.shut) rec.x = [p.shut.d, p.shut.re];
  if (p.gap) rec.gp = 1;
  if (p.k) rec.k = [p.k.d, p.k.t, p.k.s, p.k.n];
  if (p.better) rec.q = p.better;
  if (p.repeats.length) rec.r = p.repeats.map((r) => [r.c, r.n, r.bits]);
  if (p.near?.length) rec.nb = p.near.map(({ p: q, m }) => [q.id, q.name, q.slug, q.addr, q.k.s, m]);
  if (p.page) rec.pg = 1;
  return rec;
}

/** The even shorter line used by search and "near me". */
export const line = (p) => [p.id, p.name, p.slug, p.addr, p.zip, p.boro, p.win.g, p.k ? p.k.s : null, p.k ? p.k.d : p.lastDay, p.page ? 1 : 0];
