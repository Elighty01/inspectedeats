// The name, the grade and the points on the still picture of the shop are ordinary text, laid onto the sign, the
// card and the board. This works out the styles that put them there, from the same camera that took the picture.
import { REST, PLAY, SMALL, SHAPE, SMALL_SHAPE } from './shared/spots.mjs';

const rad = Math.PI / 180, n = (x) => Number(x.toFixed(3));
/** Middle, width and height in metres, and how a thing is turned and leans by itself (in degrees). */
const THINGS = { sign: [[0, 3.88, .129], 4.8, .56], card: [[-.89, 1.54, -.01], .82, 1.04], board: [[2.993, .575, 1.007], .62, .85, -17.19, 11.46] };

/** In these styles 1em is one metre. */
export function stillCss() {
  const scene = (at, v, names, shape = SHAPE) => {
    const t = v.turn * rad, e = v.tilt * rad, metre = 50 / Math.tan((v.lens * rad) / 2) / v.far / shape;
    return `${at}.flat{font-size:${n(metre)}cqw;perspective:${v.far}em}${names.map((k) => {
      const [[x, y, z], w, h, turn = 0, lean = 0] = THINGS[k], dx = x - v.x, dy = y - v.y, dz = z - v.z, out = Math.sin(t) * dx + Math.cos(t) * dz;
      return `${at}.on-${k}{width:${w}em;height:${h}em;margin:${n(-h / 2)}em 0 0 ${n(-w / 2)}em;transform:translate3d(${n(Math.cos(t) * dx - Math.sin(t) * dz)}em,${n(-(Math.cos(e) * dy - Math.sin(e) * out))}em,${n(Math.sin(e) * dy + Math.cos(e) * out)}em) rotateX(${-v.tilt}deg) rotateY(${n(-v.turn + turn)}deg)${lean ? ` rotateX(${lean}deg)` : ''}}`;
    }).join('')}`;
  };
  return `${scene('', REST, ['sign', 'card', 'board'])}${scene('.play ', PLAY, ['card'])}${scene('.lot ', SMALL, ['sign'], SMALL_SHAPE)}\n`;
}
