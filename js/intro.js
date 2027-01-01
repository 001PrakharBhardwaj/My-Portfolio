// The opening: a wave of light, like the sound of an engine. Unlocking the car (or scrolling) makes its points fly together into the car, and the studio lights come up.
// It runs on its own, before the car has loaded. main.js tells it where the car is by calling ready().
import { sound } from './sound.js';

const root = document.documentElement, box = document.querySelector('#intro'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const COUNT = 9600, FLY = .55, LAND = 1.9, END = 3.7; // seconds after unlocking: the points set off, all have landed, everything is over

let audio = false; // still waiting for the speakers
let state = root.classList.contains('locked') ? 'waiting' : 'over'; // waiting, asked (unlocked, but the car is still loading), going, over
let late = 0, heard = false; // with the engine, everything after it waits for it to fire
let began = 0, outline = null, wave = null, alive = 0; // alive is when the wave starts to move: until the car has loaded it is a thin, still line, because loading makes the page pause
const wakeWave = () => { alive ||= performance.now(); };
const since = () => (state === 'going' ? (performance.now() - began) / 1000 : 0);

export const intro = {
  get waiting() { return state === 'waiting' || state === 'asked'; },
  get busy() { return state !== 'over'; },
  light() { return state === 'over' ? 1 : calm ? +(state === 'going') : smooth(LAND - .25, LAND + 1.1, since() - late); }, // the studio lights
  glow() { const t = since() - late; return state !== 'going' || calm ? 0 : smooth(LAND - .3, LAND - .1, t) * (1 - smooth(LAND + .7, END - .1, t)); }, // the headlights
  ready(find) { outline = find; requestAnimationFrame(() => requestAnimationFrame(wakeWave)); if (state === 'asked' && !audio) go(); }, // find(n) gives n points on the car as [x, y, brightness], in pixels
  fail() { outline = () => null; if (state === 'asked') go(); },
};

function unlock(e) {
  if (state !== 'waiting') return;
  state = 'asked'; wakeWave(); box.classList.add('asked');
  if (e?.type === 'click' || e?.type === 'keydown' || wave?.playing) { audio = true; const on = (ok) => { audio = false; heard = ok; if (ok) try { if (!wave?.playing) sound.latch(); } catch { heard = false; } if (outline && state === 'asked') go(); }; sound.wake().then(on, () => on(false)); } // browsers allow sound only after a click or a key, so scrolling straight in is silent
  else if (outline) go();
  if (!outline) setTimeout(() => { if (state === 'asked') go(); }, 9000);
}
function go() {
  let points = null; try { points = calm ? null : outline?.(COUNT); } catch (err) { console.error(err); }
  wave?.aim(points); state = 'going'; began = performance.now(); if (heard) try { late = sound.ignite() + .55; if (calm) late = 0; } catch { heard = false; }
  const land = calm ? 0 : ((points ? LAND - .3 : .5) + late) * 1000;
  setTimeout(() => { scrollTo({ top: 0, behavior: 'instant' }); root.classList.replace('locked', 'opening'); hold(false); }, land);
  setTimeout(() => { state = 'over'; root.classList.remove('opening'); box.remove(); wave?.stop(); sound.stop(); }, calm ? 60 : (END + late) * 1000);
}

/* ---------- while it is locked, the page behind can't be reached, and trying to scroll unlocks it ---------- */
const behind = [document.querySelector('header'), document.querySelector('main'), document.querySelector('#about')];
let touchY = 0;
const wheel = (e) => { if (e.ctrlKey) return; e.preventDefault(); if (e.deltaY > 0) unlock(e); };
const touchstart = (e) => { touchY = e.touches[0].clientY; };
const touchmove = (e) => { if (e.touches.length > 1) return; e.preventDefault(); if (touchY - e.touches[0].clientY > 24) unlock(e); };
const keydown = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (['ArrowDown', 'PageDown', 'End', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); unlock(e); } };
const scrolled = () => { if (scrollY > 2) { scrollTo({ top: 0, behavior: 'instant' }); unlock(); } }; // the scroll bar itself
function hold(on) {
  behind.forEach((el) => { el.inert = on; }); const f = on ? addEventListener : removeEventListener;
  f('wheel', wheel, { passive: false }); f('touchstart', touchstart, { passive: true }); f('touchmove', touchmove, { passive: false }); f('keydown', keydown); f('scroll', scrolled);
}

if (state === 'waiting') {
  history.scrollRestoration = 'manual'; addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
  hold(true); box.querySelector('button').onclick = (e) => { e.stopPropagation(); unlock(e); };
  try { wave = createWave(box.querySelector('canvas')); } catch (err) { console.error(err); } // without it, the button still opens the studio
  setTimeout(wakeWave, 3500); // on a slow connection, don't wait
} else box.remove();

