// The record of what has gone out on Telegram, in data/sent/telegram.json.
// It changes only once Telegram has confirmed a message. Whatever didn't go out
// is therefore tried again at the next update, and nothing goes out twice.
import fs from 'node:fs';
import path from 'node:path';

const fileIn = (root) => path.join(root, 'data/sent/telegram.json');

/** Empty until Telegram is switched on. A damaged record starts again rather than stopping the site. */
export function readSent(root, warn = () => {}) {
  try {
    return JSON.parse(fs.readFileSync(fileIn(root), 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') warn('The record of sent Telegram messages could not be read, so it starts again from today.');
    return {};
  }
}

export function writeSent(root, record) {
  fs.mkdirSync(path.dirname(fileIn(root)), { recursive: true });
  fs.writeFileSync(fileIn(root), `${JSON.stringify(record, null, 1)}\n`);
}

export const closureKey = (c) => `${c.p.id}-${c.d}`;

/** Closures nobody has been told about yet. When the city files the first day of a known closure late, that isn't news. */
export function untold(closures, told, since) {
  const days = new Map();
  for (const key of told) {
    const id = key.slice(0, -11);
    if (!days.has(id)) days.set(id, []);
    days.get(id).push(key.slice(-10));
  }
  const known = (c) => (days.get(String(c.p.id)) || []).some((d) => d === c.d || (d > c.d && (!c.re || d < c.re)));
  return closures.filter((c) => c.d >= since && !known(c));
}
