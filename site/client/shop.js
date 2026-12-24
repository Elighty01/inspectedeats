// Brings the shops to life. The front rolls up, the lamps come on, and a pin drops on everything the inspector
// found. You can turn the shop round, step inside, and walk from one finding to the next.
// Until the graphics are ready, and where they can't run, the still picture does the same job, only flat.
import { SPOTS, REST, INSIDE, PLAY, eyeOf, project, spread, hidden } from '../shared/spots.mjs';
import { plural } from '../shared/format.mjs';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const base = document.documentElement.dataset.base;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** A value that moves the way a spring does. bounce: 1 settles without overshooting, less swings back and forth. fine: when it counts as still. */
class Spring {
  constructor(x, speed = 12, bounce = 1, fine = 4e-4) { Object.assign(this, { x, goal: x, v: 0, speed, bounce, fine }); }
  to(goal, now = calm.matches) { this.goal = goal; if (now) { this.x = goal; this.v = 0; } }
  step(dt) {
    for (let t = dt; t > 0; t -= .004) { const h = Math.min(t, .004); this.v += (this.speed ** 2 * (this.goal - this.x) - 2 * this.bounce * this.speed * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.goal - this.x) + Math.abs(this.v) * .1 > this.fine) return true;
    const moved = this.x !== this.goal; this.x = this.goal; this.v = 0; return moved;
  }
}

// ---- One clock for all shops. It stops as soon as nothing moves. ------------------------------------------------------
// Dots per pixel: for a picture that stands still, and for pictures in motion, which may be coarser on a slow machine.
const SHARP = Math.min(devicePixelRatio || 1, 2);
const moving = new Set(); let frame = 0, last = 0, slow = 0, detail = SHARP;
function tick(t) {
  const gap = t - (last || t - 16); last = t; frame = 0;
  slow = gap > 34 && gap < 400 ? slow + 1 : Math.max(0, slow - .5); if (slow > 12 && detail > .6) { detail = Math.max(.6, detail * .75); slow = 0; }
  for (const s of [...moving]) if (!s.step(Math.min(gap / 1000, .05))) moving.delete(s);
  if (moving.size) frame ||= requestAnimationFrame(tick); else last = 0;
}
const wake = (s) => { moving.add(s); frame ||= requestAnimationFrame(tick); };
const rest = () => new Promise((r) => setTimeout(r));

