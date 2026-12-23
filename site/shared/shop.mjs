// The 3D pieces, used when the pages are built and in the visitor's browser:
//  storefront  a shop with the grade card in its window, and two doors that open on the latest inspection
//  stairs      the city's points scale as three steps, with a flag at the score
//  lot         a small shop for the street of closures, with its shutter up or down
// They are pictures, so screen readers skip them. The same facts always stand beside them in words.
import { esc, range, pts } from './format.mjs';

/** Letters on the sign get smaller as the name gets longer. */
const signSize = (n) => (n <= 11 ? 31 : n <= 17 ? 26 : n <= 24 ? 21 : n <= 44 ? 17 : 13.5);

/** What stands on the card: a letter, or a few words. */
export const cardFace = (g) => ('ABC'.includes(g)
  ? `<span class="letter ${g}">${g}</span>`
  : `<span class="letter words">${{ X: 'Closed', P: 'Grade pending', N: 'Not graded yet' }[g]}</span>`);

/**
 * @param {string} sign     the name over the door
 * @param {string} g        what is in the window: A, B, C, P (pending), N (none yet) or X (closed)
 * @param {string|number|null} points  null when there is no full inspection
 * @param {string} r        range of those points: A, B or C
 * @param {string[]} items  what was found, in a few words each
 * @param {string} note     the line under the points
 */
export const storefront = ({ sign, g, points = null, r = '', items = [], more = 0, none = 'No violations found', note = r ? `${r} range` : '', cls = '', extra = '' }) => `<div class="shop g-${g}${cls ? ` ${cls}` : ''}" aria-hidden="true" data-shop><div class="stage">
<div class="scene"><div class="ground"><b></b><i></i><i></i></div><div class="wall l"></div><div class="wall r"></div><div class="roof"></div><div class="pane-back"></div><div class="room"><b class="bk"></b><b class="lw"></b><b class="rw"></b><b class="fl"></b><b class="ce"></b></div><div class="face"></div><div class="wincard"><div class="card">${cardFace(g)}</div></div><div class="pane"></div><div class="leaf a"><i></i><b></b></div><div class="leaf b"><i></i><b></b></div><div class="rail"></div></div>
<div class="scene"><div class="cornice"></div><div class="sill"></div><div class="board" style="--fs:${signSize(sign.length)}"><span>${esc(sign)}</span></div><div class="hang"><div class="ticket">${points == null
    ? '<p class="none">No full inspection on record yet</p>'
    : `<p class="points r-${r}${String(points).length > 2 ? ' wide' : ''}"><b>${points}</b> ${points === 1 ? 'point' : 'points'}</p><p class="scale">${note}</p>${items.length ? `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}${more ? `<li class="more">and ${more} more</li>` : ''}</ul>` : none ? `<p class="none">${none}</p>` : ''}`}</div></div><div class="awning3"><b></b><i></i></div>${extra}</div>
</div></div>`;

/** Where a score stands on the stairs, in percent. The last step runs to 60 points and holds everything above. */
export const stairAt = (score) => Math.round((Math.min(Math.max(score, 0), 60) / 60) * 1000) / 10;

export const stairs = (score, { label = pts(score), extra = '' } = {}) => `<div class="stairs on-${range(score)}" style="--at:${stairAt(score)}%" role="img" aria-label="${label} on the city’s scale. A is 0 to 13 points, B is 14 to 27, C is 28 or more."><div class="st a"><b>A</b><span>0 to 13</span></div><div class="st b"><b>B</b><span>14 to 27</span></div><div class="st c"><b>C</b><span>28 or more</span></div><div class="flag${stairAt(score) > 72 ? ' left' : ''}"><span>${label}</span></div>${extra}</div>`;

/** One shop in the street of closures. Down: still closed. Up: open again. */
export const lot = (name, shut) => `<div class="lot ${shut ? 'down' : 'up'}" aria-hidden="true"><div class="lot3"><i class="l-wall"></i><i class="l-roof"></i><div class="l-face"><span class="l-name${name.length > 26 ? ' s' : ''}">${esc(name)}</span><div class="l-open"><i class="roll">${shut ? '<b>Closed</b>' : ''}</i></div></div><div class="l-awn"><b></b><i></i></div></div></div>`;
