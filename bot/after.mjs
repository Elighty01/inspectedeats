// Runs once the new version is online: posts to Telegram, sends the owner the
// weekly leads, and tells search engines which pages changed. Each part is
// skipped unless it has been switched on, and none of them can break the site.
import fs from 'node:fs';
import path from 'node:path';
import { esc, plural, fmtDay, fmtSpan, BOROUGHS, lower } from '../site/shared/format.mjs';

export const INDEXNOW_KEY = '5e0b1c7a94d24f3fb6a28d9c41f7e350';

/** Splits a long list into Telegram-sized messages (4,096 characters at most). */
export function closureMessages(list) {
  if (!list.length) return [];
  const out = [];
  let text = `<b>${plural(list.length, 'restaurant')} ordered closed by the city</b>\n`;
  for (const c of list) {
    const found = c.found.filter(Boolean).map((f, i) => (i ? lower(f) : f)).join(', ');
    const item = `\n<a href="${esc(c.url)}">${esc(c.name)}</a>\n${esc(c.addr)}, ${BOROUGHS[c.boro].name}. ${fmtDay(c.d)}.${found ? ` ${esc(found)}.` : ''}\n`;
    if (text.length + item.length > 3900) { out.push(text); text = ''; }
    text += item;
  }
  out.push(text);
  return out;
}

export function makeTelegram(token, send = fetch) {
  const call = async (method, body) => {
    const res = await send(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', ...body, signal: AbortSignal.timeout(30000) });
    const j = await res.json().catch(() => ({}));
    if (!j.ok) throw new Error(`Telegram: ${j.description || res.status}`);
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

export async function after({ news, leadsFile, env, now = new Date(), send = fetch, log = console.log }) {
  const attempt = async (what, job) => {
    try { await job(); log(`Sent: ${what}`); } catch (e) { log(`${env.GITHUB_ACTIONS ? '::warning::' : ''}Could not send ${what}. ${e.message}`); }
  };
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHANNEL: channel, TELEGRAM_OWNER_CHAT: owner } = env;
  const tg = token ? makeTelegram(token, send) : null;

  if (tg && channel) {
    const chat = /^-?\d+$/.test(channel) ? channel : `@${channel.replace(/^@/, '')}`;
    for (const m of closureMessages(news.closures)) await attempt('new closures to the Telegram channel', () => tg.text(chat, m));
    if (news.week?.isNew) await attempt('the weekly report to the Telegram channel', () => tg.text(chat, `<b>This week’s report is out</b>\n${plural(news.week.closures, 'restaurant')} ordered closed, ${fmtSpan(news.week.from, news.week.to)}.\n<a href="${esc(news.week.url)}">Read it</a>`));
  }

  // Mondays, New York time, on the morning run only.
  const part = (o) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...o }).format(now);
  const monday = part({ weekday: 'short' }) === 'Mon' && Number(part({ hour: 'numeric', hourCycle: 'h23' })) < 12;
  if (tg && owner && (monday || env.SEND_LEADS === '1')) {
    await attempt('the weekly pest leads to the owner', async () => tg.file(owner, `pest-leads-${news.leads.to}.csv`, await fs.promises.readFile(leadsFile), `${plural(news.leads.count, 'restaurant')} cited for pests, ${fmtSpan(news.leads.from, news.leads.to)}.`));
  }

  if (!news.hidden && news.changed.length) {
    const host = new URL(news.siteUrl).hostname;
    await attempt(`${news.changed.length} changed pages to search engines`, async () => {
      const res = await send('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${news.siteUrl}${INDEXNOW_KEY}.txt`, urlList: news.changed }), signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`IndexNow answered ${res.status}`);
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const work = path.resolve(import.meta.dirname, '../work');
  await after({ news: JSON.parse(fs.readFileSync(path.join(work, 'news.json'), 'utf8')), leadsFile: path.join(work, 'pest-leads.csv'), env: process.env });
}