/* ---------- the wave ---------- */
function createWave(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: true }); if (!gl) return null;
  const VS = `
    attribute vec4 a; attribute vec3 to; // a: place along the wave, place along its line, two random numbers
    uniform vec2 size; uniform float t, dpr, loud, grow, fly, gone; uniform vec3 hand; varying float v;
    float peak(float x, float at, float w) { x = (x - at) / w; return exp(-x * x); }
    void main() {
      float x = a.x, line = fract(sin(x * 917.3) * 43758.5), other = fract(sin(x * 311.7) * 24634.6);
      float ends = smoothstep(0., .05, x) * smoothstep(1., .975, x);
      // a steady murmur, with louder moments that travel along it
      float high = .030 + .011 * sin(x * 23. - t * 1.5) + .009 * sin(x * 51. + t * 2.3) + .007 * sin(x * 9. + t * .7);
      float beat = fract(t * .16), on = sin(beat * 3.1416);
      high += on * (.10 + .24 * line) * peak(x, beat * 1.1 - .05, .034);
      beat = fract(t * .16 + .43); on = sin(beat * 3.1416);
      high += on * (.05 + .10 * other) * peak(x, 1.05 - beat * 1.1, .045);
      high += (.06 + .16 * line) * peak(x, .915, .03) * (.45 + .55 * sin(t * 1.9 + line * 1.5));
      high += hand.z * (.05 + .13 * other) * peak(x, hand.x, .04);
      high += loud * (.03 + .24 * line * (.55 + .45 * sin(t * 34. + other * 40.)));
      high *= ends * (.86 + .28 * line * sin(t * 7. + line * 60.)) * grow;
      float stray = step(.955, a.z), y = a.y * high * (1. + stray * (1.2 + 3.6 * a.w));
      float slim = min(size.x * .84, 1500.);
      vec2 p = vec2(size.x * .5 + (x - .5) * slim, size.y * .5 + min(size.y, size.x * 1.25) * y);
      p.x += stray * sin(t * .8 + a.w * 40.) * 5.;
      float edge = smoothstep(.45, 1., abs(a.y)), glint = .75 + .25 * sin(t * 9. + a.z * 90.);
      v = mix(1., .30, edge) * glint * mix(1., .38, stray) * smoothstep(0., .015, x) * smoothstep(1., .985, x);
      float wide = 2.5 - .5 * edge;
      // into the car
      float late = x * .38 + a.z * .22, k = clamp((fly - late) / .75, 0., 1.); k = k * k * k * (k * (k * 6. - 15.) + 10.);
      float turn = a.w * 6.2832 + fly * 1.6;
      p = mix(p, to.xy, k) + vec2(cos(turn), sin(turn)) * sin(k * 3.1416) * (14. + 60. * a.z * a.z);
      v = mix(v, to.z, k); wide = mix(wide, 1.45, k);
      // and off it again, as dust in the light
      p += vec2(cos(turn), sin(turn) - .7) * gone * gone * 26. * a.w; v *= 1. - gone;
      gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.); gl_PointSize = max(1., wide * dpr);
    }`;
  const FS = 'precision mediump float; varying float v; void main() { gl_FragColor = vec4(1., .985, .96, 1.) * v; }';
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'The wave could not be drawn'); gl.useProgram(prog);
  const U = Object.fromEntries(['size', 't', 'dpr', 'loud', 'grow', 'fly', 'gone', 'hand'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const bind = (name, n, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const at = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let W = 0, H = 0, dpr = 1, lines = 0, per = 0, aimed = false, frame = 0;
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    const n = Math.round(Math.min(W * .84, 1500) / (W < 700 ? 5.5 : 7.6)); if (n === lines || aimed) return;
    lines = n; per = Math.floor(COUNT / n); const d = new Float32Array(lines * per * 4);
    for (let i = 0, k = 0; i < lines; i++) for (let j = 0; j < per; j++) { d[k++] = i / (lines - 1); d[k++] = (j + .5) / per * 2 - 1; d[k++] = Math.random(); d[k++] = Math.random(); }
    bind('a', 4, d); bind('to', 3, new Float32Array(lines * per * 3));
  }
  size(); addEventListener('resize', size);

  // the wave rises towards the pointer, and to the button when it is about to be pressed
  const hand = { x: .5, z: 0, tx: .5, tz: 0 }; let keen = 0; const button = box.querySelector('button');
  // and the engine with it: it idles while the pointer is on the wave, and moving along the wave revs it
  const hint = box.querySelector('.open p'), touch = matchMedia('(pointer: coarse)').matches; if (!calm) hint.textContent = `${touch ? 'Tap' : 'Click'} the wave to start the engine, or scroll to enter quietly`;
  let playing = false, near = 0, gas = 0, px = 0, pt = 0, told = 0, tried = false;
  const begin = () => { sound.wake().then((ok) => { if (!ok || playing) return; playing = true; hint.textContent = touch ? 'Tap again to rev it' : 'Move along the wave to rev it'; }, () => {}); }, reach = () => Math.min(H * .30, W * .5);
  const press = (e) => { if (state !== 'waiting') return; near = 1; pt = e.timeStamp; begin(); gas = Math.max(gas, .5); };
  const listen = (e) => { const dt = e.timeStamp - pt; if (dt > 0 && dt < 200) gas = Math.min(1, gas + Math.abs(e.clientX - px) / W * 1.5); px = e.clientX; pt = e.timeStamp; near = smooth(reach(), reach() * .7, Math.abs(e.clientY - H / 2)) * !button.contains(e.target); if (!tried) { tried = true; begin(); } };
  const hear = (now, dt) => { gas *= Math.exp(-dt * 2.2); if (!playing || state !== 'waiting' || now - told < 50) return; told = now; try { sound.hover(document.hidden || !alive ? 0 : near, gas); } catch { playing = false; } };
  const quiet = () => { near = 0; if (playing && state === 'waiting') sound.hover(0, 0); };
  box.addEventListener('click', press); addEventListener('pointermove', listen); document.addEventListener('pointerleave', quiet); document.addEventListener('visibilitychange', quiet);
  const move = (e) => { hand.tx = ((e.clientX / W - .5) * W) / Math.min(W * .84, 1500) + .5; hand.tz = 1; }, out = () => { hand.tz = 0; };
  if (!calm) { addEventListener('pointermove', move); document.addEventListener('pointerleave', out); }

  const start = performance.now(); let last = start, loud = 0;
  function draw(now) {
    frame = calm ? 0 : requestAnimationFrame(draw);
    const dt = Math.min(.05, Math.max(0, now - last) / 1000), s = since(), f = s - late; last = now; const ease = 1 - Math.exp(-dt * 7);
    hand.x += (hand.tx - hand.x) * ease; hand.z += (hand.tz - hand.z) * ease; keen += ((button.matches(':hover,:focus-visible') ? .28 : 0) - keen) * ease;
    hear(now, dt); const flash = (at) => Math.exp(-(((s - at) / .085) ** 2)); // the indicators flash twice; so does the wave
    loud = state === 'going' ? Math.max(flash(.1), flash(.38)) + (heard ? sound.level() * 3 : .35 * smooth(.45, .7, s)) : state === 'asked' ? .45 + .25 * Math.sin(now / 160) : Math.max(keen, playing ? sound.level() * 2.2 : 0);
    gl.uniform2f(U.size, W, H); gl.uniform1f(U.t, calm ? 3.1 : 3.1 + (now - start) / 1000); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.loud, loud); gl.uniform1f(U.grow, calm ? 1 : alive ? .06 + .94 * smooth(0, 1300, now - alive) : .06);
    gl.uniform1f(U.fly, aimed ? Math.max(0, f - FLY) : 0); gl.uniform1f(U.gone, state === 'going' ? (aimed ? smooth(LAND - .1, LAND + .95, f) : smooth(.5, 1.3, f)) : 0); gl.uniform3f(U.hand, hand.x, 0, hand.z);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, lines * per);
  }
  draw(start); if (calm) addEventListener('resize', () => draw(start));

  return {
    get playing() { return playing; },
    aim(points) { // each line of the wave goes to the part of the car nearest to it, so nothing has to cross the screen
      if (!points?.length) return; const n = lines * per, to = new Float32Array(n * 3); points = Array.from({ length: n }, (_, i) => points[i % points.length]).sort((p, q) => p[0] - q[0]);
      for (let i = 0; i < lines; i++) points.slice(i * per, (i + 1) * per).sort((p, q) => p[1] - q[1]).forEach((p, j) => to.set(p, (i * per + j) * 3));
      bind('to', 3, to); aimed = true;
    },
    stop() { cancelAnimationFrame(frame); removeEventListener('resize', size); removeEventListener('pointermove', move); document.removeEventListener('pointerleave', out); removeEventListener('pointermove', listen); document.removeEventListener('pointerleave', quiet); document.removeEventListener('visibilitychange', quiet); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
