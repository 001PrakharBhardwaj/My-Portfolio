// One picture for each project. The studio wall, the roadside and the panels all draw from here.
import * as THREE from 'three';

const F = (w, px) => `${w} ${px}px Archivo, Arial, sans-serif`;
const shot = new Image(); shot.src = 'assets/cineva-editor.webp';
const INK = '#14110f';

const draw = {
  cineva(c, w, h) {
    c.fillStyle = '#0c0d12'; c.fillRect(0, 0, w, h);
    if (shot.complete && shot.naturalWidth) { const k = Math.max(w / shot.naturalWidth, h / shot.naturalHeight); c.drawImage(shot, (w - shot.naturalWidth * k) / 2, 0, shot.naturalWidth * k, shot.naturalHeight * k); }
  },
  phishguard(c, w, h) { // the address, with the easy clues crossed out
    c.fillStyle = '#101820'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(w * .06, h * .13, w * .88, h * .2, h * .03); c.fill();
    c.textBaseline = 'middle'; c.font = F(700, h * .082); const parts = [['https://www.', 0], ['my-bank-login.example', 1], ['/verify', 0]];
    const total = parts.reduce((a, [t]) => a + c.measureText(t).width, 0), k = Math.min(1, w * .81 / total); c.font = F(700, h * .082 * k); let x = w * .095;
    for (const [t, on] of parts) { const m = c.measureText(t).width; if (on) { c.fillStyle = '#ffd23f'; c.fillRect(x - 4, h * .17, m + 8, h * .12); } c.fillStyle = on ? INK : '#9aa0a6'; c.fillText(t, x, h * .232); if (!on) c.fillRect(x, h * .23, m, 4); x += m; }
    c.fillStyle = '#9fb0bf'; c.font = F(500, h * .052); c.fillText('Easy clues removed. The model has to read the name itself.', w * .06, h * .42, w * .88);
    ['Logistic Regression', 'Random Forest', 'Extra Trees'].forEach((t, i) => { const y = h * (.53 + i * .135); c.strokeStyle = '#3d5163'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .47, y + h * .045); c.bezierCurveTo(w * .56, y + h * .045, w * .56, h * .71, w * .64, h * .71); c.stroke(); c.fillStyle = '#22313f'; c.beginPath(); c.roundRect(w * .06, y, w * .41, h * .095, 8); c.fill(); c.fillStyle = '#fff'; c.font = F(600, h * .05); c.fillText(t, w * .085, y + h * .05); });
    c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(w * .64, h * .60, w * .30, h * .22, 12); c.fill(); c.fillStyle = INK; c.font = F(800, h * .068); c.textAlign = 'center'; c.fillText('Risk score', w * .79, h * .713); c.textAlign = 'left';
  },
  cird(c, w, h) {
    c.fillStyle = '#ece8e3'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 24; c.fillRect(w * .05, h * .07, w * .90, h); c.shadowBlur = 0;
    c.textBaseline = 'middle'; c.fillStyle = INK; c.font = F(800, h * .07); c.fillText('Non-disclosure agreement', w * .10, h * .165);
    ['Definition', 'Permitted use', 'Exclusions', 'Return of information', 'Liability', 'Governing law'].forEach((t, i) => {
      const y = h * (.255 + i * .118), bad = i === 3, mid = i === 4; c.fillStyle = bad ? '#ffd9d2' : mid ? '#fff0c4' : '#f1efec'; c.fillRect(w * .10, y, w * .80, h * .098); c.fillStyle = INK; c.font = F(600, h * .05); c.fillText(t, w * .125, y + h * .052);
      c.textAlign = 'right'; c.font = F(700, h * .047); c.fillStyle = bad ? '#b81d0a' : mid ? '#7d5300' : '#1c46b8'; c.fillText(bad ? 'Missing' : mid ? 'Review' : 'Present', w * .875, y + h * .052); c.textAlign = 'left';
    });
  },
  proctoring(c, w, h) { // what the webcam sees
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#47525c'); g.addColorStop(1, '#262d34'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#5a6670'; c.fillRect(w * .06, h * .08, w * .17, h * .34); c.fillStyle = '#6d7a85'; c.fillRect(w * .075, h * .105, w * .14, h * .29);
    const body = (x, k, a) => { c.globalAlpha = a; c.fillStyle = '#12161a'; c.beginPath(); c.ellipse(x, h * (1.12 - .1 * k), w * .20 * k, h * .52 * k, 0, 0, 7); c.fill(); c.fillStyle = '#c99c7c'; c.fillRect(x - w * .03 * k, h * (.98 - .42 * k), w * .06 * k, h * .16 * k); c.beginPath(); c.ellipse(x, h * (.98 - .56 * k), w * .068 * k, h * .15 * k, 0, 0, 7); c.fill(); c.fillStyle = '#1d1512'; c.beginPath(); c.ellipse(x, h * (.98 - .625 * k), w * .074 * k, h * .11 * k, 0, Math.PI, 0); c.fill(); c.globalAlpha = 1; };
    body(w * .82, .72, .85); body(w * .44, 1, 1); c.save(); c.translate(w * .665, h * .74); c.rotate(.2); c.fillStyle = '#090b0d'; c.beginPath(); c.roundRect(-w * .025, -h * .1, w * .05, h * .19, 6); c.fill(); c.restore();
    const tag = (x, y, W, H, t, col) => { c.strokeStyle = col; c.lineWidth = 5; c.strokeRect(w * x, h * y, w * W, h * H); c.font = F(700, h * .046); const m = c.measureText(t).width; c.fillStyle = col; c.fillRect(w * x - 2.5, h * y - h * .068, m + 22, h * .068); c.fillStyle = INK; c.textBaseline = 'middle'; c.fillText(t, w * x + 9, h * y - h * .031); };
    tag(.32, .24, .245, .72, 'Student', '#7be0a3'); tag(.62, .62, .09, .25, 'Phone', '#ffd23f'); tag(.72, .42, .20, .54, 'Extra person', '#ff8a70');
  },
  more(c, w, h) {
    c.fillStyle = '#16212e'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
    [['PocketCloud', 'One private file library', '#f0c04a'], ['FlightWise', 'Predicting late flights', '#8cc7f2'], ['Gesture Spotify', 'Music by hand signals', '#7bd89a'], ['Luxury Motors', 'Dealership website', '#f29a86'], ['Airport System', 'JavaScript web project', '#c9b6f5'], ['Android apps', 'Player, gallery, converter', '#f2b7cf']].forEach(([a, b, col], i) => {
      const x = w * (.045 + (i % 3) * .31), y = h * (.09 + Math.floor(i / 3) * .43), W = w * .29, H = h * .39; c.fillStyle = col; c.beginPath(); c.roundRect(x, y, W, H, 12); c.fill(); c.fillStyle = INK; c.font = F(800, h * .066); c.fillText(a, x + W * .07, y + H * .62, W * .86); c.font = F(500, h * .043); c.fillText(b, x + W * .07, y + H * .82, W * .86);
    });
  },
  contact(c, w, h) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.textBaseline = 'middle'; c.font = F(800, h * .15); c.fillText('Looking for an AI', w * .06, h * .25, w * .88); c.fillText('or Python intern?', w * .06, h * .42, w * .88); c.font = F(600, h * .078); c.fillText('pra001khar@gmail.com', w * .06, h * .72, w * .88); c.font = F(500, h * .06); c.fillText('LinkedIn, GitHub and resume inside', w * .06, h * .84, w * .88);
  },
};
export const TITLES = { cineva: ['Cineva', 'Edit video in plain English'], phishguard: ['PhishGuard', 'Spots phishing addresses'], cird: ['CIRD', 'Finds missing contract clauses'], proctoring: ['AI Proctoring', 'Watches an exam by webcam'], more: ['More projects', 'Six smaller builds'], contact: ['Contact', 'Hire me'] };

export function poster(id, w = 1024, h = 640, caption = false) { // caption: a title strip under the picture
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), H = caption ? Math.round(h * .80) : h, done = [];
  const paint = () => {
    x.save(); x.beginPath(); x.rect(0, 0, w, H); x.clip(); draw[id](x, w, H); x.restore(); x.textAlign = 'left';
    if (caption) { const [a, b] = TITLES[id]; x.fillStyle = INK; x.fillRect(0, H, w, h - H); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = F(800, h * .10); x.fillText(a, w * .04, H + (h - H) * .52); const m = x.measureText(a).width; x.font = F(500, h * .052); x.globalAlpha = .82; x.fillText(b, w * .04 + m + w * .03, H + (h - H) * .55, w * .92 - m - w * .03); x.globalAlpha = 1; }
    done.forEach((f) => f());
  };
  paint(); document.fonts?.ready.then(paint); if (id === 'cineva' && !shot.complete) shot.addEventListener('load', paint);
  return { canvas: c, onPaint: (f) => done.push(f) };
}
export function posterTexture(id, w, h, caption) {
  const p = poster(id, w, h, caption), t = new THREE.CanvasTexture(p.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; p.onPaint(() => { t.needsUpdate = true; }); return t;
}
