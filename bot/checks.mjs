// Decides whether today's data is good enough to publish. If any of these
// fails, nothing is published and yesterday's site stays online.

import { toDay } from '../site/shared/format.mjs';

export class BadData extends Error {}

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
    if (before.through && model.through < before.through) warnings.push(`The latest inspection date moved back from ${before.through} to ${model.through}.`);
  }

  const age = toDay(today) - toDay(model.through);
  if (age < -2) fail(`The latest inspection is dated ${model.through}, which is in the future.`);
  if (age > 21) warnings.push(`The city has not added an inspection since ${model.through} (${age} days ago).`);
  return warnings;
}
