// A short demo of each project, drawn at any moment t (seconds). The big roadside screens play it; the panels show its last frame.
import * as THREE from 'three';

const F = (w, px) => `${w} ${px}px Archivo, Arial, sans-serif`;
const shot = new Image(); shot.src = 'assets/cineva-editor.webp';
const INK = '#14110f', END = 99;
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const typed = (s, t, from, rate = 17) => s.slice(0, Math.max(0, Math.floor((t - from) * rate)));

const draw = {
  cineva(c, w, h, t) { // type a change, and the timeline obeys
    c.fillStyle = '#0c0d12'; c.fillRect(0, 0, w, h);
    if (shot.complete && shot.naturalWidth) { const k = Math.max(w / shot.naturalWidth, h / shot.naturalHeight); c.drawImage(shot, (w - shot.naturalWidth * k) / 2, 0, shot.naturalWidth * k, shot.naturalHeight * k); }
    if (t >= END) return;
    const up = ease((t - 2.2) / .7) * (1 - ease((t - 13) / .7)); if (up <= 0) return;
    const y = h * (1 - .56 * up), first = t < 7.6, say = first ? 'Shorten the intro' : 'Make shot 2 slow motion', from = first ? 3 : 8;
    c.fillStyle = 'rgba(10,11,16,.96)'; c.fillRect(0, y, w, h * .56); c.textBaseline = 'middle';
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(w * .05, y + h * .05, w * .9, h * .15, 14); c.fill();
    const text = typed(say, t, from); c.fillStyle = INK; c.font = F(700, h * .082); c.fillText(text, w * .08, y + h * .128); if (t % .8 < .5) c.fillRect(w * .085 + c.measureText(text).width, y + h * .085, 5, h * .08);
    const cut = ease((t - 4.7) / 1), slow = ease((t - 10.2) / 1), len = [2.4 - 1.5 * cut, 1.5 + 1.3 * slow, 1.8, 1.3], names = ['Intro', 'Shot 2', 'Shot 3', 'End'], unit = w * .9 / 7.3; let x = w * .05;
    len.forEach((l, i) => { const on = (i === 0 && t > 4.5 && t < 7.4) || (i === 1 && t > 10), W = l * unit - 8; c.fillStyle = on ? '#ffd23f' : ['#5b7cf0', '#7a67e0', '#4aa58f', '#b7637e'][i]; c.beginPath(); c.roundRect(x, y + h * .26, W, h * .15, 10); c.fill(); c.fillStyle = on ? INK : '#fff'; c.font = F(700, h * .05); c.fillText(names[i], x + 14, y + h * .337, W - 22); x += W + 8; });
    c.fillStyle = '#c3c7d6'; c.font = F(500, h * .05); c.fillText(t > 4.7 && first ? 'Plan checked. Intro shortened.' : t > 10.2 ? 'Plan checked. Shot 2 slowed down.' : 'Say what you want changed', w * .05, y + h * .485);
  },
  phishguard(c, w, h, t) { // the address, with the easy clues crossed out
    c.fillStyle = '#101820'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(w * .06, h * .13, w * .88, h * .2, h * .03); c.fill();
    c.textBaseline = 'middle'; c.font = F(700, h * .082); const parts = [['https://www.', 0], ['my-bank-login.example', 1], ['/verify', 0]];
    const total = parts.reduce((a, [s]) => a + c.measureText(s).width, 0), k = Math.min(1, w * .81 / total), strike = ease((t - 1.6) / .9), mark = ease((t - 3) / .7); c.font = F(700, h * .082 * k); let x = w * .095;
    for (const [s, on] of parts) { const m = c.measureText(s).width; if (on) { c.fillStyle = '#ffd23f'; c.fillRect(x - 4, h * .17, (m + 8) * mark, h * .12); } c.fillStyle = on || strike < .5 ? INK : '#9aa0a6'; c.fillText(s, x, h * .232); if (!on) c.fillRect(x, h * .23, m * strike, 5); x += m; }
    c.fillStyle = '#9fb0bf'; c.font = F(500, h * .052); c.fillText(strike < .5 ? 'Is this address safe?' : 'Easy clues removed. The model has to read the name itself.', w * .06, h * .42, w * .88);
    ['Logistic Regression', 'Random Forest', 'Extra Trees'].forEach((s, i) => { const y = h * (.53 + i * .135), on = ease((t - 4.4 - i * .7) / .5); c.globalAlpha = .18 + .82 * on; c.strokeStyle = on > .9 ? '#ffd23f' : '#3d5163'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * .47, y + h * .045); c.bezierCurveTo(w * .56, y + h * .045, w * .56, h * .71, w * .64, h * .71); c.stroke(); c.fillStyle = '#22313f'; c.beginPath(); c.roundRect(w * .06, y, w * .41, h * .095, 8); c.fill(); c.fillStyle = '#fff'; c.font = F(600, h * .05); c.fillText(s, w * .085, y + h * .05); });
    c.globalAlpha = .15 + .85 * ease((t - 6.8) / .6); c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(w * .64, h * .60, w * .30, h * .22, 12); c.fill(); c.fillStyle = INK; c.font = F(800, h * .068); c.textAlign = 'center'; c.fillText('Risk score', w * .79, h * .713); c.textAlign = 'left'; c.globalAlpha = 1;
  },
  cird(c, w, h, t) { // reads down the contract, one clause at a time
    const u = Math.min(h, w * .85), tall = h > w; c.fillStyle = '#ece8e3'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 24; c.fillRect(w * .05, h * .05, w * .90, h * (tall ? .9 : 1)); c.shadowBlur = 0;
    c.textBaseline = 'middle'; c.fillStyle = INK; c.font = F(800, u * .075); c.fillText('Non-disclosure agreement', w * .10, h * (tall ? .12 : .165), w * .8);
    const rows = tall ? ['Definition', 'Permitted use', 'Exclusions', 'Confidentiality period', 'Return of information', 'Permitted disclosure', 'Security', 'Liability', 'Governing law', 'Termination'] : ['Definition', 'Permitted use', 'Exclusions', 'Return of information', 'Liability', 'Governing law'];
    const top = tall ? .19 : .255, gap = (tall ? .74 : .71) / rows.length, at = (t - 1.2) / (7 / rows.length);
    rows.forEach((s, i) => {
      const y = h * (top + i * gap), done = at > i + .7, bad = done && s === 'Return of information', mid = done && s === 'Liability', H = h * gap * .84; c.fillStyle = bad ? '#ffc9bf' : mid ? '#ffe7a6' : '#f1efec'; c.fillRect(w * .10, y, w * .80, H); c.fillStyle = INK; c.font = F(600, u * .052); c.fillText(s, w * .125, y + H * .53);
      if (done) { c.textAlign = 'right'; c.font = F(700, u * .049); c.fillStyle = bad ? '#b81d0a' : mid ? '#7d5300' : '#1c46b8'; c.fillText(bad ? 'Missing' : mid ? 'Review' : 'Present', w * .875, y + H * .53); c.textAlign = 'left'; }
      if (at >= i && at < i + 1) { c.strokeStyle = '#1c46b8'; c.lineWidth = 6; c.strokeRect(w * .10, y, w * .80, H); }
    });
  },
  proctoring(c, w, h, t) { // what the webcam sees
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#47525c'); g.addColorStop(1, '#262d34'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#5a6670'; c.fillRect(w * .06, h * .08, w * .17, h * .34); c.fillStyle = '#6d7a85'; c.fillRect(w * .075, h * .105, w * .14, h * .29);
    const body = (x, k, a) => { c.globalAlpha = a; c.fillStyle = '#12161a'; c.beginPath(); c.ellipse(x, h * (1.12 - .1 * k), w * .20 * k, h * .52 * k, 0, 0, 7); c.fill(); c.fillStyle = '#c99c7c'; c.fillRect(x - w * .03 * k, h * (.98 - .42 * k), w * .06 * k, h * .16 * k); c.beginPath(); c.ellipse(x, h * (.98 - .56 * k), w * .068 * k, h * .15 * k, 0, 0, 7); c.fill(); c.fillStyle = '#1d1512'; c.beginPath(); c.ellipse(x, h * (.98 - .625 * k), w * .074 * k, h * .11 * k, 0, Math.PI, 0); c.fill(); c.globalAlpha = 1; };
    const phone = ease((t - 2.6) / .7), extra = ease((t - 5.4) / 1);
    if (extra) body(w * (1.12 - .30 * extra), .72, 1); body(w * .44, 1, 1); if (phone) { c.save(); c.translate(w * .665, h * (1.12 - .38 * phone)); c.rotate(.2); c.fillStyle = '#090b0d'; c.beginPath(); c.roundRect(-w * .025, -h * .1, w * .05, h * .19, 6); c.fill(); c.restore(); }
    const tag = (x, y, W, H, s, col) => { c.strokeStyle = col; c.lineWidth = 5; c.strokeRect(w * x, h * y, w * W, h * H); c.font = F(700, h * .046); const m = c.measureText(s).width; c.fillStyle = col; c.fillRect(w * x - 2.5, h * y - h * .068, m + 22, h * .068); c.fillStyle = INK; c.textBaseline = 'middle'; c.fillText(s, w * x + 9, h * y - h * .031); };
    if (t > 1) tag(.32, .24, .245, .72, 'Student', '#7be0a3'); if (t > 3.4) tag(.62, .62, .09, .25, 'Phone', '#ffd23f'); if (t > 6.5) tag(.72, .42, .20, .54, 'Extra person', '#ff8a70');
    if (t < END) [['Phone spotted', 3.4, '#ffd23f'], ['Extra person spotted', 6.5, '#ff8a70']].forEach(([s, a, col], i) => { const k = ease((t - a) / .4); if (!k) return; const y = h * (.05 + i * .115); c.globalAlpha = k; c.fillStyle = INK; c.fillRect(w * .60, y, w * .37, h * .10); c.fillStyle = col; c.fillRect(w * .60, y, 8, h * .10); c.fillStyle = '#fff'; c.font = F(600, h * .047); c.fillText(s, w * .62, y + h * .053, w * .34); c.globalAlpha = 1; });
  },
};
const LENGTH = { cineva: 15, phishguard: 13, cird: 14, proctoring: 13 };

export function poster(id, w = 1024, h = 640) { // the finished picture
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw[id](c.getContext('2d'), w, h, END); return c;
}
export function demo(id, w, h) { // the moving one, for a roadside screen
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  let t = 0, wait = 0;
  const paint = (at) => { x.save(); draw[id](x, w, h, at); x.restore(); if (id !== 'cineva') { x.font = F(500, 22); x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillStyle = id === 'cird' ? '#5d5650' : '#c5ced6'; x.fillText('Illustration', w - 22, h - 14); x.textAlign = 'left'; } map.needsUpdate = true; };
  const rest = () => paint(LENGTH[id] - 3); rest(); document.fonts?.ready.then(rest); if (id === 'cineva' && !shot.complete) shot.addEventListener('load', rest);
  return { map, restart() { t = 0; wait = 0; }, play(dt) { t += dt; if ((wait -= dt) > 0) return; wait = .045; paint(t % LENGTH[id]); } };
}
