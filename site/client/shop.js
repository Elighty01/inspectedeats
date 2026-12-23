// Brings the storefronts to life: they turn toward the pointer, you can drag them
// round, and the doors open and close when you press them. Without this script the
// doors simply stand open. People who ask for less motion get no turning.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const REST = { rx: -7, ry: -17 };

/** Moves a value the way a spring would, and stops drawing once it has settled. */
export function spring(set, { x = 0, stiffness = 90, damping = 13 } = {}) {
  let v = 0, goal = x, last = 0, frame = 0;
  const tick = (t) => {
    const dt = Math.min((t - (last || t - 16)) / 1000, 0.034);
    last = t;
    v += ((goal - x) * stiffness - v * damping) * dt;
    x += v * dt;
    if (Math.abs(goal - x) < 0.01 && Math.abs(v) < 0.02) { x = goal; v = 0; frame = 0; last = 0; set(x); return; }
    set(x);
    frame = requestAnimationFrame(tick);
  };
  return (to) => {
    goal = to;
    if (still) { x = to; set(x); } else if (!frame) frame = requestAnimationFrame(tick);
  };
}

export function wireShop(shop) {
  if (shop.dataset.live) return;
  shop.dataset.live = '1';
  shop.parentElement.querySelector('.hint')?.removeAttribute('hidden');
  const stage = shop.querySelector('.stage');
  const turnX = spring((x) => shop.style.setProperty('--rx', `${x.toFixed(2)}deg`), { x: REST.rx });
  const turnY = spring((y) => shop.style.setProperty('--ry', `${y.toFixed(2)}deg`), { x: REST.ry });
  const rest = () => { turnX(REST.rx); turnY(REST.ry); };

  // Below the first screen: keep the doors shut until the visitor gets there.
  if (!still && 'IntersectionObserver' in window && shop.getBoundingClientRect().top > innerHeight * 0.85) {
    shop.classList.add('shut');
    new IntersectionObserver(([e], me) => {
      if (!e.isIntersecting) return;
      me.disconnect();
      shop.classList.replace('shut', 'open');
      shop.classList.add('first');
      setTimeout(() => shop.classList.remove('first'), 1400);
    }, { threshold: 0.55 }).observe(stage);
  }

  // A mouse over the page near the shop turns it a little. A drag turns it a lot.
  let from = null, moved = false;
  if (matchMedia('(hover:hover)').matches && !still) {
    const area = shop.closest('.front, .try') || shop;
    area.addEventListener('pointermove', (e) => {
      if (from || e.pointerType === 'touch') return;
      const r = stage.getBoundingClientRect();
      turnY(REST.ry + Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth)) * 26);
      turnX(REST.rx - Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / innerHeight)) * 9);
    });
    area.addEventListener('pointerleave', () => { if (!from) rest(); });
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    from = { x: e.clientX, y: e.clientY, ry: parseFloat(shop.style.getPropertyValue('--ry')) || REST.ry };
    moved = false;
  });
  const move = (e) => {
    if (!from) return;
    const dx = e.clientX - from.x;
    if (!moved && Math.abs(dx) > 7) { moved = true; stage.setPointerCapture?.(e.pointerId); shop.classList.add('held'); }
    if (moved && !still) { turnY(Math.max(-52, Math.min(46, from.ry + dx * 0.24))); turnX(REST.rx - Math.max(-10, Math.min(10, (e.clientY - from.y) * 0.07))); }
  };
  const drop = (e) => {
    if (!from) return;
    from = null;
    shop.classList.remove('held');
    if (moved || e.type === 'pointercancel') rest();
    else toggle();
  };
  const toggle = () => {
    const shut = !shop.classList.contains('shut');
    shop.classList.toggle('shut', shut);
    shop.classList.toggle('open', !shut);
  };
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);
}

/** Saving a place: its card flies to the watchlist in the menu, so you know where it went. */
export function flyToWatchlist(from) {
  const card = document.querySelector('.place-top .wincard .letter');
  const goal = [...document.querySelectorAll('.top nav a, .tabs a')].find((a) => a.pathname.endsWith('/watchlist/') && a.offsetParent !== null);
  if (still || !goal || !from.animate) return;
  const a = (card && card.getBoundingClientRect().bottom > 0 && card.getBoundingClientRect().top < innerHeight ? card : from).getBoundingClientRect();
  const b = goal.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'flying';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = card?.outerHTML || '';
  el.style.left = `${a.left + a.width / 2}px`;
  el.style.top = `${a.top + a.height / 2}px`;
  document.body.append(el);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  el.animate([
    { transform: 'translate(-50%,-50%) perspective(600px) rotateY(0deg)', offset: 0 },
    { transform: `translate(-50%,-50%) translate(${x * 0.35}px,${y * 0.35 - 70}px) perspective(600px) rotateY(200deg) scale(.9)`, offset: 0.45 },
    { transform: `translate(-50%,-50%) translate(${x}px,${y}px) perspective(600px) rotateY(360deg) scale(.18)`, opacity: 0.6, offset: 1 },
  ], { duration: 820, easing: 'cubic-bezier(.45,.05,.5,1)' }).finished.finally(() => {
    el.remove();
    goal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  });
}

export const wireShops = (scope = document) => scope.querySelectorAll('[data-shop]').forEach(wireShop);
