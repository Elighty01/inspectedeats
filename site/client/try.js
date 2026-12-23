// "You are the inspector". Pick a visit and drag the flag: the card in the window
// turns over only when the city's rules let it. See site/pages/explain.mjs.
import { range, pts } from '../shared/format.mjs';
import { cardFace, stairAt } from '../shared/shop.mjs';

for (const box of document.querySelectorAll('[data-try]')) {
  const pick = box.querySelector('.pick');
  const input = box.querySelector('input[type=range]');
  const steps = box.querySelector('.stairs');
  const flag = steps.querySelector('.flag');
  const says = box.querySelector('.says');
  const ticket = box.querySelector('.ticket');
  const holder = box.querySelector('.wincard');
  const { later } = box.dataset;
  const OLD = 'A'; // the card left over from the round before

  // The card has two sides. The new letter goes on the hidden one, then the card turns.
  const front = holder.querySelector('.card');
  const back = front.cloneNode(true);
  back.classList.add('alt');
  holder.append(back);
  let shown = OLD, turns = 0;
  const show = (g) => {
    if (g === shown) return;
    shown = g;
    turns++;
    (turns % 2 ? back : front).innerHTML = cardFace(g);
    holder.style.setProperty('--flip', `${turns * 180}deg`);
  };

  const outcome = (first, n) => {
    const r = range(n);
    if (first && r === 'A') return ['A', 1, 'An A goes up right away.', `${pts(n)} is under 14. The kitchen is done until the next round.`];
    if (first) return [OLD, 2, 'The card stays an A.', `On a first visit, ${pts(n)} is in the ${r} range, but it changes nothing in the window. The city comes back${later}.`];
    if (r === 'A') return ['A', 3, 'The A stays.', `The kitchen cleaned up in time: ${pts(n)}. Nothing in the window tells you how the first visit went.`];
    return [r, 3, `Now the card turns to ${r}.`, `${pts(n)} on a return visit is a ${r}. The owner may show “Grade pending” instead until a hearing.`];
  };

  const draw = () => {
    const n = Number(input.value);
    const first = pick.querySelector('input:checked').value === 'first';
    const [card, step, title, text] = outcome(first, n);
    const r = range(n);
    show(card);
    steps.style.setProperty('--at', `${stairAt(n)}%`);
    steps.className = `stairs on-${r}`;
    flag.classList.toggle('left', stairAt(n) > 72);
    flag.firstElementChild.textContent = pts(n);
    ticket.innerHTML = `<p class="points r-${r}"><b>${n}</b> ${n === 1 ? 'point' : 'points'}</p><p class="scale">${r} range</p>`;
    says.innerHTML = `<b>${title}</b>${text}`;
    input.setAttribute('aria-valuetext', `${pts(n)}, ${r} range`);
    box.querySelectorAll('[data-step]').forEach((li) => li.classList.toggle('now', Number(li.dataset.step) === step));
  };

  pick.hidden = false;
  input.hidden = false;
  box.querySelector('.hint').hidden = false;
  steps.removeAttribute('role');
  steps.removeAttribute('aria-label');
  box.classList.add('live');
  input.addEventListener('input', draw);
  pick.addEventListener('change', draw);
  draw();
}
