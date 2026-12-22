import { load, lineHtml, trouble } from './find.js';

const out = document.getElementById('out');
const go = document.getElementById('go');
const CELL = 0.02;
const SPOTS = {
  'times-square': ['Times Square', 40.758, -73.9855],
  'union-square': ['Union Square', 40.7359, -73.9911],
  'grand-central': ['Grand Central', 40.7527, -73.9772],
  chinatown: ['Chinatown', 40.7158, -73.997],
  'downtown-brooklyn': ['Downtown Brooklyn', 40.6925, -73.9867],
  williamsburg: ['Williamsburg', 40.7144, -73.9565],
  flushing: ['Flushing', 40.7596, -73.83],
  'yankee-stadium': ['Yankee Stadium', 40.8296, -73.9262],
};
const spots = `<p class="tags">${Object.entries(SPOTS).map(([k, [name]]) => `<a href="#${k}">${name}</a>`).join('')}</p>`;
out.insertAdjacentHTML('beforeend', `<h2>Or start from a place you know</h2>${spots}`);

function metres(a, b, c, d) {
  const k = Math.PI / 180;
  const x = (d - b) * k * Math.cos(((a + c) / 2) * k), y = (c - a) * k;
  return Math.sqrt(x * x + y * y) * 6371000;
}
const walk = (m) => (m < 80 ? 'Under 1 min walk' : m < 2400 ? `${Math.round(m / 80)} min walk` : `${(m / 1609).toFixed(1)} miles`);

async function show(lat, lng, label) {
  out.innerHTML = '<p>Finding restaurants.</p>';
  try {
    const { cells } = await load('geo/index.json');
    const have = new Set(cells);
    const y = Math.floor(lat / CELL), x = Math.floor(lng / CELL);
    const want = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (have.has(`${y + i}_${x + j}`)) want.push(`geo/${y + i}_${x + j}.json`);
    const list = (await Promise.all(want.map(load))).flat().map((p) => ({ p, m: metres(lat, lng, p[10], p[11]) })).filter((r) => r.m < 2500).sort((a, b) => a.m - b.m).slice(0, 60);
    if (!list.length) {
      out.innerHTML = `<h2>No New York City restaurants close by</h2><p>This site covers the five boroughs. Pick a starting point instead.</p>${spots}`;
      return;
    }
    out.innerHTML = `<div class="near-tools"><h2>Closest to ${label}</h2><label>Sort <select id="sort"><option value="m">Closest</option><option value="low">Fewest points</option><option value="high">Most points</option></select></label></div><ul class="places" id="list"></ul><h2>Start somewhere else</h2>${spots}`;
    const ul = document.getElementById('list');
    const sort = document.getElementById('sort');
    const by = { m: (a, b) => a.m - b.m, low: (a, b) => (a.p[7] ?? 999) - (b.p[7] ?? 999) || a.m - b.m, high: (a, b) => (b.p[7] ?? -1) - (a.p[7] ?? -1) || a.m - b.m };
    const draw = () => { ul.innerHTML = [...list].sort(by[sort.value]).map((r) => lineHtml(r.p, `${walk(r.m)}. `)).join(''); };
    sort.addEventListener('change', draw);
    draw();
  } catch { out.innerHTML = trouble; }
}

const fromHash = () => { const s = SPOTS[location.hash.slice(1)]; if (s) show(s[1], s[2], s[0]); return !!s; };
addEventListener('hashchange', fromHash);

go.addEventListener('click', () => {
  if (!navigator.geolocation) { out.innerHTML = `<p>This browser can’t share your location. Pick a starting point instead.</p>${spots}`; return; }
  go.disabled = true;
  go.textContent = 'Finding you';
  const done = () => { go.disabled = false; go.textContent = 'Use my location'; };
  navigator.geolocation.getCurrentPosition(
    (p) => { done(); history.replaceState(null, '', location.pathname); show(p.coords.latitude, p.coords.longitude, 'you'); },
    (e) => { done(); out.innerHTML = `<p>${e.code === 1 ? 'Location is switched off for this site. You can allow it in your browser’s settings, or pick a starting point.' : 'Your location couldn’t be found. Pick a starting point instead.'}</p>${spots}`; },
    { timeout: 12000, maximumAge: 300000 },
  );
});
fromHash();
