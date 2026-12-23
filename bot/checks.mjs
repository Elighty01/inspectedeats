// Decides whether today's data is good enough to publish. If any of these
// fails, nothing is published and yesterday's site stays online.

import { toDay, addDays, num } from '../site/shared/format.mjs';

export class BadData extends Error {}

/** The city's codes for rats, mice, roaches and flies. */
const PEST_CODES = ['04K', '04L', '04M', '04N'];

/**
 * The city can reword a label overnight. The download is still complete, but
 * closures, pests or scores would quietly vanish from the site. So this looks
 * for facts that contradict each other, such as restaurants that were allowed
 * to reopen although no closure is on record.
 * On a normal day about 1 reopening in 70 has no closure, and none of the rest happens.
 * @returns {string[]} what doesn't add up, in plain words
 */
export function contradictions(model) {
  const { places, through, tools } = model;
  const recent = addDays(through, -30);
  let scored = 0, visits = 0, unnamed = 0, reopened = 0, orphans = 0, cited = 0, seen = 0;
  for (const p of places) {
    if (p.k) scored++;
    for (const v of p.visits) {
      if (v.d < recent) continue;
      visits++;
      if (v.t.includes('?')) unnamed++;
      if (v.t[1] === 'O' || v.a === 'O') {
        reopened++;
        if (!p.visits.some((x) => tools.isShut(x) && x.d <= v.d && x.d >= addDays(v.d, -120))) orphans++;
      }
      for (const c of v.v) if (PEST_CODES.includes(c.slice(0, 3))) { cited++; if (tools.isPest(c)) seen++; }
    }
  }
  const out = [];
  if (places.length && scored / places.length < 0.85) out.push(`Only ${num(scored)} of ${num(places.length)} restaurants have a scored inspection. The city may have renamed its kinds of inspection.`);
  if (visits >= 100 && unnamed / visits > 0.1) out.push(`${num(unnamed)} of the ${num(visits)} latest visits are of a kind the bot doesn't know.`);
  if (reopened >= 6 && orphans / reopened > 0.5) out.push(`${orphans} of ${reopened} restaurants that reopened have no closure on record. The city may have reworded how it reports closures.`);
  if (cited >= 50 && seen / cited < 0.6) out.push(`Only ${num(seen)} of ${num(cited)} citations under the city's pest codes were recognised as pests. The city may have reworded them.`);
  return out;
}

/**
 * @param {object} d        what was downloaded: { rows, meta }
 * @param {object} model    what was worked out from it
 * @param {object|null} before  yesterday's published totals, if there are any
 * @param {string} today    ISO date
 * @returns {string[]} warnings that do not stop publishing
 */
export function check({ rows, meta }, model, before, today) {
  const fail = (m) => { throw new BadData(m); };
  const warnings = [];

  if (!rows.length) fail('The download was empty.');
  if (Math.abs(rows.length - meta.expected) > Math.max(500, meta.expected * 0.01)) {
    fail(`The download is incomplete: ${rows.length} rows of ${meta.expected}.`);
  }
  if (rows.length < 150000) fail(`Only ${rows.length} rows. The full set is normally close to 300,000.`);
  const known = Object.keys(model.codeInfo).length;
  if (known < 60) fail(`Only ${known} kinds of violation were found. There are normally more than 100.`);

  const has = (f) => rows.reduce((n, r) => n + (r[f] ? 1 : 0), 0) / rows.length;
  for (const [field, least] of [['camis', 1], ['dba', 0.97], ['inspection_date', 0.99], ['inspection_type', 0.9], ['score', 0.8], ['violation_code', 0.9], ['violation_description', 0.9], ['latitude', 0.9]]) {
    const share = has(field);
    if (share < least) fail(`The "${field}" column is ${Math.round(share * 100)}% filled. It is normally at least ${Math.round(least * 100)}%.`);
  }

  const t = model.totals;
  if (t.inspected < 18000) fail(`Only ${t.inspected} inspected restaurants were found. There are normally more than 25,000.`);
  if (t.window.A < t.inspected * 0.4) fail(`Only ${t.window.A} restaurants have an A. That is far fewer than normal.`);

  if (before?.inspected) {
    const change = (t.inspected - before.inspected) / before.inspected;
    if (Math.abs(change) > 0.12) fail(`The number of restaurants changed by ${Math.round(change * 100)}% since the last update.`);
    for (const [g, card] of [['A', 'an A'], ['B', 'a B'], ['C', 'a C'], ['P', 'a pending grade']]) {
      const was = before.window?.[g], now = t.window[g];
      if (was >= 200 && Math.abs(now - was) / was > 0.25) fail(`The number of restaurants with ${card} went from ${num(was)} to ${num(now)} since the last update.`);
    }
    if (before.through && model.through < before.through) warnings.push(`The latest inspection date moved back from ${before.through} to ${model.through}.`);
  }

  const [odd] = contradictions(model);
  if (odd) fail(odd);

  const age = toDay(today) - toDay(model.through);
  if (age < -2) fail(`The latest inspection is dated ${model.through}, which is in the future.`);
  if (age > 21) warnings.push(`The city has not added an inspection since ${model.through} (${age} days ago).`);
  return warnings;
}