// ---- The graphics: code and light map are fetched once, when the first shop comes near ---------------------------------
/** Loads a picture ready for use. Most browsers unpack it on the side, so the page doesn't have to wait. */
async function picture(url) {
  try { return await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { const i = new Image(); i.src = url; await i.decode(); return i; }
}
let parts;
const getParts = () => (parts ||= (async () => {
  const [{ engine }, art, { LIGHT }] = await Promise.all([import('./engine.js'), import('./art.js'), import('./places.js'), ...['900 60px Archivo', '800 60px Archivo', '700 40px "Source Sans"'].map((f) => document.fonts.load(f))]);
  return { engine, art, light: await picture(base + LIGHT) };
})());
const linear = (c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const BUTTON = { back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' };
const arrow = (way) => `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="${BUTTON[way]}"/></svg>`;

const shops = new WeakMap();
export const shopOf = (el) => shops.get(el);

export class Shop {
  constructor(el) {
    shops.set(el, this);
    this.el = el; this.stage = el.querySelector('.stage'); this.flat = el.querySelector('.flat'); this.play = el.classList.contains('play');
    const { sign, g, points, r } = el.dataset; this.data = { sign, g, points: points ?? null, r }; this.own = this.data;
    this.pins = [...el.querySelectorAll('.pin')].map((p) => ({ el: p, spot: p.dataset.spot, t: p.getAttribute('aria-label'), x: p.dataset.x, pop: new Spring(0, 15, .55) }));
    this.at = -1; // where the visitor is: -1 across the street, 0 inside, 1 and up at a pin
    const v = this.home = this.play ? PLAY : REST;
    this.cam = Object.fromEntries(Object.keys(v).map((k) => [k, new Spring(k === 'far' ? Math.log(v.far) : v[k], 5.4)]));
    this.turn = new Spring(0, 11); this.tilt = new Spring(0, 11); this.shift = new Spring(0, 14);
    this.open = new Spring(0, 7.5, .72); this.lamp = new Spring(0, 16); this.shut = new Spring(g === 'X' ? 1 : 0, 8, .78);
    this.signTurn = new Spring(0, 7.5, .8); this.cardTurn = new Spring(0, 8, .62); this.swing = new Spring(0, 5.6, .13, 3e-3); this.count = new Spring(0, 7);
    this.near2 = { k: new Spring(1, 6), x: new Spring(.5, 6), y: new Spring(.5, 6) }; // the still picture: how much larger, and around which point
    this.timers = []; this.near = false; this.lost = 0; this.size();
    new ResizeObserver(() => { this.size(); wake(this); }).observe(this.stage);
    new IntersectionObserver(([e]) => { this.near = e.isIntersecting; if (this.near) wake(this); }, { rootMargin: '60px' }).observe(el);
    if (!this.play) this.bar();
    this.hands();
    el.classList.add('live');
    // Fetch the graphics when the shop is close to the screen, but never before the page itself is there.
    const start = () => new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); this.begin(); } }, { rootMargin: '500px' }).observe(el);
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }

  size() { const b = this.stage.getBoundingClientRect(); if (b.width) { this.w = b.width; this.h = b.height; } this.room = (this.pins[0]?.el.offsetWidth || 32) + 5; }

  async begin() {
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
    // Phones may take the graphics away from a page in the background. The still picture steps in until they are back.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost++; this.flatten(); });
    canvas.addEventListener('webglcontextrestored', () => this.furnish(canvas).catch(() => this.flatten()));
    try {
      if (navigator.connection?.saveData) throw new Error('Saving data');
      await this.furnish(canvas);
    } catch { this.flatten(); }
    // The opening waits until the visitor can see it.
    new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); this.arrive(); } }, { threshold: .35 }).observe(this.stage);
  }

  /** Gets the real thing ready, and puts it in place of the still picture. */
  async furnish(canvas) {
    const { lost } = this, { engine, art, light } = await getParts(), e = await engine(canvas, light, { weak: !!globalThis.drawAnyway }), shown = this.data;
    const own = ({ sign, g, points, r }) => ({ sign: art.sign(sign), card: art.card(g), plate: art.plate(g !== 'X'), board: art.board(points, r) }), print = (pictures) => { for (const name in pictures) e.print(name, pictures[name]); };
    this.art = art; this.field = (getComputedStyle(this.el).getPropertyValue('--field').match(/[\da-f]{2}/gi) || ['ff', 'c7', '2e']).map((x) => linear(parseInt(x, 16) / 255));
    print({ prints: art.prints() }); await rest(); print({ notice: art.notice() }); await rest(); print(own(shown)); await rest();
    if (!canvas.isConnected) this.flat.after(canvas); await e.warm(this.picture);
    if (lost !== this.lost) return; // the graphics went away meanwhile, and everything starts over when they are back
    if (this.data !== shown) print(own(this.data)); // somebody has searched meanwhile
    const { points, r } = this.data;
    this.engine = e; this.chalked = `${points}${r}`; this.score(points); this.paint(); await new Promise(requestAnimationFrame); this.el.classList.remove('plain'); this.el.classList.add('real');
  }
  flatten() { this.engine = null; this.el.classList.remove('real'); this.el.classList.add('plain'); this.closer(); wake(this); }

  /** Sets the lamps swinging. */
  push(v) { if (!calm.matches) this.swing.v += v; }
  later(ms, job) { const go = () => { job(); wake(this); }; if (calm.matches) go(); else this.timers.push(setTimeout(go, ms)); }
  hush() { this.timers.forEach(clearTimeout); this.timers = []; }

  /** The front rolls up, the lamps flicker on and swing, and the pins drop. */
  arrive() {
    if (this.here) return; this.here = true;
    this.later(this.engine ? 260 : 60, () => { this.open.to(1); this.el.classList.add('open'); this.push(.16); });
    if (this.data.g === 'X') { this.later(500, () => this.drop()); return; }
    this.later(620, () => { this.lamp.to(.7, true); }); this.later(690, () => { this.lamp.to(.1, true); }); this.later(800, () => { this.lamp.to(1); }); this.later(900, () => this.drop());
  }
  /** Pins fall into place one after another. At a closed restaurant they wait behind the shutter. */
  drop() { this.pins.forEach((p, i) => this.later(i * 75, () => p.pop.to(this.showing))); }
  /** Pins belong to the shop's own inspection. While it plays another restaurant they stay away. */
  get showing() { return this.play || this.data === this.own ? 1 : 0; }

  // ---- Going places ----------------------------------------------------------------------------------------------------
  /** i: -1 back across the street, 0 inside, 1 and up to a pin. by: what caused it, 'press' or 'scroll'. */
  go(i, by = 'press') {
    i = clamp(i, -1, this.pins.length); if (i === this.at) return; if (this.data !== this.own && !this.play) this.become(); this.at = i;
    if (i >= 0 && !this.here) { this.hush(); this.here = true; this.open.to(1); this.el.classList.add('open'); if (this.data.g !== 'X') this.lamp.to(1); this.drop(); }
    this.aim(i < 0 ? this.home : i ? SPOTS[this.pins[i - 1].spot].view : INSIDE);
    if (this.data.g === 'X') this.shut.to(i < 0 ? 1 : 0);
    this.el.classList.toggle('in', i >= 0); this.el.classList.toggle('at', i > 0); this.pins.forEach((p, j) => p.el.classList.toggle('now', j === i - 1)); this.size();
    this.tell(by); this.el.dispatchEvent(new CustomEvent('walk', { bubbles: true, detail: { at: i, by } })); wake(this);
  }
  aim(v) { for (const k in v) this.cam[k].to(k === 'far' ? Math.log(v.far) : v[k]); this.turn.to(0); this.tilt.to(0); this.push(.05); if (!this.engine) this.closer(); }

  /** The row under the picture: a way in, and once inside the finding, the way on and the way out. */
  bar() {
    const b = this.row = document.createElement('div'); b.className = 'walk'; const n = this.pins.length;
    b.innerHTML = `<button type="button" class="btn plain enter">${this.data.g === 'X' ? 'Look behind the shutter' : 'Step inside'}</button><span class="small">or drag to turn it round</span><div class="there" hidden><button type="button" class="btn plain leave">Step back</button><p aria-live="polite"><b></b><span></span></p><button type="button" class="nav prev" aria-label="Previous">${arrow('back')}</button><button type="button" class="nav next" aria-label="Next">${arrow('next')}</button></div>`;
    this.el.append(b); const on = (c, job) => b.querySelector(c).addEventListener('click', job);
    on('.enter', () => { this.go(0); b.querySelector(n ? '.next' : '.leave').focus({ preventScroll: true }); }); on('.leave', () => { this.go(-1); b.querySelector('.enter').focus({ preventScroll: true }); });
    on('.prev', () => this.go(this.at - 1 < 0 ? 0 : this.at - 1)); on('.next', () => this.go(this.at === n ? 0 : this.at + 1));
    this.el.addEventListener('keydown', (e) => { if (this.at < 0) return; if (e.key === 'Escape') { this.go(-1); b.querySelector('.enter').focus({ preventScroll: true }); } else if (e.key === 'ArrowRight') this.go(this.at === n ? 0 : this.at + 1); else if (e.key === 'ArrowLeft') this.go(Math.max(0, this.at - 1)); });
  }
  /** Says where you are. Out loud only when you pressed something, not while you read down the page. */
  tell(by) {
    if (!this.row) return; this.row.querySelector('p').setAttribute('aria-live', by === 'press' ? 'polite' : 'off'); const inside = this.at >= 0, n = this.pins.length, p = this.pins[this.at - 1], [enter, hint, there] = this.row.children, [title, note] = there.querySelector('p').children;
    enter.hidden = hint.hidden = inside; there.hidden = !inside; there.querySelectorAll('.nav').forEach((x) => { x.hidden = !n; }); there.querySelector('.prev').disabled = this.at < 1; if (!inside) return;
    title.textContent = p ? p.t : n ? `${plural(n, 'thing')} found` : this.el.dataset.none ? 'No details' : 'A clean kitchen'; note.textContent = p ? p.x || `${this.at} of ${n}` : n ? 'Press a pin' : this.el.dataset.none || 'No violations found';
  }

  // ---- Hands on it --------------------------------------------------------------------------------------------------------
  hands() {
    const { stage } = this; let from = null, dragged = false;
    this.pins.forEach((p, i) => p.el.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); return; } if (this.play) return; e.preventDefault(); this.go(this.at === i + 1 ? 0 : i + 1); }));
    stage.addEventListener('dragstart', (e) => e.preventDefault());
    stage.addEventListener('pointerdown', (e) => { if (e.button) return; from = { x: e.clientX, y: e.clientY, turn: this.turn.goal, tilt: this.tilt.goal, id: e.pointerId, t: e.timeStamp, v: 0 }; dragged = false; });
    stage.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!dragged) { if (Math.abs(dx) < 6) return; dragged = true; try { stage.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ } this.el.classList.add('held'); from.x += Math.sign(dx) * 6; }
      const free = this.at < 0 && !this.play, reach = free ? 1 : .32, before = this.turn.goal; let turn = from.turn - dx * (170 / this.w) * reach, tilt = from.tilt + dy * (60 / this.h) * reach * 1.4;
      if (!free) { turn = 20 * Math.tanh(turn / 20); tilt = 11 * Math.tanh(tilt / 11); } this.turn.to(turn, true); this.tilt.to(clamp(tilt, free ? -10 : -11, free ? 42 : 11), true);
      from.v = (turn - before) / Math.max(8, e.timeStamp - from.t); from.t = e.timeStamp; this.push(clamp((turn - before) * .012, -.2, .2)); wake(this);
    });
    const drop = (e) => {
      if (!from || e.pointerId !== from.id) return; const { v } = from; from = null; this.el.classList.remove('held');
      if (dragged) { setTimeout(() => { dragged = false; }, 0); if (!calm.matches && this.at < 0 && !this.play) this.turn.to(this.turn.goal + clamp(v * 170, -70, 70)); wake(this); }
      else if (e.type === 'pointerup' && !e.target.closest('.pin') && this.at < 0 && !this.play) this.go(0);
    };
    for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, drop);
    // A mouse near the shop turns it a little. When it leaves, the shop comes back the short way round.
    const area = this.el.closest('.front, .try') || this.el;
    if (matchMedia('(hover:hover)').matches) {
      area.addEventListener('pointermove', (e) => { if (from || e.pointerType === 'touch' || calm.matches || Math.abs(this.turn.goal) > 9) return; const b = stage.getBoundingClientRect(), k = this.at < 0 ? 1 : .4; this.turn.to(clamp((b.left + b.width / 2 - e.clientX) / innerWidth, -1, 1) * -9 * k); this.tilt.to(clamp((e.clientY - b.top - b.height / 2) / innerHeight, -1, 1) * 4.5 * k); wake(this); });
      area.addEventListener('pointerleave', () => { if (from) return; this.turn.x -= Math.round(this.turn.x / 360) * 360; this.turn.to(0); this.tilt.to(0); wake(this); });
    }
  }

  // ---- Becoming another restaurant: the sign and the card turn over, the board counts ------------------------------------
  /** next: { sign, g, points, r, about }, or nothing to go back to the shop's own. The words around the shop hear about it. */
  become(next = this.own) {
    const was = this.data; if (next.sign === was.sign && next.g === was.g && String(next.points) === String(was.points) && next.about === was.about) return; this.data = next; this.el.dataset.g = next.g;
    this.el.dispatchEvent(new CustomEvent('become', { detail: next }));
    if (!this.engine) { const f = this.flat, s = f.querySelector('.on-sign span'); if (s) s.textContent = next.sign; const l = f.querySelector('.letter'); if (l) { l.textContent = { X: 'Closed', P: 'Grade pending', N: 'Not graded yet' }[next.g] || next.g; l.className = `letter ${'ABC'.includes(next.g) ? next.g : 'words'}`; } }
    if (next.sign !== was.sign) this.signTurn.to(this.signTurn.goal - 2 * Math.PI); if (next.g !== was.g) this.flip();
    this.score(next.points, was.points); if (!this.play) { this.shut.to(next.g === 'X' ? 1 : 0); this.lamp.to(next.g === 'X' ? 0 : 1); if (this.engine) this.engine.print('plate', this.art.plate(next.g !== 'X')); }
    if (this.at >= 0 && !this.play) this.go(-1); if (this.here) this.pins.forEach((p) => p.pop.to(this.showing)); wake(this);
  }
  /** Turns the card over to the grade in this.data. */
  flip() { this.cardTurn.to(this.cardTurn.goal + 2 * Math.PI); wake(this); }
  score(to, from = to) { this.count.to(parseInt(from ?? to ?? 0, 10) || 0, true); if (to != null) this.count.to(parseInt(to, 10)); this.chalk(from == null || to == null ? to : from); }
  chalk(n) { if (this.engine && this.chalked !== `${n}${this.data.r}`) { this.chalked = `${n}${this.data.r}`; this.engine.print('board', this.art.board(n, this.data.r)); } }

  // ---- Drawing ----------------------------------------------------------------------------------------------------------------
  step(dt) {
    const c = Object.values(this.cam), all = [...c, this.turn, this.tilt, this.shift, this.open, this.lamp, this.shut, this.signTurn, this.cardTurn, this.swing, this.count, ...Object.values(this.near2), ...this.pins.map((p) => p.pop)];
    const half = [this.signTurn, this.cardTurn].map((s) => Math.floor(s.x / (2 * Math.PI) + .5)); let busy = false; for (const s of all) if (s.step(dt)) busy = true;
    if (this.engine) { // the new name and the new letter appear while their back is turned to you
      if (Math.floor(this.signTurn.x / (2 * Math.PI) + .5) !== half[0]) this.engine.print('sign', this.art.sign(this.data.sign)); if (Math.floor(this.cardTurn.x / (2 * Math.PI) + .5) !== half[1]) this.engine.print('card', this.art.card(this.data.g));
      const { points } = this.data; if (points != null) { const n = Math.round(this.count.x); this.chalk(n === parseInt(points, 10) ? points : n); }
    }
    if (this.near) this.paint(busy); return busy;
  }
  get view() { const v = {}; for (const k in this.cam) v[k] = this.cam[k].x; v.far = Math.exp(v.far); v.turn += this.turn.x; v.tilt = clamp(v.tilt + this.tilt.x, -3, 62); return v; }
  get picture() { const d = this.busy ? detail : SHARP; return { w: Math.round(this.w * d), h: Math.round(this.h * d), view: this.view, shift: this.shift.x, field: this.field, open: this.open.x, lamp: this.lamp.x, shut: this.shut.x, sign: this.signTurn.x, card: this.cardTurn.x, swing: this.swing.x * .5 }; }
  paint(busy = false) {
    this.busy = busy; const { w, h } = this; if (!w) return; const v = this.engine ? this.view : this.home, shift = this.engine ? this.shift.x : 0, { k, x: mx, y: my } = this.near2;
    if (!this.engine) this.flat.style.transform = k.x === 1 ? '' : `scale(${k.x.toFixed(4)}) translate(${((.5 - mx.x) * 100).toFixed(2)}%,${((.5 - my.x) * 100).toFixed(2)}%)`;
    if (this.engine) this.engine.draw(this.picture);
    // Pins: where their places land in the picture, moved apart where they would cover each other
    const eye = eyeOf(v), shut = this.open.x < .55 || this.shut.x > .5;
    const spots = this.pins.map((p) => { const [x, y] = project(v, SPOTS[p.spot].at, w / h); return this.engine ? [x * w, (y - shift) * h] : [(.5 + (x - mx.x) * k.x) * w, (.5 + (y - my.x) * k.x) * h]; }), seen = spread(spots, this.room);
    this.pins.forEach((p, i) => {
      const [x, y] = seen[i], off = hidden(eye, SPOTS[p.spot].at, shut) || x < 8 || y < 8 || x > w - 8 || y > h - 8; if (off !== p.off) { p.off = off; p.el.classList.toggle('off', off); }
      p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(p.pop.x * (off ? .4 : 1)).toFixed(3)})`;
    });
  }
  /** Without the graphics, stepping closer means enlarging the still picture. */
  closer() { const i = this.at, [x, y] = i < 0 ? [.5, .5] : project(this.home, i ? SPOTS[this.pins[i - 1].spot].at : [1.3, 1.4, -.6]); this.near2.k.to(i < 0 ? 1 : i ? 2.5 : 1.8); this.near2.x.to(x); this.near2.y.to(y); }
  /** Where the card is on the screen, for the trip to the watchlist. */
  cardBox() { const b = this.stage.getBoundingClientRect(), v = this.engine ? this.view : this.home, [[x, y], [z, t]] = [[-1.3, 2.06, 0], [-.48, 1.02, 0]].map((p) => project(v, p, b.width / b.height)); return { left: b.left + x * b.width, top: b.top + (y - this.shift.x) * b.height, width: (z - x) * b.width, height: (t - y) * b.height }; }
}

// ---- Reading and walking: the shop stays in view and goes to whatever you are reading about ----------------------------------------
/** list: the findings, in the order of the pins. */
function follow(shop, list) {
  const items = [...list.children]; if (!items.length || items.length !== shop.pins.length) return;
  const wide = matchMedia('(min-width:901px)'); let wait = 0, ask = 0;
  /** On a phone the upper part of the picture slides out of sight. Inside, move the view into the part that is left. */
  const centre = () => { const { top, height } = shop.stage.getBoundingClientRect(); shop.shift.to(wide.matches || shop.at < 0 ? 0 : -clamp(-top, 0, height) / 2 / height); wake(shop); };
  const look = () => {
    ask = 0; centre(); if (performance.now() < wait) return; // somebody pressed something: let the page arrive first
    const line = wide.matches ? innerHeight * .42 : Math.min(innerHeight * .62, shop.el.getBoundingClientRect().bottom + 74), first = items[0].getBoundingClientRect().top;
    if (first > line) { if (shop.led) { shop.led = false; shop.go(-1, 'scroll'); } return; }
    let i = 0; items.forEach((li, j) => { if (li.getBoundingClientRect().top <= line) i = j; }); shop.led = true; shop.go(i + 1, 'scroll');
  };
  addEventListener('scroll', () => { ask ||= requestAnimationFrame(look); }, { passive: true }); addEventListener('resize', () => { ask ||= requestAnimationFrame(look); });
  shop.el.addEventListener('walk', ({ detail: { at, by } }) => {
    centre(); items.forEach((li, j) => li.classList.toggle('now', j === at - 1)); if (by === 'press') shop.led = false; if (by !== 'press' || at < 1) { if (by === 'press') wait = performance.now() + 400; return; }
    // Bring the words along, unless they can already be read
    const li = items[at - 1].getBoundingClientRect(), top = wide.matches ? 110 : 206, end = innerHeight - (wide.matches ? 30 : 100); wait = performance.now() + 1100;
    if (li.top < top || li.bottom > end) scrollBy({ top: li.top - (wide.matches ? innerHeight * .36 : top), behavior: calm.matches ? 'auto' : 'smooth' });
  });
  items.forEach((li, j) => {
    li.addEventListener('click', (e) => { if (!e.target.closest('a') && !String(getSelection())) shop.go(shop.at === j + 1 ? 0 : j + 1); });
    li.addEventListener('pointerenter', () => shop.pins[j].el.classList.add('hint')); li.addEventListener('pointerleave', () => shop.pins[j].el.classList.remove('hint'));
  });
}

/** Saving a place: its card flies to the watchlist in the menu, so you know where it went. */
export function flyToWatchlist(from) {
  const el = document.querySelector('.place-top .shop'), shop = el && shopOf(el), letter = el?.querySelector('.letter');
  const goal = [...document.querySelectorAll('.top nav a, .tabs a')].find((a) => a.pathname.endsWith('/watchlist/') && a.offsetParent !== null);
  if (calm.matches || !goal || !from.animate) return;
  const seen = shop && shop.at < 0 && shop.cardBox(), a = seen && seen.top > 0 && seen.top + seen.height < innerHeight ? seen : from.getBoundingClientRect(), b = goal.getBoundingClientRect(), card = document.createElement('div');
  card.className = 'flying'; card.setAttribute('aria-hidden', 'true'); card.innerHTML = letter?.outerHTML || ''; card.style.left = `${a.left + a.width / 2}px`; card.style.top = `${a.top + a.height / 2}px`; document.body.append(card);
  if (seen) { shop.cardTurn.v += 5; wake(shop); }
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  card.animate([
    { transform: 'translate(-50%,-50%) perspective(600px) rotateY(0deg)', offset: 0 },
    { transform: `translate(-50%,-50%) translate(${x * .35}px,${y * .35 - 70}px) perspective(600px) rotateY(200deg) scale(.9)`, offset: .45 },
    { transform: `translate(-50%,-50%) translate(${x}px,${y}px) perspective(600px) rotateY(360deg) scale(.18)`, opacity: .6, offset: 1 },
  ], { duration: 820, easing: 'cubic-bezier(.45,.05,.5,1)' }).finished.finally(() => { card.remove(); goal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); });
}

export function wireShops(scope = document) {
  for (const el of scope.querySelectorAll('[data-shop]')) { if (shops.has(el)) continue; const shop = new Shop(el), list = el.closest('.place-top')?.querySelector('.vio'); if (list) follow(shop, list); }
}
