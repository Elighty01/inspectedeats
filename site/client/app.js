// Runs on every page: search suggestions, the storefront, watchlist buttons, sharing, list filters.
import { esc, range } from '../shared/format.mjs';
import { tile, glance } from '../shared/place.mjs';
import { base, findPlaces, findAreas, lineUrl, lineWhere } from './find.js';
import { saved, toggle } from './saved.js';
import { wireShops, shopOf, flyToWatchlist } from './shop.js';

wireShops();
/** On the front page the shop turns into whatever you are about to pick, and the words below it follow. */
const live = document.querySelector('[data-live] .shop'), line = document.querySelector('[data-live] .fact'), own = line?.innerHTML;
const preview = (p) => live && shopOf(live).become(p ? { sign: p[1], g: p[6], points: p[7], r: p[7] == null ? '' : range(p[7]), about: glance(p) } : undefined);
live?.addEventListener('become', (e) => { line.style.minHeight ||= `${line.getBoundingClientRect().height}px`; line.innerHTML = e.detail.about || own; }); // as high as before, so nothing below it moves

// ---- Search suggestions ----------------------------------------------------
let n = 0;
for (const input of document.querySelectorAll('input[data-suggest]')) {
  const id = `sug${n++}`;
  const box = document.createElement('ul');
  box.className = 'sug';
  box.id = id;
  box.hidden = true;
  box.setAttribute('role', 'listbox');
  box.setAttribute('aria-label', 'Suggestions');
  input.after(box);
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list' })) input.setAttribute(k, v);

  let current = -1, turn = 0, timer, found = [];
  const options = () => [...box.children];
  const show = (open) => { box.hidden = !open; input.setAttribute('aria-expanded', String(open)); if (!open) { mark(-1); preview(); } };
  const mark = (i) => {
    current = i;
    options().forEach((o, j) => o.setAttribute('aria-selected', String(i === j)));
    if (i >= 0) { input.setAttribute('aria-activedescendant', `${id}-${i}`); options()[i].scrollIntoView({ block: 'nearest' }); if (found[i]) preview(found[i]); } else input.removeAttribute('aria-activedescendant');
  };
  const update = async () => {
    const q = input.value.trim();
    const mine = ++turn;
    if (q.length < 2) return show(false);
    try {
      const [areas, { places }] = await Promise.all([findAreas(q), findPlaces(q, 7)]);
      if (mine !== turn) return;
      found = [...areas.map(() => null), ...places];
      const items = [
        ...areas.map((a) => `<a href="${base}${a[2]}" tabindex="-1"><b>${esc(a[0])}</b><span class="small">${esc(a[1])}</span></a>`),
        ...places.map((p) => `<a href="${lineUrl(p)}" tabindex="-1"><b>${esc(p[1])}</b><span class="small">${lineWhere(p)}</span>${tile(p[6])}</a>`),
      ];
      items.push(items.length
        ? `<a href="${base}search/?q=${encodeURIComponent(q)}" tabindex="-1">All results for “${esc(q)}”</a>`
        : '<a tabindex="-1" aria-disabled="true">No match. Try fewer letters, or part of the name.</a>');
      box.innerHTML = items.map((h, i) => `<li role="option" id="${id}-${i}" aria-selected="false">${h}</li>`).join('');
      mark(-1);
      show(true);
      preview(places[0]);
    } catch { show(false); }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 120); });
  input.addEventListener('focus', () => { if (input.value.trim().length > 1) update(); });
  input.addEventListener('keydown', (e) => {
    const list = options();
    // Escape puts the list away and leaves the words. Browsers empty a search box otherwise.
    if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); show(false); }
    else if (!box.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      mark((current + step + (current < 0 && step < 0 ? 1 : 0) + list.length) % list.length);
    } else if (e.key === 'Enter' && !box.hidden && current >= 0) {
      const a = list[current].querySelector('a[href]');
      if (a) { e.preventDefault(); location.href = a.href; }
    }
  });
  box.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus so the click lands
  box.addEventListener('pointerover', (e) => { const p = found[options().indexOf(e.target.closest('li'))]; if (p) preview(p); });
  input.addEventListener('blur', () => setTimeout(() => show(false), 120));
}

