// The 3D pieces, used when the pages are built and in the visitor's browser:
//  storefront  the shop: a still picture with the name, the grade and the points on it, and a pin on everything
//              the inspector found. site/client/shop.js replaces the still with the real thing
//  stairs      the city's points scale as three steps, with a flag at the score
//  lot         a small shop for the street of closures, with its shutter up or down
import { esc, range, pts } from './format.mjs';
import { REST, PLAY, SHAPE, SPOTS, project, spread } from './spots.mjs';

/** What stands on the card: a letter, or a few words. */
export const cardFace = (g) => ('ABC'.includes(g)
  ? `<span class="letter ${g}">${g}</span>`
  : `<span class="letter words">${{ X: 'Closed', P: 'Grade pending', N: 'Not graded yet' }[g]}</span>`);

// How wide each letter of the sign's typeface is, in hundredths of its size.
const WIDE = {}; for (const [w, letters] of Object.entries({ 31: "/ijl|'", 32: ' `', 35: ',.;:!()I"-*', 48: 'frt', 66: 'z1_', 72: '$?svy7Jk', 76: 'Lhnu#bdpqx+=~', 79: '24aeocg03569', 86: '8FTEPZS', 92: 'VBYADRCXK', 100: 'UHN&GOQ', 108: 'w', 116: 'Mm%', 123: 'W@' })) for (const c of letters) WIDE[c] = Number(w);
const wide = (t) => [...t].reduce((n, c) => n + (WIDE[c] ?? 82), 0) / 100;
/** The name on one, two or three lines, whichever lets the letters be largest. Sizes in metres: the sign is 4.8 wide and .56 high. */
export function signLines(name) {
  const words = name.trim().replace(/\/(?=\S)/g, '/ ').split(/\s+/); let best = { size: 0, lines: [name] };
  for (const [n, most] of [[1, .367], [2, .243], [3, .165]]) {
    if (words.length < n) break; let widest = Math.max(...words.map(wide)), lines;
    for (;; widest *= 1.03) { lines = ['']; for (const w of words) { const next = lines.at(-1) ? `${lines.at(-1)} ${w}` : w; if (wide(next) <= widest || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(w); } if (lines.length <= n) break; }
    const size = Math.min(most, 4.5 / Math.max(...lines.map(wide), .1)); if (size > best.size * 1.06) best = { size: Math.round(size * 1000) / 1000, lines };
  }
  return best;
}

const onSign = (name) => { const { size, lines } = signLines(name); return `<div class="on-sign"><span style="font-size:${size}em">${lines.map(esc).join('<br>')}</span></div>`; };

/** Where the pins stand in the still picture, in hundredths of its width. */
export const pinsAt = (names, view = REST) => spread(names.map((n) => { const [x, y] = project(view, SPOTS[n].at); return [x * 100, (y * 100) / SHAPE]; }), view === REST ? 6.4 : 9.4).map((p) => p.map((n) => n.toFixed(1)));

/**
 * @param {string} base   address of the site's front page
 * @param {string} sign   the name over the door
 * @param {string} g      what is in the window: A, B, C, P (pending), N (none yet) or X (closed)
 * @param {string|number|null} points  null when there is no full inspection
 * @param {string} r      range of those points: A, B or C
 * @param {{spot: string, t: string, k: string, crit?: boolean, href?: string, x?: string, p?: number}[]} pins
 *   what was found: the place (see spots.mjs), its name, the kind of picture, and either a link or, in the game, its points
 * @param {string} none   what to say inside when there are no pins, other than that nothing was wrong
 * @param {boolean} play  the closer view for "You are the inspector"
 */
export function storefront({ base, sign, g, points = null, r = '', pins = [], none = '', cls = '', play = false }) {
  const at = pinsAt(pins.map((p) => p.spot), play ? PLAY : REST);
  const mark = (p, i) => {
    const same = `class="pin${p.crit ? ' crit' : ''}" data-spot="${p.spot}" aria-label="${esc(p.t)}"${p.x ? ` data-x="${esc(p.x)}"` : ''} style="--x:${at[i][0]};--y:${at[i][1]}"`, picture = `<svg class="icon" aria-hidden="true"><use href="${base}img/icons.svg#k-${p.k}"/></svg>`;
    return p.p ? `<button type="button" ${same} data-p="${p.p}" aria-pressed="false">${picture}</button>` : `<a ${same} href="${p.href}">${picture}</a>`;
  };
  return `<div class="shop g-${g}${play ? ' play' : ''}${cls ? ` ${cls}` : ''}" data-shop data-sign="${esc(sign)}" data-g="${g}"${points == null ? '' : ` data-points="${points}" data-r="${r}"`}${none ? ` data-none="${esc(none)}"` : ''}><div class="stage"><div class="flat" aria-hidden="true"><i class="still"></i><i class="still up"></i>${play ? '' : onSign(sign)}<div class="on-card">${cardFace(g)}</div>${play ? '' : `<div class="on-board">${points == null ? '<p>No full inspection yet</p>' : `<p class="points r-${r}${String(points).length > 2 ? ' wide' : ''}"><b>${points}</b> ${points === 1 ? 'point' : 'points'}</p>`}</div>`}</div>${pins.length ? `<div class="pins" role="group" aria-label="${play ? 'Problems in the kitchen' : 'In the kitchen'}">${pins.map(mark).join('')}</div>` : ''}</div></div>`;
}

/** Where a score stands on the stairs, in percent. The last step runs to 60 points and holds everything above. */
export const stairAt = (score) => Math.round((Math.min(Math.max(score, 0), 60) / 60) * 1000) / 10;

export const stairs = (score, { label = pts(score), extra = '' } = {}) => `<div class="stairs on-${range(score)}" style="--at:${stairAt(score)}%" role="img" aria-label="${label} on the city’s scale. A is 0 to 13 points, B is 14 to 27, C is 28 or more."><div class="st a"><b>A</b><span>0 to 13</span></div><div class="st b"><b>B</b><span>14 to 27</span></div><div class="st c"><b>C</b><span>28 or more</span></div><div class="flag${stairAt(score) > 72 ? ' left' : ''}"><span>${label}</span></div>${extra}</div>`;

/** One shop in the street of closures. Down: still closed. Up: open again. */
export const lot = (name, shut) => `<div class="lot ${shut ? 'down' : 'up'}" aria-hidden="true"><div class="flat"><i class="still"></i>${onSign(name)}</div></div>`;
