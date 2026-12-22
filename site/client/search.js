import { esc, num } from '../shared/format.mjs';
import { base, findPlaces, findAreas, lineHtml, trouble } from './find.js';

const out = document.getElementById('out');
const input = document.getElementById('q');
const start = out.innerHTML;
let turn = 0, timer;

async function run(push) {
  const q = input.value.trim();
  const mine = ++turn;
  if (push) history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : location.pathname);
  if (q.length < 2) { out.innerHTML = start; return; }
  try {
    const [areas, { places, total, loose }] = await Promise.all([findAreas(q, 8), findPlaces(q, 80)]);
    if (mine !== turn) return;
    out.innerHTML = `${areas.length ? `<p class="tags">${areas.map((a) => `<a href="${base}${a[2]}">${esc(a[0])} <span>${esc(a[1])}</span></a>`).join('')}</p>` : ''}
${places.length
    ? `<h2>${loose ? `Nothing matches all of “${esc(q)}”. Closest results` : `${num(total)} ${total === 1 ? 'restaurant' : 'restaurants'}`}</h2><ul class="places">${places.map((p) => lineHtml(p)).join('')}</ul>${total > places.length ? `<p>Showing the first ${places.length}. Add part of the street or the ZIP code to narrow it down.</p>` : ''}`
    : areas.length ? '' : `<h2>No restaurant matches “${esc(q)}”</h2><p>Try fewer words or part of the name. The city lists some places under a company name instead of the sign on the door. A place that shut for good drops off the city’s list.</p>`}`;
  } catch { if (mine === turn) out.innerHTML = trouble; }
}

input.value = new URLSearchParams(location.search).get('q') || '';
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(true), 160); });
document.getElementById('find').addEventListener('submit', (e) => { e.preventDefault(); run(true); });
run(false);
if (!input.value && matchMedia('(pointer:fine)').matches) input.focus();
