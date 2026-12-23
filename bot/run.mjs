// The daily job: download, check, work out the grades, build the site.
//   node bot/run.mjs
// If anything looks wrong it stops with an error, and the site that is
// already online stays as it is.
import fs from 'node:fs';
import path from 'node:path';
import { fetchAll, getJson } from './fetch.mjs';
import { buildModel } from './model.mjs';
import { check, BadData } from './checks.mjs';
import { audit } from './audit.mjs';
import { updateWeekly } from './weekly.mjs';
import { leadsCsv, leadRows, onRecord } from './leads.mjs';
import { readSent, untold, closureKey } from './sent.mjs';
import { build } from '../site/build.mjs';
import { num, plural, addDays } from '../site/shared/format.mjs';
import settings from '../settings.mjs';

const root = path.resolve(import.meta.dirname, '..');
const env = process.env;
const siteUrl = (env.SITE_URL || 'http://localhost:8080/').replace(/\/*$/, '/');
const outDir = path.join(root, 'dist');
const workDir = path.join(root, 'work');
const today = env.TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

const notes = [];
const say = (line) => { console.log(line); notes.push(line.trim()); };
const warn = (line) => { say(`Warning: ${line}`); if (env.GITHUB_ACTIONS) console.log(`::warning::${line}`); };

/** A file from the version that is online now. Null on the very first run, when nothing is online yet. */
async function published(file, use) {
  if (/localhost|127\.0\.0\.1/.test(siteUrl)) return null;
  try {
    return await getJson(`${siteUrl}${file}`, { tries: 3, pause: 1500, log: () => {} });
  } catch (e) {
    if (e.status !== 404) warn(`The site that is online could not be read (${e.message}), so ${use}.`);
    return null;
  }
}

async function main() {
  say(`Daily update for ${today}`);
  const data = env.DATA_FILE ? JSON.parse(fs.readFileSync(env.DATA_FILE, 'utf8')) : await fetchAll({ token: env.SOCRATA_APP_TOKEN, log: say });
  const zipNames = JSON.parse(fs.readFileSync(path.join(root, 'data/zip-names.json'), 'utf8'));

  const model = buildModel({ ...data, zipNames, today, readyMadePages: settings.readyMadePages });
  const t = model.totals;
  say(`Restaurants: ${num(t.inspected)} inspected, ${num(t.waiting)} waiting for a first visit. Windows: ${num(t.window.A)} A, ${num(t.window.B)} B, ${num(t.window.C)} C, ${num(t.window.P)} pending, ${num(t.window.X)} closed.`);

  const before = await published('data/site.json', 'today’s totals were not compared with it');
  check(data, model, before, today).forEach(warn);

  const unknown = Object.values(model.codeInfo).filter((c) => c.r >= 80 && c.o).map((c) => c.c);
  if (unknown.length) say(`Shown in the city's own words: codes ${unknown.join(', ')}`);

  const weeks = updateWeekly(model, path.join(root, 'data/weekly'), { log: say });
  const built = build({ model, weeks, settings, siteUrl, outDir, zipNames, repo: env.GITHUB_REPOSITORY || '', log: say });

  // What to send on Telegram once the new version is live: every closure followers haven't been told about. The record
  // of that starts when Telegram is switched on. Until then, what the site that is online shows counts as told.
  const sent = readSent(root, warn);
  const told = sent.closures ?? await published('data/closures.json', 'no closures were marked as new today') ?? model.closures.map(closureKey);
  fs.writeFileSync(path.join(outDir, 'data/closures.json'), JSON.stringify(model.closures.map(closureKey)));
  const link = (p) => `${siteUrl}${p.page ? `r/${p.slug}-${p.id}/` : `r/?id=${p.id}`}`;
  const fresh = untold(model.closures, told, addDays(model.through, -30));
  const lead = leadRows(model, sent.leads?.listed), leadDays = lead.flatMap((x) => [x.first, x.d]).sort();
  fs.mkdirSync(workDir, { recursive: true });
  fs.writeFileSync(path.join(workDir, 'pest-leads.csv'), leadsCsv(lead, link));
  fs.writeFileSync(path.join(workDir, 'news.json'), JSON.stringify({
    siteUrl, today, through: model.through, hidden: built.hidden, notes,
    closures: fresh.map((c) => ({ key: closureKey(c), name: c.p.name, addr: c.p.addr, boro: c.p.boro, d: c.d, re: c.re, found: [...new Set(c.codes.map((x) => model.codeInfo[x].s))].slice(0, 3), url: link(c.p) })),
    told, keepFrom: addDays(model.through, -90),
    week: weeks[0] ? { to: weeks[0].to, from: weeks[0].from, closures: weeks[0].closures.length, soFar: weeks[0].soFar, url: `${siteUrl}weekly/${weeks[0].to}/`, told: before ? before.week : weeks[0].to } : null,
    leads: { from: leadDays[0] || '', to: leadDays.at(-1) || '', count: lead.length, listed: onRecord(model) },
    changed: before ? model.places.filter((p) => p.indexed && p.lastDay >= before.through).map(link).slice(0, 5000) : [],
  }));
  const site = path.join(outDir, 'data/site.json');
  fs.writeFileSync(site, JSON.stringify({ ...JSON.parse(fs.readFileSync(site, 'utf8')), week: weeks[0]?.to || '' }));

  say(`${plural(model.closures.filter((c) => c.d >= addDays(model.through, -6)).length, 'closure')} in the latest week, ${plural(fresh.length, 'new closure')} to announce, ${plural(lead.length, 'pest lead')}${sent.leads ? ' since the last list' : ' in the latest week'}.`);
  await audit({ out: outDir, base: built.base, model, token: env.SOCRATA_APP_TOKEN, online: !env.DATA_FILE, log: say, warn });
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### Daily update\n\n${notes.map((n) => `- ${n}`).join('\n')}\n`);
}

main().catch((e) => {
  const why = e instanceof BadData ? `Stopped because the data looks wrong. ${e.message}` : `Stopped by an error: ${e.stack || e.message}`;
  console.error(why);
  if (env.GITHUB_ACTIONS) console.log(`::error::${why.split('\n')[0]}`);
  fs.mkdirSync(workDir, { recursive: true });
  fs.writeFileSync(path.join(workDir, 'problem.txt'), why.split('\n').slice(0, 6).join('\n'));
  process.exit(1);
});
