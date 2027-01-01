// Scrolling moves the camera around the car. All the text is ordinary HTML and reads fine without this file.
import * as THREE from 'three';
import { createCar } from './car.js';
import { createStudio } from './studio.js';
import { studioEnv } from './env.js';
import { proctoring, esc } from './demos.js';
import { paints, chosen, store, swatches, mark as markPaint } from './paints.js';
import { intro } from './intro.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;

/* ---------- PhishGuard game: real, fake with the giveaway in [brackets], reason, fake first? ---------- */
{
  const R = [
    ['amazon.com/orders', 'a[rn]azon.com/orders', 'That isn’t an m. It’s an r and an n sitting close together.', 1],
    ['accounts.google.com', 'google.com.[account-check.net]', 'Only the end of the name counts, and it isn’t google.com.', 0],
    ['netflix.com/account', 'https://www.[netflix-billing.com]', 'HTTPS and “www” prove nothing. Anyone can have them.', 1],
    ['paypal.com/signin', 'paypa[1].com/signin', 'The last letter of the name is the number one.', 0],
  ];
  const box = $('.game'); let i = 0;
  const show = () => {
    const [real, fake, why, first] = R[i], two = [['real', real], ['fake', fake.replace(/[[\]]/g, '')]]; if (first) two.reverse();
    box.innerHTML = `<p class="q">One of these is fake. Which one?</p>${two.map(([c, t]) => `<button class="${c}">${esc(t)}</button>`).join('')}<p class="why" role="status"></p>`;
    const picks = [...box.querySelectorAll('button')];
    picks.forEach((b) => { b.onclick = () => {
      picks.forEach((x) => { x.disabled = true; });
      box.querySelector('.fake').innerHTML = esc(fake).replace('[', '<mark>').replace(']', '</mark>');
      box.querySelector('.why').textContent = `${b.className === 'fake' ? 'You got it.' : 'Not that one.'} ${why} `;
      const next = document.createElement('button'); next.textContent = 'Try another'; next.onclick = () => { i = (i + 1) % R.length; show(); box.querySelector('button').focus({ preventScroll: true }); };
      box.querySelector('.why').append(next);
    }; });
  };
  show(); proctoring($('.watch'));
}

