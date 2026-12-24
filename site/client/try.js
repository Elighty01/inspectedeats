// "You are the inspector". Press what is wrong and choose a visit: the card in the window turns over only when the
// city's rules let it. See site/pages/explain.mjs.
import { range, pts } from '../shared/format.mjs';
import { stairAt } from '../shared/shop.mjs';
import { shopOf, wireShops } from './shop.js';

wireShops();
for (const box of document.querySelectorAll('[data-try]')) {
  const pick = box.querySelector('.pick'), steps = box.querySelector('.stairs'), flag = steps.querySelector('.flag'), says = box.querySelector('.says'), pins = [...box.querySelectorAll('.pin')];
  const shop = shopOf(box.querySelector('.shop')), { later } = box.dataset;
  const OLD = 'A'; // the card left over from the round before
  let note;

  const outcome = (first, n) => {
    const r = range(n);
    if (first && r === 'A') return ['A', 1, n ? 'An A goes up right away.' : 'Nothing written down yet.', n ? `${pts(n)} is under 14. The kitchen is done until the next round.` : 'Press a pin in the kitchen to report a problem. Press it again if you change your mind.'];
    if (first) return [OLD, 2, 'The card stays an A.', `On a first visit, ${pts(n)} is in the ${r} range, but it changes nothing in the window. The city comes back${later}.`];
    if (r === 'A') return ['A', 3, 'The A stays.', `The kitchen cleaned up in time: ${pts(n)}. Nothing in the window tells you how the first visit went.`];
    return [r, 3, `Now the card turns to ${r}.`, `${pts(n)} on a return visit is a ${r}. The owner may show “Grade pending” instead until a hearing.`];
  };

  const draw = () => {
    const n = pins.reduce((s, p) => s + (p.getAttribute('aria-pressed') === 'true' ? Number(p.dataset.p) : 0), 0), [g, step, title, text] = outcome(pick.querySelector('input:checked').value === 'first', n), r = range(n);
    shop.become({ sign: '', g, points: n, r });
    steps.style.setProperty('--at', `${stairAt(n)}%`); steps.className = `stairs on-${r}`; steps.setAttribute('aria-label', `${pts(n)}, ${r} range`);
    flag.classList.toggle('left', stairAt(n) > 72); flag.firstElementChild.textContent = pts(n);
    says.innerHTML = `<b>${title}</b>${text}`;
    box.querySelectorAll('[data-step]').forEach((li) => li.classList.toggle('now', Number(li.dataset.step) === step));
  };

  for (const pin of pins) pin.addEventListener('click', () => {
    const on = pin.getAttribute('aria-pressed') !== 'true'; pin.setAttribute('aria-pressed', String(on)); draw();
    // What was written down, next to the pin for a moment
    note?.remove(); const it = note = document.createElement('p'); it.className = 'noted'; it.setAttribute('aria-hidden', 'true'); it.innerHTML = `<b>${on ? '+' : '−'}${pin.dataset.p}</b> ${pin.getAttribute('aria-label')}`; shop.stage.append(it);
    const at = pin.getBoundingClientRect(), all = shop.stage.getBoundingClientRect(); it.style.left = `${Math.min(Math.max(8, at.left - all.left + at.width / 2 - it.offsetWidth / 2), all.width - it.offsetWidth - 8)}px`; it.style.top = `${at.top - all.top - it.offsetHeight - 12}px`;
    const gone = () => it.remove(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(gone, 1900);
    else it.animate([{ transform: 'translateY(16px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .12 }, { transform: 'none', opacity: 1, offset: .86 }, { transform: 'translateY(-10px)', opacity: 0 }], { duration: 1900, easing: 'ease-out' }).finished.then(gone, gone);
  });
  pick.hidden = false; box.querySelector('.lead2').hidden = false; box.classList.add('live');
  pick.addEventListener('change', draw); draw();
}
