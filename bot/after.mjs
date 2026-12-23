// Runs once the new version is online: posts to Telegram, sends the owner the
// weekly leads, and tells search engines which pages changed. Each part is
// skipped unless it has been switched on, and none of them can break the site.
// What Telegram doesn't take now goes out at the next update (see sent.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { readSent, writeSent } from './sent.mjs';
import { esc, plural, fmtDay, fmtSpan, addDays, toDay, list, BOROUGHS, lower } from '../site/shared/format.mjs';

export const INDEXNOW_KEY = '5e0b1c7a94d24f3fb6a28d9c41f7e350';

/** Splits a long list into Telegram-sized messages (4,096 characters at most). Each one knows which closures it holds. */
export function closureMessages(closures) {
  if (!closures.length) return [];
  const out = [{ text: `<b>${plural(closures.length, 'restaurant')} ordered closed by the city</b>\n`, keys: [] }];
  for (const c of closures) {
    const found = c.found.filter(Boolean).map((f, i) => (i ? lower(f) : f)).join(', ');
    // The city publishes closures days later. By then many restaurants are open again, and the message has to say so.
    const item = `\n<a href="${esc(c.url)}">${esc(c.name)}</a>\n${esc(c.addr)}, ${BOROUGHS[c.boro].name}. ${fmtDay(c.d)}${c.re ? `, reopened ${fmtDay(c.re)}` : ''}.${found ? ` ${esc(found)}.` : ''}\n`;
    if (out.at(-1).text.length + item.length > 3900) out.push({ text: '', keys: [] });
    out.at(-1).text += item;
    out.at(-1).keys.push(c.key);
  }
  return out;
}

/** Tries four times over about a minute. Once Telegram can't be reached at all, the rest of the messages wait for the next update. */
export function makeTelegram(token, { send = fetch, pause = 2000 } = {}) {
  let down = null;
  const call = async (method, body) => {
    if (down) throw down;
    for (let i = 1; ; i++) {
      let why, rest = pause * 4 ** (i - 1);
      try {
        const res = await send(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', ...body, signal: AbortSignal.timeout(30000) });
        const j = await res.json().catch(() => ({}));
        if (j.ok) return;
        why = new Error(`Telegram answered: ${j.description || res.status}`);
        // Too many messages at once: Telegram says how long to wait. Any other 4xx is a "no", and asking again won't help.
        if (res.status === 429) rest = Math.max(rest, (j.parameters?.retry_after || 0) * 1000);
        else if (res.status >= 400 && res.status < 500) why.final = true;
      } catch (e) {
        // The address holds the token, so it must never end up in a message people can read.
        why = new Error(`Telegram could not be reached (${String(e.message).replaceAll(token, 'token')})`);
      }
      if (why.final) throw why;
      if (i === 4 || rest > 90000) throw (down = why);
      await new Promise((go) => setTimeout(go, rest));
    }
  };
  return {
    text: (chat, text) => call('sendMessage', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }) }),
    file: (chat, name, content, caption) => {
      const form = new FormData();
      form.set('chat_id', chat);
      form.set('caption', caption);
      form.set('document', new Blob([content], { type: 'text/csv' }), name);
      return call('sendDocument', { body: form });
    },
  };
}

/** The day in New York, and the Monday its week began. 1970-01-01 was a Thursday. */
const newYorkDay = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
const mondayOf = (day) => addDays(day, -((toDay(day) + 3) % 7));

/** record: what has gone out before, kept up to date here. save: called whenever it changes. Returns what Telegram didn't take. */
export async function after({ news, leadsFile, env, record = {}, save = () => {}, now = new Date(), send = fetch, pause, log = console.log }) {
  const missed = [];
  const attempt = async (what, job, important = true) => {
    try { await job(); log(`Sent: ${what}`); return true; } catch (e) {
      log(`${env.GITHUB_ACTIONS ? '::warning::' : ''}Could not send ${what}. ${e.message}`);
      if (important) missed.push({ what, why: e.message });
      return false;
    }
  };
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHANNEL: channel, TELEGRAM_OWNER_CHAT: owner } = env;
  const tg = token ? makeTelegram(token, { send, pause }) : null;

  if (tg && channel) {
    const chat = /^-?\d+$/.test(channel) ? channel : `@${channel.replace(/^@/, '')}`;
    // Just switched on: whatever the site already showed counts as told.
    if (!record.closures) { record.closures = news.told; record.week = news.week?.told; save(record); }
    for (const { text, keys } of closureMessages(news.closures)) {
      if (!await attempt(`${plural(keys.length, 'closure')} to the Telegram channel`, () => tg.text(chat, text))) continue;
      record.closures = [...record.closures.filter((k) => k.slice(-10) >= news.keepFrom), ...keys];
      save(record);
    }
    if (news.week && news.week.to > (record.week || '')) {
      const text = `<b>This week’s report is out</b>\n${plural(news.week.closures, 'restaurant')} ordered closed${news.week.soFar ? ' so far' : ''}, ${fmtSpan(news.week.from, news.week.to)}.\n<a href="${esc(news.week.url)}">Read it</a>`;
      if (await attempt('the weekly report to the Telegram channel', () => tg.text(chat, text))) { record.week = news.week.to; save(record); }
    }
  }

  // The leads go out once a week, with the first update from Monday on. If that one fails, the next one sends them.
  const monday = mondayOf(newYorkDay(now));
  if (tg && owner && (env.SEND_LEADS === '1' || !(record.leads?.monday >= monday))) {
    const { count, from, to, listed } = news.leads;
    const job = async () => {
      if (!count) return tg.text(owner, 'The city hasn’t published any new pest citations since the last list.');
      const late = toDay(to) - toDay(from) > 6 ? ' The older ones have only now appeared in the city’s records.' : '';
      return tg.file(owner, `pest-leads-${newYorkDay(now)}.csv`, await fs.promises.readFile(leadsFile), `${plural(count, 'restaurant')} newly cited for pests, inspected ${fmtSpan(from, to)}.${late}`);
    };
    if (await attempt('the weekly pest leads to the owner', job)) { record.leads = { monday, listed }; save(record); }
  }

  if (!news.hidden && news.changed.length) {
    const host = new URL(news.siteUrl).hostname;
    await attempt(`${news.changed.length} changed pages to search engines`, async () => {
      const res = await send('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${news.siteUrl}${INDEXNOW_KEY}.txt`, urlList: news.changed }), signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`IndexNow answered ${res.status}`);
    }, false);
  }
  return missed;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = path.resolve(import.meta.dirname, '..'), work = path.join(root, 'work');
  const missed = await after({
    news: JSON.parse(fs.readFileSync(path.join(work, 'news.json'), 'utf8')), leadsFile: path.join(work, 'pest-leads.csv'), env: process.env,
    record: readSent(root), save: (record) => writeSent(root, record),
  });
  // report.sh turns this into an issue, because nobody reads the log of an update that worked.
  if (missed.length) {
    const why = [...new Set(missed.map((m) => m.why))];
    fs.writeFileSync(path.join(work, 'unsent.txt'), `Telegram didn’t take ${list(missed.map((m) => m.what))}.\n\n${why.map((w) => `> ${w}`).join('\n')}\n\nNothing is lost yet. Every update tries again, for 30 days. If the reason is about the chat, the channel or being unauthorized, check the three Telegram secrets, which the README explains.`);
  }
}
