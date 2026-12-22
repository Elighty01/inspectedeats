// The watchlist. It lives in the visitor's browser and nowhere else.
const KEY = 'inspected-eats-watchlist';

/** @returns {{i: number, n: string, d: string}[]} id, name, date of the latest inspection already seen */
export function saved() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((x) => Number.isInteger(x?.i)) : [];
  } catch { return []; }
}
export function store(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}
export function toggle(item) {
  const list = saved();
  const at = list.findIndex((x) => x.i === item.i);
  if (at >= 0) list.splice(at, 1); else list.unshift(item);
  return store(list);
}
