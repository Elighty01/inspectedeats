// The things with words on them: the sign, the card, the board on the sidewalk, and the printed signs inside.
// Each is drawn on a small canvas and then lies on its place in the shop.
import { signLines } from '../shared/shop.mjs';

const SIGN = 'Archivo, "Arial Black", sans-serif', TEXT = '"Source Sans", Arial, sans-serif';
const TONE = { A: '#0b6b51', B: '#a86400', C: '#c23a16' }, CHALK = { A: '#8fe3c0', B: '#ffd35e', C: '#ff9a78' };
const WORDS = { X: 'Closed', P: 'Grade pending', N: 'Not graded yet' };

const sheet = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };

/** The name over the door. The still picture has the same letters in the same place, see signLines. */
export const sign = (name) => sheet(1536, 180, (g, w, h) => {
  const back = g.createLinearGradient(0, 0, 0, h); back.addColorStop(0, '#0d4a3a'); back.addColorStop(1, '#083a2d'); g.fillStyle = back; g.fillRect(0, 0, w, h);
  const { size: metres, lines } = signLines(name), size = metres * (w / 4.8); g.font = `800 expanded ${size}px ${SIGN}`; g.textAlign = 'center';
  lines.forEach((t, i) => { const y = h / 2 + size * .355 + (i - (lines.length - 1) / 2) * size * 1.04; g.fillStyle = 'rgba(0,20,14,.55)'; g.fillText(t, w / 2, y + size * .075, w - 60); g.fillStyle = '#d2b064'; g.fillText(t, w / 2, y + size * .035, w - 60); g.fillStyle = '#fff6da'; g.fillText(t, w / 2, y, w - 60); });
});

/** The card in the window: a letter, or a few words. */
export const card = (g) => sheet(512, 649, (c, w, h) => {
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const tone = TONE[g] || '#48635a'; c.strokeStyle = tone; c.lineWidth = 9; c.strokeRect(30, 30, w - 60, h - 60); c.fillStyle = tone; c.textAlign = 'center';
  if (!WORDS[g]) { c.font = `900 500px ${SIGN}`; c.fillText(g, w / 2, h / 2 + 178); } else { c.font = `800 94px ${SIGN}`; const t = WORDS[g].split(' '); t.forEach((x, i) => c.fillText(x, w / 2, h / 2 + 34 + (i - (t.length - 1) / 2) * 108, w - 90)); }
});

/** The chalkboard on the sidewalk: the points of the latest inspection. */
export const board = (points, r) => sheet(512, 702, (c, w, h) => {
  c.fillStyle = '#1c2926'; c.fillRect(0, 0, w, h); c.textAlign = 'center';
  if (points == null) { c.fillStyle = '#fff6da'; c.font = `800 82px ${SIGN}`; ['No full', 'inspection', 'yet'].forEach((t, i) => c.fillText(t, w / 2, 270 + i * 104, w - 40)); return; }
  const t = String(points); c.fillStyle = CHALK[r] || '#fff6da'; c.font = `900 ${t.length > 2 ? 250 : 340}px ${SIGN}`; c.fillText(t, w / 2, 395, w - 30); c.fillStyle = '#fff6da'; c.font = `800 106px ${SIGN}`; c.fillText(t === '1' ? 'point' : 'points', w / 2, 560, w - 40);
});

export const notice = () => sheet(640, 416, (g, w, h) => { g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(22, 22, w - 44, h - 44); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 138px ${SIGN}`; g.fillText('Closed', w / 2, 218, w - 80); g.font = `700 50px ${TEXT}`; g.fillText('by order of the city', w / 2, 306, w - 80); });
export const plate = (open) => sheet(320, 214, (g, w, h) => { g.fillStyle = open ? '#0f6b52' : '#c4161c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff6da'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff6da'; g.textAlign = 'center'; g.font = `900 ${open ? 92 : 74}px ${SIGN}`; g.fillText(open ? 'Open' : 'Closed', w / 2, h / 2 + (open ? 32 : 26), w - 40); });

/** Where each printed sign is on the shared sheet: left, top, width, height, as parts of the whole. */
export const SHEET = { menu: [0, 0, 1, .5532], poster: [0, .56, .3168, .44], sheet: [.325, .56, .3467, .44], wash: [.685, .56, .3, .2647], wc: [.685, .832, .165, .165] };
export const prints = () => sheet(768, 768, (g, S) => {
  const on = (name, draw) => { const [x, y, w, h] = SHEET[name].map((n) => n * S); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
  const row = (x, y, w, c, t = 5) => { g.fillStyle = c; g.fillRect(x, y, w, t); };
  on('menu', (w, h) => { g.fillStyle = '#123f33'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6da'; g.textAlign = 'center'; g.font = `900 74px ${SIGN}`; g.fillText('Menu', w / 2, 88); for (let c = 0; c < 2; c++) for (let i = 0; i < 6; i++) { const x = 50 + c * (w / 2), y = 140 + i * 44; row(x, y, 150 + ((i * 53 + c * 31) % 90), '#d9e8df', 9); row(x + w / 2 - 128, y, 44, '#ffd35e', 9); } });
  on('poster', (w, h) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c62f27'; g.fillRect(0, 0, w, 62); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 34px ${SIGN}`; g.fillText('First aid', w / 2, 44, w - 24); g.strokeStyle = '#123f33'; g.lineCap = 'round'; for (const [x, a] of [[w * .33, 1], [w * .66, -1]]) { g.lineWidth = 20; g.beginPath(); g.moveTo(x, 138); g.lineTo(x, 206); g.stroke(); g.lineWidth = 11; g.beginPath(); g.moveTo(x, 146); g.lineTo(x + a * 38, 168); g.moveTo(x, 206); g.lineTo(x - 12, 252); g.moveTo(x, 206); g.lineTo(x + 12, 252); g.stroke(); g.fillStyle = '#123f33'; g.beginPath(); g.arc(x, 112, 16, 0, 7); g.fill(); } for (let i = 0; i < 3; i++) row(26, 276 + i * 18, w - 52 - i * 40, '#9db3aa', 7); });
  on('sheet', (w, h) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h); row(24, 30, w * .6, '#0c2f26', 14); for (let i = 0; i < 8; i++) { const y = 74 + i * 31; g.strokeStyle = '#48635a'; g.lineWidth = 3; g.strokeRect(24, y - 7, 16, 16); row(54, y - 2, w - 90 - ((i * 47) % 70), '#9db3aa', 7); if (i % 3 !== 1) { g.strokeStyle = '#c62f27'; g.lineWidth = 5; g.beginPath(); g.moveTo(26, y); g.lineTo(32, y + 7); g.lineTo(44, y - 11); g.stroke(); } } });
  on('wash', (w, h) => { g.fillStyle = '#1f6aa5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 44px ${SIGN}`; g.fillText('Wash', w / 2, h - 62, w - 20); g.fillText('hands', w / 2, h - 20, w - 20); g.beginPath(); g.moveTo(w / 2, 14); g.bezierCurveTo(w / 2 + 8, 34, w / 2 + 28, 48, w / 2 + 28, 68); g.arc(w / 2, 68, 28, 0, Math.PI); g.bezierCurveTo(w / 2 - 28, 48, w / 2 - 8, 34, w / 2, 14); g.fill(); });
  on('wc', (w, h) => { g.fillStyle = '#fff6da'; g.fillRect(0, 0, w, h); g.fillStyle = '#123f33'; g.textAlign = 'center'; g.font = `900 66px ${SIGN}`; g.fillText('WC', w / 2, h / 2 + 24, w - 14); });
});
