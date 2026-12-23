// Small 3D pictures for the top of list pages, made of the same pieces as the storefront.
// Shown on wide screens only, and skipped by screen readers: the page says the same in words.
import { esc } from '../shared/format.mjs';
import { lot } from '../shared/shop.mjs';

/** A few shops on a piece of sidewalk. shops: [name, shutter down?] */
export const corner = (shops) => (shops.length ? `<div class="corner">${shops.slice(0, 3).map(([name, shut]) => lot(name, shut)).join('')}</div>` : '');

/** Orders hanging from the kitchen rail. notes: [big, words, A | B | C | ''] */
export const orders = (notes) => (notes.length ? `<div class="orders">${notes.slice(0, 3).map(([big, words, r = '']) => `<div class="order${r ? ` r-${r}` : ''}"><b>${esc(big)}</b><span>${esc(words)}</span></div>`).join('')}</div>` : '');