// ---- Watchlist and share buttons ---------------------------------------------
export function wireButtons(scope = document) {
  const say = (b, words) => { (b.querySelector('span') || b).textContent = words; };
  for (const b of scope.querySelectorAll('[data-watch]')) {
    const draw = () => {
      const on = saved().some((x) => x.i === Number(b.dataset.watch));
      say(b, on ? 'On your watchlist' : 'Add to watchlist');
      b.setAttribute('aria-pressed', String(on));
    };
    draw();
    b.addEventListener('click', () => {
      if (!toggle({ i: Number(b.dataset.watch), n: b.dataset.name, d: b.dataset.d || '' })) say(b, 'Your browser blocked saving');
      else { draw(); if (b.getAttribute('aria-pressed') === 'true') flyToWatchlist(b); }
    });
  }
  for (const b of scope.querySelectorAll('[data-share]')) {
    b.addEventListener('click', async () => {
      const link = document.querySelector('link[rel=canonical]')?.href || location.href;
      const url = location.search.includes('id=') ? location.href : link;
      try {
        if (navigator.share) { await navigator.share({ title: document.title, url }); return; }
        await navigator.clipboard.writeText(url);
        say(b, 'Link copied');
      } catch (e) {
        if (e.name === 'AbortError') return;
        say(b, 'Copy the address above to share');
      }
      setTimeout(() => say(b, 'Share'), 2500);
    });
  }
}
wireButtons();

// ---- Inspection history: a column opens its visit in the list below ---------------
export function wireHistory(scope = document) {
  scope.querySelectorAll('.plot a[href^="#v"]').forEach((a) => a.addEventListener('click', (e) => {
    const visit = document.getElementById(a.hash.slice(1));
    if (!visit) return;
    e.preventDefault();
    if ('open' in visit) visit.open = true;
    document.querySelectorAll('.visit.here').forEach((v) => v.classList.remove('here'));
    visit.classList.add('here');
    visit.scrollIntoView({ block: 'center' });
    visit.querySelector('summary')?.focus({ preventScroll: true });
  }));
}
wireHistory();

// ---- Moving between pages: the name you pressed travels to the top of the next page --------
const named = (href) => { const u = new URL(href); return [...document.querySelectorAll('main a[href]')].find((a) => a.href === u.href && /\/r\//.test(u.pathname) && a.getBoundingClientRect().bottom > 0 && a.getBoundingClientRect().top < innerHeight); };
/** Marks the link for one move. The browser may call the move off, and nothing is lost when it does. */
const carry = (move, find) => {
  if (!move) return;
  move.ready.catch(() => {});
  const a = find();
  const clear = () => { if (a) a.style.viewTransitionName = ''; };
  if (a) a.style.viewTransitionName = 'place';
  move.finished.then(clear, clear);
};
addEventListener('pageswap', (e) => carry(e.viewTransition, () => {
  const to = e.activation?.entry?.url;
  return to && named(to);
}));
addEventListener('pagereveal', (e) => carry(e.viewTransition, () => {
  const from = globalThis.navigation?.activation?.from?.url;
  return from && !document.querySelector('.place-top h1') && named(from);
}));

// ---- Borough filter on lists -----------------------------------------------------
for (const f of document.querySelectorAll('[data-filter]')) {
  f.hidden = false;
  f.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    f.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelectorAll('main .rows > li[data-b]').forEach((li) => { li.hidden = !!b.dataset.b && li.dataset.b !== b.dataset.b; });
  });
}

// ---- Filter and sort on full restaurant lists -----------------------------------------
for (const t of document.querySelectorAll('[data-tools]')) {
  const list = t.parentElement.querySelector('.places');
  const items = [...list.children].map((li) => ({ li, text: li.textContent.toLowerCase(), name: li.firstElementChild.textContent, s: li.dataset.s === '' ? null : Number(li.dataset.s), d: li.dataset.d }));
  const [input] = t.querySelectorAll('input');
  const [select] = t.querySelectorAll('select');
  const count = t.querySelector('span');
  const sorters = {
    name: (a, b) => a.name.localeCompare(b.name),
    new: (a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0),
    high: (a, b) => (b.s ?? -1) - (a.s ?? -1),
    low: (a, b) => (a.s ?? 999) - (b.s ?? 999),
  };
  t.hidden = false;
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    for (const x of items) { x.li.hidden = !!q && !x.text.includes(q); if (!x.li.hidden) shown++; }
    count.textContent = q ? `${shown} of ${items.length}` : '';
  };
  input.addEventListener('input', draw);
  select.addEventListener('change', () => { items.sort(sorters[select.value]); list.append(...items.map((x) => x.li)); });
}

// ---- Empty ad boxes --------------------------------------------------------------------
// If the ad code never loads (an ad blocker, or a network problem), remove the gap it leaves.
const adBoxes = document.querySelectorAll('.ad');
if (adBoxes.length) addEventListener('load', () => setTimeout(() => { if (!window.adsbygoogle?.loaded) adBoxes.forEach((a) => { a.hidden = true; }); }, 5000));
