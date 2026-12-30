// The ride: just the car and the road. Everything about my work is in the studio, on the main page.
import * as THREE from 'three';
import { createCar } from './car.js';
import { createWorld } from './world.js';
import { createPlay, clockText } from './play.js';
import { skyEnv } from './env.js';
import { sound } from './sound.js';
import { paints, chosen, unlocked, store, swatches, mark } from './paints.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const colours = (p) => { root.style.setProperty('--room', p.room); root.style.setProperty('--ui', p.ui); };
colours(paints()[chosen()]);

const leave = (href) => { sound.stop(); const v = $('#veil'); v.classList.add('on', 'quiet'); setTimeout(() => { location.href = href; }, calm ? 0 : 380); };
$('.back').onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); leave(e.currentTarget.href); };
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

boot().catch((err) => { console.error(err); $('#veil p').innerHTML = 'This device can’t run the 3D drive.<br><a href="index.html">Back to the portfolio</a>'; });

async function boot() {
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = Math.min(devicePixelRatio, 1.6, Math.sqrt((touch ? 1.3e6 : 2.1e6) / (innerWidth * innerHeight)));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .45, 1400);
  const loading = createCar(), world = createWorld(touch); scene.add(world.group); // the road is built while the car downloads
  const car = await loading; scene.add(car.group); [car.cabin, car.engine].forEach((g) => g.traverse((o) => { if (o.isMesh) o.castShadow = false; })); // hidden by the body
  scene.fog = new THREE.Fog('#fff', 60, 780);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.25); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 160 }); scene.add(key, key.target);
  const beam = new THREE.SpotLight(0xfff2dc, 0, 75, .52, .7, 1.1); beam.position.set(2.1, .75, 0); beam.target.position.set(16, -.6, 0); car.group.add(beam, beam.target);
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(22px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(62, 56, 388, 144, 50); x.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .65, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; return m;
  })(); car.group.add(blob);

  let toastT; const toast = (m, s = 3.6) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), s * 1000); };
  const play = createPlay(world, { sound, say: toast, lapped() {
    if (unlocked()) return; store.set('toured', true); swatches($('.paint'), paint); mark($('.paint'), chosen());
    setTimeout(() => { toast('Your first full lap unlocks a secret paint. It’s the last one in the row.', 7); sound.ding(9); }, 3200);
  } });

  /* ---------- paint, day and night ---------- */
  let pal, env, night = 0, nightGoal = 0, nightSet = null; const moon = new THREE.Color('#8fa4ff');
  function paint(i) {
    pal = paints()[i]; store.set('paint', i); colours(pal); mark($('.paint'), i);
    car.setPaint(pal.paint, pal.trim || pal.accent, pal.flip); world.setPalette(pal); play.setPalette(pal);
    env?.dispose(); env = skyEnv(renderer, pal.w); scene.environment = env;
    hemi.color.set(pal.w.sky).lerp(new THREE.Color('#fff'), .72); hemi.groundColor.set(pal.w.ground).lerp(new THREE.Color('#a39a8c'), .65); nightSet = null; screens(0);
  }
  swatches($('.paint'), paint);
  function screens(kmh) { // the car's own dashboard
    const F = (w, s) => `${w} ${s}px "Mona Sans", Arial, sans-serif`;
    let { ctx: c, c: k, t } = car.cluster, W = k.width, H = k.height;
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, W, H); c.fillStyle = pal.accent; c.fillRect(0, H - 14, W * Math.min(1, kmh / 180), 14);
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.font = F(700, 170); c.fillText(Math.round(kmh), W / 2, 178); c.font = F(600, 40); c.fillText('km/h', W / 2, 232); c.textAlign = 'left'; t.needsUpdate = true;
    ({ ctx: c, c: k, t } = car.touch); W = k.width; H = k.height; const lap = play.lap;
    c.fillStyle = pal.room; c.fillRect(0, 0, W, H); c.fillStyle = pal.ink; c.font = F(600, 46); c.fillText('This lap', 44, 92); c.fillText('Best lap', 44, 312); c.font = F(700, 120); c.fillText(lap.on ? clockText(lap.t) : '0:00.0', 44, 212); c.fillText(lap.best ? clockText(lap.best) : 'Not yet', 44, 432, W - 88); t.needsUpdate = true;
  }

  /* ---------- driving ---------- */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, SEAT = V3(-.33, .945, .37), LANE = -2.6;
  let W = 1, H = 1, tall = false, camYaw = 0, look = 0;
  const D = { x: 0, z: 0, h: 0, v: 0, s: 0, side: 0, steer: 0, auto: false, inside: false, roll: 0, dip: 0, y: 0, vy: 0, m: 0, air: 0, pitch: 0, slide: 0, locked: false, rough: false };
  const keys = {}, fwd = V3(1, 0, 0), ct = V3(0, 0, 0), tmp = V3(0, 0, 0);
  const slope = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const veil = (f) => { const v = $('#veil'); v.classList.add('on', 'quiet'); setTimeout(() => { f(); setTimeout(() => v.classList.remove('on'), 90); }, calm ? 0 : 400); };
  function putCar(s) { const p = world.at(s, LANE), h = world.headingAt(s); Object.assign(D, { x: p.x, z: p.z, h, m: h, s, side: LANE, v: 0, steer: 0, y: 0, vy: 0, air: 0, pitch: 0, slide: 0 }); play.jumped(); camYaw = h; }
  const toStart = () => putCar(world.S.START - 24);
  const setAuto = (on) => { D.auto = on; if (on) look = 0; $('[data-do=auto]').setAttribute('aria-pressed', on); };
  const how = () => toast(touch ? 'Hold Go to drive. Drift works best in a corner.' : 'W or ↑ to go, A and D or ← → to steer. Hold Space in a corner to drift.', 7);

  { // map, with the start line marked
    const xs = world.points.map((p) => p.x), zs = world.points.map((p) => p.z), a = Math.min(...xs), b = Math.min(...zs), line = (n, m) => { const p = world.at(world.S.START, n), q = world.at(world.S.START, m); return `M${p.x} ${p.z}L${q.x} ${q.z}`; };
    $('#map').setAttribute('viewBox', `${a - 14} ${b - 14} ${Math.max(...xs) - a + 28} ${Math.max(...zs) - b + 28}`);
    $('#map').innerHTML = `<path d="M${world.points.filter((_, i) => i % 9 === 0).map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join('L')}Z"/><path class="start" d="${line(-15, 15)}"/><circle class="me" r="15"/>`;
  }
  const me = $('#map .me');

  function drive(dt) {
    let gas = keys.gas ? 1 : 0, brake = keys.brake ? 1 : 0, st = (keys.left ? 1 : 0) - (keys.right ? 1 : 0), hand = keys.hand ? 1 : 0;
    if (D.auto && (gas || brake || st || hand)) { setAuto(false); toast('You have the wheel'); }
    if (D.auto) {
      gas = D.v < 24.7 ? .85 : 0; brake = D.v > 25.4 ? Math.min(1, .25 + (D.v - 25) * .3) : 0;
      const p = world.at(D.s + 7 + D.v * .5, LANE), e = slope(Math.atan2(-(p.z - D.z), p.x - D.x) - D.h);
      D.steer += (clamp(e * 1.5, -.5, .5) - D.steer) * Math.min(1, dt * 9);
    } else {
      const max = .5 / (1 + D.v * .19); D.steer += (st * max - D.steer) * Math.min(1, dt * (st ? 5 : 8));
      const e = slope(world.headingAt(D.s + D.v * .35) - D.h); // a light hand from the road
      if (Math.abs(e) < 1.1 && D.v > 3 && !hand && !D.air && D.slide < .12) D.h += e * dt * (st ? .5 : 1.9);
    }
    const rough = D.rough = Math.abs(D.side) > world.half + .6, drifting = hand && D.v > 7; D.locked = !!hand && D.v > 5 && !st;
    if (D.air) gas = brake = hand = 0;
    D.v += (gas * (15 - D.v * .19) - (brake ? 24 * brake : 0) - (hand ? (st ? 4 : 11) : 0) - .35 - D.v * .035 - (rough ? D.v * .85 : 0)) * dt;
    if (D.v < 0) D.v = keys.brake && !D.auto ? Math.max(-5, D.v + 18 * dt) : 0;
    if (!D.air) D.h += D.v * Math.tan(D.steer) / 2.72 * dt * (drifting ? 2.1 : 1);
    // the car keeps going where it was going; the tyres pull that round to where it points
    let slip = slope(D.h - D.m); if (Math.abs(slip) > .95) { slip = Math.sign(slip) * .95; D.h = D.m + slip; }
    D.m += slip * (D.auto ? 1 : D.air ? 0 : Math.min(1, dt * (drifting ? 1.2 : Math.abs(slip) > .14 && gas ? 2.6 : 9))); D.slide = Math.abs(slope(D.h - D.m)); D.v -= Math.sin(D.slide) * Math.abs(D.v) * .5 * dt;
    D.x += Math.cos(D.m) * D.v * dt; D.z -= Math.sin(D.m) * D.v * dt;
    const q = world.locate(D.x, D.z, D.s); D.s = q.s; D.side = q.side;
    if (world.S.inTunnel(D.s) && Math.abs(D.side) > world.half + .35) { const k = Math.sign(D.side) * (world.half + .3), p = world.at(D.s, k); D.x = p.x; D.z = p.z; D.side = k; D.v *= 1 - Math.min(.9, dt * 1.5); D.m = D.h; }
    const gy = play.groundAt(D.s, D.side); // ramps
    if (D.y > gy + .08) { D.air += dt; D.vy -= 15 * dt; D.y += D.vy * dt; if (D.y <= gy) { D.y = gy; D.vy = 0; D.dip -= .03; sound.thunk(); play.landed(D.air); D.air = 0; } } else { const up = Math.min(gy - D.y, 9 * dt); D.vy = D.air ? 0 : Math.max(0, up / dt); D.y = Math.max(0, D.y + up); D.air = 0; }
    D.pitch += ((D.air ? Math.atan2(D.vy, D.v + 6) * .7 : gy > 0 ? .167 : 0) - D.pitch) * Math.min(1, dt * (D.air ? 3 : 12));
    if (Math.abs(D.side) > 34) { const s = D.s; veil(() => putCar(s)); toast('Back on the road'); D.side = 0; }

    car.group.position.set(D.x, D.y + (rough && D.v > 3 ? Math.sin(performance.now() / 28) * .012 : 0), D.z);
    D.roll += (clamp(D.steer * D.v * D.v * .0011, -.03, .03) - D.roll) * Math.min(1, dt * 6); D.dip += ((gas * .010 - (brake && D.v > .5 ? .016 : 0)) - D.dip) * Math.min(1, dt * 5);
    car.group.rotation.set(D.roll, D.h, D.dip + D.pitch, 'YXZ'); blob.material.opacity = D.y > .1 ? 0 : .65;
    for (const w of car.wheels) { w.spin.rotation.z -= w.s * D.v * dt / w.r; if (w.front) w.hub.rotation.y = (w.s < 0 ? Math.PI : 0) + D.steer; }
    car.steer.rotation.x = -D.steer * 4.5; play.update(dt, D, H * renderer.getPixelRatio());
    car.M.tail.color.set(brake || hand ? 0xff3524 : 0xc81208);
    const gear = 14, r = Math.min(1, (Math.abs(D.v) % gear) / gear * .6 + Math.abs(D.v) / 60 + .04); sound.rev(D.v < .5 ? gas * .25 : r, gas, world.S.inTunnel(D.s));
    world.update(dt, { pos: car.group.position });
    me.setAttribute('cx', D.x); me.setAttribute('cy', D.z);

    // chase camera, or the driver's own eyes
    fwd.set(Math.cos(D.h), 0, -Math.sin(D.h));
    if (D.inside) {
      car.group.updateMatrixWorld(); camera.position.copy(car.group.localToWorld(tmp.copy(SEAT)));
      ct.set(6, tall ? .1 : -.05, .25); ct.applyAxisAngle(V3(0, 1, 0), clamp(look, -1.5, 1.5)); car.group.localToWorld(ct); ct.y += .35; camera.fov = tall ? 80 : 66;
    } else {
      camYaw += slope(D.m + slope(D.h - D.m) * .35 - camYaw) * Math.min(1, dt * 3.4);
      const back = (tall ? 9.5 : 6.9) + D.v * .035, a = camYaw + look; camera.position.set(D.x - Math.cos(a) * back, 2.25 + D.v * .012 + D.y * .6, D.z + Math.sin(a) * back);
      const f = Math.cos(look) * .5 + .5; ct.set(D.x + fwd.x * 5 * f, 1.35 + D.y * .7, D.z + fwd.z * 5 * f); camera.fov = (tall ? 58 : 46) + D.v * .3;
    }
  }

  /* ---------- controls ---------- */
  const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const press = (d) => $(`[data-do=${d}]`).click();
  addEventListener('pointerdown', () => sound.start(), { once: true }); addEventListener('keydown', () => sound.start(), { once: true }); // browsers only allow sound after a press
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' && document.activeElement?.closest?.('button,a')) return;
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); } if (e.repeat) return;
    if (e.code === 'KeyC') press('camera'); if (e.code === 'KeyN') press('night'); if (e.code === 'KeyR') press('reset'); if (e.code === 'KeyH') sound.horn();
  });
  addEventListener('keyup', (e) => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  $$('#pedals button').forEach((b) => { const k = b.dataset.key; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = true; }; b.onpointerup = b.onpointercancel = () => { keys[k] = false; }; b.oncontextmenu = (e) => e.preventDefault(); });
  let finger = null; // drag to look around
  canvas.onpointerdown = (e) => { if (finger) return; finger = { id: e.pointerId, x: e.clientX }; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (finger?.id !== e.pointerId) return; look = clamp(look - (e.clientX - finger.x) * .006, -3.1, 3.1); finger.x = e.clientX; };
  canvas.onpointerup = canvas.onpointercancel = (e) => { if (finger?.id === e.pointerId) finger = null; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'), d = b?.dataset.do; if (!b) return; b.blur();
    if (d === 'sound') { const on = sound.toggle(); b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on); }
    if (d === 'auto') setAuto(!D.auto);
    if (d === 'night') { nightGoal = 1 - nightGoal; b.setAttribute('aria-pressed', !!nightGoal); }
    if (d === 'camera') { D.inside = !D.inside; look = 0; b.setAttribute('aria-pressed', D.inside); }
    if (d === 'reset') veil(() => { setAuto(false); toStart(); how(); });
  });

  /* ---------- frame ---------- */
  function resize() { W = innerWidth; H = innerHeight; tall = W / H < 1 || W <= 760; camera.aspect = W / H; renderer.setPixelRatio(quality); renderer.setSize(W, H, false); }
  addEventListener('resize', resize); resize();
  let last = performance.now(), took = 0, frames = 0, dial = 0, cuts = 0, heavy = 0, shown = false;
  function easeOff(avg) { // drop sharpness first, then shadows
    if (quality > .8) { quality = Math.max(.8, quality - (avg > .06 ? .6 : .25)); resize(); } else if (cuts < 1 && avg > .027) { cuts = 1; key.castShadow = false; } else if (cuts < 2 && avg > .05) { cuts = 2; quality = .55; resize(); }
  }
  function step(dt) {
    const was = night; night += Math.sign(nightGoal - night) * Math.min(Math.abs(nightGoal - night), dt / (calm ? .01 : 1.8));
    if (night !== was || nightSet === null) { nightSet = night; world.setNight(night); scene.fog.color.copy(world.horizon); key.color.set(pal.w.light).lerp(moon, night); car.setGlare(night); hemi.intensity = 1.25 - .97 * night; beam.intensity = night * 260; scene.environmentIntensity = .62 * (1 - .72 * night); key.intensity = 2.9 - 2.45 * night; }
    drive(dt); key.position.set(D.x - 22, 34, D.z - 30); key.target.position.set(D.x + fwd.x * 14, 0, D.z + fwd.z * 14);
    if (!finger) look *= 1 - Math.min(1, dt * 1.2);
    if ((dial += dt) > .1) { dial = 0; $('#speed b').textContent = Math.round(Math.abs(D.v) * 3.6); if (D.inside) screens(Math.abs(D.v) * 3.6); }
    camera.near = D.inside ? .04 : .45; camera.setViewOffset(W, H, 0, D.inside ? 0 : H * .045, W, H); camera.updateProjectionMatrix(); camera.lookAt(ct); camera.updateMatrixWorld();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; if (heavy) { if (!window.debug) easeOff(heavy); heavy = 0; }
    let left = clamp(raw, .0001, .3); while (left > 1e-6) { const d = Math.min(.05, left); step(d); left -= d; } // slow computers take several small steps, so nothing plays in slow motion
    renderer.render(scene, camera);
    if (!shown) { shown = true; look = calm ? 0 : 2.5; $('#veil').classList.remove('on'); how(); }
    if (raw > 1 || document.hidden) return;
    took += raw; if (++frames >= 24 && took > 1 || took > 3) { const avg = took / frames; frames = took = 0; if (avg > .0205) heavy = avg; }
  }
  paint(chosen()); car.lights(true); car.tint(.22); car.pose(); toStart(); step(.001); await renderer.compileAsync(scene, camera); renderer.render(scene, camera);
  if (new URLSearchParams(location.search).has('debug')) window.debug = { car, world, play, D, scene, camera, renderer, keys, putCar, setAuto, paint, run(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); renderer.render(scene, camera); } };
  setTimeout(() => { last = performance.now(); requestAnimationFrame(frame); }, 30);
}