/* ---------- where we are on the page ---------- */
let snap = true; // the camera goes straight to its place instead of flying there
const chapters = $$('[data-ch]'), about = $('#about'); let mids = [], aboutTop = 1e9;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function measure() { mids = chapters.map((c) => { const r = c.getBoundingClientRect(); return r.top + scrollY + r.height / 2; }); aboutTop = about.getBoundingClientRect().top + scrollY; }
function where() { // 0 is the first chapter, 1 the second; it rests at each one
  const y = scrollY + innerHeight / 2; if (y <= mids[0]) return 0;
  const i = mids.findIndex((m, k) => y < (mids[k + 1] ?? Infinity)); if (i >= mids.length - 1) return mids.length - 1;
  return i + smooth(.1, .9, (y - mids[i]) / (mids[i + 1] - mids[i]));
}
const links = $$('header nav a');
function mark() {
  const s = where(), id = aboutTop - scrollY < innerHeight / 2 ? 'about' : chapters[Math.round(s)].id;
  links.forEach((a) => (a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  const on = $('header nav [aria-current]'), nav = $('header nav'); if (on && on !== mark.on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - 60; mark.on = on;
  root.classList.toggle('sheeted', scrollY > aboutTop - 60);
  root.classList.toggle('past', scrollY > innerHeight * .4);
}
addEventListener('scroll', mark, { passive: true }); addEventListener('resize', measure); new ResizeObserver(() => { measure(); mark(); }).observe($('main'));
// Menu links: a neighbouring chapter is a smooth glide; anything further is a quick fade, not a race through the whole tour.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = chapters.findIndex((c) => '#' + c.id === a.hash); if (i < 0 && a.hash !== '#about') return;
  e.preventDefault(); history.replaceState(null, '', a.hash); measure(); const top = i < 0 ? aboutTop : i ? mids[i] - innerHeight / 2 : 0;
  if (Math.abs(top - scrollY) < innerHeight * 2.6 || calm) { scrollTo({ top }); return; }
  $('#veil').classList.add('on'); setTimeout(() => { scrollTo({ top, behavior: 'instant' }); snap = true; setTimeout(() => $('#veil').classList.remove('on'), 60); }, 230);
});
measure(); mark();

/* ---------- off to the ride, and back ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-drive]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || calm) return;
  e.preventDefault(); $('#veil').classList.add('on'); setTimeout(() => { location.href = a.href; }, 380);
});
{ // addresses from the first version of the site still lead somewhere sensible
  const old = { projects: 'cineva', engine: 'about', cockpit: 'about', boot: 'experience' }, want = location.hash.slice(1);
  if (want === 'drive') location.replace('drive.html');
  const to = document.getElementById(old[want] || want); const jump = () => { const i = chapters.indexOf(to); measure(); snap = true; scrollTo({ top: i < 0 ? to.getBoundingClientRect().top + scrollY : i ? mids[i] - innerHeight / 2 : 0, behavior: 'instant' }); };
  if (to) { jump(); addEventListener('load', () => setTimeout(jump)); }
}

stage().catch((err) => { console.error(err); intro.fail(); }); // without 3D, the page still reads fine

async function stage() {
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; // film-like: deep shadows, soft highlights
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // redrawn only when a part of the car moves
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .04, 80);
  const loading = createCar(); const envs = {}, envFor = (i) => (envs[i] ??= studioEnv(renderer, paints()[i].room)); envFor(chosen()); // the reflections are worked out while the car downloads
  const car = await loading; scene.add(car.group);
  const room = createStudio(); scene.add(room.group);
  const key = new THREE.DirectionalLight(0xffffff, .7); key.position.set(2.5, 9, 3.5); key.castShadow = true; key.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 30 }); scene.add(key);
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(22px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(62, 56, 388, 144, 50); x.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; return m;
  })(); car.group.add(blob);

  /* paint */
  let dirty = true; const box = $('.paint');
  function paint(i) {
    const p = paints()[i]; car.setPaint(p.paint, p.trim || p.accent, p.flip); room.setPalette(p.room); store.set('paint', i);
    scene.environment = envFor(i);
    root.style.setProperty('--tone', p.tone);
    markPaint(box, i); dirty = true;
  }
  swatches(box, paint);
  addEventListener('pageshow', (e) => { $('#veil').classList.remove('on'); if (e.persisted) { swatches(box, paint); paint(chosen()); } }); // back from the ride, perhaps in a new colour

  /* the dashboard reads a contract */
  function screens() {
    const F = (w, s) => `${w} ${s}px "Mona Sans", Arial, sans-serif`;
    let { ctx: c, c: k, t } = car.touch, W = k.width;
    c.fillStyle = '#101216'; c.fillRect(0, 0, W, k.height); c.fillStyle = '#f3f1ec'; c.font = F(700, 42); c.fillText('Non-disclosure agreement', 40, 70);
    [['What counts as confidential', 'Found'], ['How long it lasts', 'Found'], ['Returning documents', 'Missing', '#6b2219'], ['Which law applies', 'Ask a person', '#57431a'], ['Who can see it', 'Found']].forEach(([a, b, bg], i) => {
      const y = 100 + i * 74; if (bg) { c.fillStyle = bg; c.fillRect(20, y, W - 40, 68); } c.fillStyle = '#f3f1ec'; c.font = F(500, 33); c.fillText(a, 40, y + 45); c.font = F(700, 33); c.textAlign = 'right'; c.fillText(b, W - 40, y + 45); c.textAlign = 'left'; });
    t.needsUpdate = true; ({ ctx: c, c: k, t } = car.cluster); W = k.width;
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, W, k.height); c.fillStyle = '#fff'; c.font = F(700, 74); c.fillText('1 clause missing', 44, 125, W - 88); c.font = F(500, 42); c.fillText('1 needs a person', 44, 195); t.needsUpdate = true; dirty = true;
  }
  screens(); document.fonts?.load('700 40px "Mona Sans"').then(screens);

  /* camera: a view for each chapter, and the way in and out through the door */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const around = (at, r, yaw, pitch, fov, more) => ({ at: V3(...at), r, yaw, pitch, fov, ...more });
  const K = [
    around([0, .62, 0], 7.6, .62, .07, 30, { side: 0 }),
    around([-1.2, .72, 0], 3.1, Math.PI - .62, .80, 36, { side: -1 }),
    around([-.02, .74, .8], 2.7, 1.72, .13, 34, { side: 1 }),
    { pos: V3(-.33, .945, .30), at: V3(.46, .69, .06), fov: 52, side: -1 },
    around([1.75, .46, 0], 4.4, .34, .05, 32, { side: 1 }),
    around([1.42, .52, 0], 3.2, .5, .80, 36, { side: -1 }),
    around([0, .5, 0], 8.4, Math.PI / 2, .045, 30, { side: 0 }),
  ];
  const DOOR = V3(-.72, .98, 2.35), D_AT = V3(-.12, .74, .1);
  const place = (k, tall) => k.pos ? k.pos.clone() : V3(Math.cos(k.pitch) * Math.cos(k.yaw), Math.sin(k.pitch), Math.cos(k.pitch) * Math.sin(k.yaw)).multiplyScalar(k.r * tall).add(k.at);
  const mix = THREE.MathUtils.lerp;
  function view(s, tall) {
    const i = Math.min(K.length - 2, Math.floor(s)), u = s - i, a = K[i], b = K[i + 1], out = { fov: mix(a.fov, b.fov, u), side: mix(a.side, b.side, u) };
    if (a.pos || b.pos) {
      const first = u < .5, w = first ? u * 2 : u * 2 - 1;
      out.pos = first ? place(a, tall).lerp(DOOR, w) : DOOR.clone().lerp(place(b, tall), w);
      out.at = first ? a.at.clone().lerp(D_AT, w) : D_AT.clone().lerp(b.at, w);
    } else {
      const k = { at: a.at.clone().lerp(b.at, u), r: mix(a.r, b.r, u) + Math.sin(u * Math.PI) * 1.1, yaw: mix(a.yaw, b.yaw, u), pitch: mix(a.pitch, b.pitch, u) };
      out.at = k.at; out.pos = place(k, tall);
    }
    return out;
  }
  const bump = (s, a, b, c, d) => smooth(a, b, s) * (1 - smooth(c, d, s));

  let W = 0, H = 0, trim = 1; // trim drops if this computer can't keep up
  function size() { W = canvas.clientWidth; H = canvas.clientHeight; const quality = Math.min(devicePixelRatio, 1.6, Math.sqrt((touch ? 1.3e6 : 2.1e6) / (W * H))) * trim; renderer.setPixelRatio(quality); renderer.setSize(W, H, false); dirty = true; }
  addEventListener('resize', size); size();
  const eye = { x: 0, y: 0, tx: 0, ty: 0 }; if (!touch && !calm) addEventListener('pointermove', (e) => { eye.tx = e.clientX / innerWidth - .5; eye.ty = e.clientY / innerHeight - .5; });

  let s = where(), lead = s, last = 0, took = 0, count = 0, shown = false, posed = '', awake = !intro.busy;
  function draw(now) {
    requestAnimationFrame(draw);
    const gap = now - last, dt = Math.min(.05, gap / 1000); last = now;
    if (intro.waiting) return; // nothing to see behind the opening yet
    if (intro.busy) { dirty = true; eye.tx = eye.ty = 0; } else if (!awake) { awake = true; dirty = true; }
    if (scrollY >= aboutTop) { count = took = 0; return; } // the page has covered the car
    const goal = where(), ease = calm ? 1 : 1 - Math.exp(-dt * 10), was = s;
    if (snap) { s = lead = goal; snap = false; dirty = true; }
    lead += (goal - lead) * ease; s += (lead - s) * ease; if (Math.abs(goal - s) < .0003) s = lead = goal; // two soft steps, so it eases in as well as out
    const ex = eye.x, ey = eye.y; eye.x += (eye.tx - eye.x) * ease; eye.y += (eye.ty - eye.y) * ease;
    const firing = !calm && Math.abs(s - 1) < .3;
    if (!dirty && !firing && s === was && Math.abs(ex - eye.x) + Math.abs(ey - eye.y) < .0002) { count = took = 0; return; }
    dirty = false; frame(s, now, firing, intro.light(), intro.glow());
    if (!shown) { shown = true; canvas.classList.add('on'); }
    // if frames are late again and again (not just once), draw slightly fewer pixels
    if (intro.busy) { count = took = 0; return; }
    if (++count > 8 && gap > 21) took++; if (count === 48) { if (took > 16 && trim > .55) { trim *= .84; size(); } count = took = 0; }
  }
  function frame(s, now, firing, up, glow, mirror = 1) { // up is how far the studio lights have come on, glow is the headlights during the opening
    const upright = W / H < .95, v = view(s, upright ? mix(2.1, 3, smooth(5.2, 6, s)) * clamp(.5 / (W / H), .6, 1) : clamp(1.6 / (W / H), 1, 1.5));
    const near = smooth(1.2, 3, v.pos.distanceTo(v.at)), side = V3(0, 1, 0).cross(v.pos.clone().sub(v.at)).normalize();
    v.pos.addScaledVector(side, eye.x * (.06 + .5 * near)); v.pos.y = Math.max(.12, v.pos.y - eye.y * (.03 + .3 * near));
    camera.fov = upright && K[3].pos.distanceTo(v.pos) < 1 ? 66 : v.fov; camera.aspect = W / H; camera.position.copy(v.pos); camera.lookAt(v.at);
    // the car sits beside the card, or above it on a phone
    if (upright) camera.setViewOffset(W, H, 0, H * mix(-.13, .2, bump(s, .1, .7, 5.3, 5.9)), W, H); else camera.setViewOffset(W, H, -v.side * W * .21, -H * .11 * (1 - bump(s, .1, .7, 5.3, 5.9)), W, H);

    Object.assign(car.state, { deck: bump(s, .45, .95, 1.1, 1.5), doorR: 1.35 * Math.max(bump(s, 2.08, 2.4, 2.7, 2.95), bump(s, 3.05, 3.3, 3.6, 3.9)), bonnet: bump(s, 4.5, 4.95, 5.1, 5.6), doorL: 0 }); const pose = Object.values(car.state).join(); if (pose !== posed) { posed = pose; car.pose(); renderer.shadowMap.needsUpdate = true; }
    const shine = Math.max(1 - smooth(.45, .8, s), bump(s, 3.6, 3.95, 4.2, 4.55), smooth(5.45, 5.8, s));
    const dark = bump(s, 3.55, 3.95, 4.1, 4.5), lit = (1 - dark * .86) * up, inside = bump(s, 2.6, 2.9, 3.1, 3.4);
    car.lights(dark > .25); car.setGlare(dark);
    if (glow) { car.lights(true); car.setGlare(glow * 1.47 - .47); car.M.head.color.set(0x55585f).lerp(WHITE, glow); car.M.tail.color.set(0x7a0d08).lerp(RED, glow); } // fades all the way out, so the lamps don't snap off
    car.tint(inside > .2 ? .2 : .74);
    scene.environmentIntensity = .1 + lit * .95; key.intensity = 1.15 * lit; room.setLight(lit); blob.material.opacity = .25 + .45 * lit;
    car.cylinders.forEach((c, i) => { c.mat.emissiveIntensity = firing ? .7 * Math.max(0, Math.sin(now / 260 - i * 1.05)) ** 4 : 0; });
    room.render(renderer, scene, camera, car.group, shine * up * mirror, [car.cabin, car.engine, car.boot, blob]);
  }
  const WHITE = new THREE.Color(0xffffff), RED = new THREE.Color(0xff1a10);
  // For the opening: draws the car once, finds its edges and highlights, and picks n points along them.
  function outline(n) {
    frame(0, 0, false, 1, 0, 0); const w = Math.min(960, Math.round(W)), h = Math.round(w * H / W), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = (i) => d[i * 4] * .5 + d[i * 4 + 1] * .35 + d[i * 4 + 2] * .15;
    const at = [], sum = []; let total = 0;
    for (let v = 1; v < h - 1; v++) for (let u = 1; u < w - 1; u++) { const i = v * w + u, edge = Math.abs(L(i + 1) - L(i - 1)) + Math.abs(L(i + w) - L(i - w)); if (edge > 16) { total += Math.min(edge, 90) ** .7; at.push(i, edge); sum.push(total); } }
    if (sum.length < 200) return null; const out = [];
    for (let k = 0, j = 0; k < n; k++) { const want = (k + Math.random()) / n * total; while (sum[j] < want && j < sum.length - 1) j++; const i = at[j * 2]; out.push([(i % w + Math.random()) * W / w, (Math.floor(i / w) + Math.random()) * H / h, .35 + .65 * Math.min(1, at[j * 2 + 1] / 90)]); }
    return out;
  }
  paint(chosen());
  // Get every part ready before showing anything, so nothing stutters the first time it comes into view.
  const all = []; car.group.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; all.push(o); } });
  camera.position.set(7, 1.5, 4); camera.lookAt(0, .5, 0); renderer.shadowMap.needsUpdate = true; await renderer.compileAsync(scene, camera); renderer.render(scene, camera); all.forEach((o) => { o.frustumCulled = true; });
  dirty = true; requestAnimationFrame(draw); intro.ready(outline);
  if (new URLSearchParams(location.search).has('debug')) window.debug = { renderer, scene, car, camera, K, paint, jump() { s = where(); dirty = true; }, redraw() { dirty = true; } };
}
