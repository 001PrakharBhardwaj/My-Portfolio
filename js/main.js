import * as THREE from 'three';
import { createCar } from './car.js';
import { createWorld } from './world.js';
import { createStudio } from './studio.js';
import { studioEnv, skyEnv } from './env.js';
import { poster } from './posters.js';
import { sound } from './sound.js';
import { createPlay, store } from './play.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

// bg colours the studio and the controls; w is the weather and the countryside that go with each paint
const PAINTS = [
  { name: 'Vermilion', paint: '#c80f02', accent: '#d81e05', bg: '#e2683f', ink: '#2b0a05', on: '#fff', w: { sky: '#4f95c4', haze: '#ffdcb0', ground: '#93a14c', dry: '#cdb163', hill: '#6d8c4f', far: '#8fa0b0', trees: ['#3f6d3a', '#64853a', '#c4762e'], sun: '#fff3d6', light: '#ffe3ba' } },
  { name: 'Marigold', paint: '#f09a00', accent: '#f2a200', bg: '#eab23c', ink: '#2a1c03', on: '#2a1c03', w: { sky: '#6fa8c8', haze: '#ffe2a0', ground: '#c9a844', dry: '#e6c765', hill: '#a39245', far: '#b09f8a', trees: ['#77852f', '#d08a24', '#b8571f'], sun: '#fff0c4', light: '#ffdc9c' } },
  { name: 'Ultramarine', paint: '#0a26b8', accent: '#2146e6', bg: '#5d8fe6', ink: '#081238', on: '#fff', w: { sky: '#2478cf', haze: '#d9ecf8', ground: '#6fa84c', dry: '#a3bd62', hill: '#4f8f56', far: '#7f9fc0', trees: ['#2c6f42', '#3f8a49', '#5e9a45'], sun: '#ffffff', light: '#fff6e6' } },
  { name: 'Pearl', paint: '#e9e6df', accent: '#d8336e', bg: '#dc87a5', ink: '#330c1d', on: '#fff', w: { sky: '#7dbbe4', haze: '#fdeaea', ground: '#8dba67', dry: '#b9cf83', hill: '#7fae72', far: '#a5afc9', trees: ['#f0a4c0', '#e884aa', '#5f9854'], sun: '#ffffff', light: '#fff1ec' } },
  { name: 'Black', paint: '#060608', accent: '#c21807', bg: '#a8402c', ink: '#230604', on: '#fff', w: { sky: '#3c3f7d', haze: '#ff9f6b', ground: '#7d7a48', dry: '#a98a52', hill: '#5c5a55', far: '#6e5474', trees: ['#35503a', '#4b5a38', '#7a4a34'], sun: '#ffd28a', light: '#ffc08a' } },
];
const SECRET = { name: 'Beetle wing, your reward', flip: true, paint: '#1f7a5a', accent: '#7a2bd6', bg: '#8579dc', ink: '#160f3a', on: '#fff', w: { sky: '#3f3aa6', haze: '#e6c4f2', ground: '#4f9584', dry: '#7fb59a', hill: '#4a6f9a', far: '#7a6fbe', trees: ['#2f7a78', '#6a4fb0', '#b05fae'], sun: '#fff0ff', light: '#f4dcff' } };

/* ---------- text version works with or without the car ---------- */
let lastFocus;
const reading = (on) => {
  root.classList.toggle('reading', on);
  if (on) { lastFocus = document.activeElement; scrollTo(0, 0); $('.back').focus(); } else lastFocus?.focus?.();
};
document.addEventListener('click', (e) => { const d = e.target.closest('[data-do]')?.dataset.do; if (d === 'text') reading(true); if (d === 'car') reading(false); });

try { boot(); } catch (err) { console.error(err); root.classList.add('reading'); $('.back').remove(); }

function boot() {
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = Math.min(devicePixelRatio, touch ? 1.6 : 1.8);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0403');
  const camera = new THREE.PerspectiveCamera(32, 1, .04, 1400);
  const car = createCar(); scene.add(car.group);
  const world = createWorld(touch); world.group.visible = false; scene.add(world.group);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  scene.add(key, key.target);
  const beam = new THREE.SpotLight(0xfff2dc, 0, 75, .52, .7, 1.1); beam.position.set(2.1, .75, 0); beam.target.position.set(16, -.6, 0); car.group.add(beam, beam.target);
  const shadowSize = (k) => { const c = key.shadow.camera; c.left = c.bottom = -k; c.right = c.top = k; c.near = 1; c.far = 160; c.updateProjectionMatrix(); };

  const room = createStudio(touch, [car.cabin, car.engine]), studio = room.group, mirror = room.mirror; scene.add(studio);
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(22px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(62, 56, 388, 144, 50); x.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .62, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; return m;
  })(); car.group.add(blob);

  /* ---------- paint ---------- */
  let view = 'locked';
  const play = createPlay(world, { say: (m, s) => toast(m, s), sound });
  if (store.get('toured', false) || store.get('letters', []).length === 7) PAINTS.push(SECRET); // earned by visiting every project (once, by finding seven letters)
  let nightGoal = 0, night = 0;
  let pal = PAINTS[0], env, lit = 0, litGoal = 0;
  const moon = new THREE.Color('#8fa4ff'); let nightSet = null;
  const surround = () => { env?.dispose(); env = view === 'drive' ? skyEnv(renderer, pal.w) : studioEnv(renderer, pal.bg); scene.environment = env; }; // what the paint reflects
  function paint(i) {
    if (!PAINTS[i]) i = 0;
    pal = PAINTS[i]; car.setPaint(pal.paint, pal.accent, pal.flip); world.setPalette(pal); play.setPalette(pal); room.setPalette(pal.bg); store.set('paint', i);
    surround();
    hemi.color.set(pal.w.sky).lerp(new THREE.Color('#fff'), .72); hemi.groundColor.set(pal.w.ground).lerp(new THREE.Color('#a39a8c'), .65);
    for (const [k, v] of [['--ink', pal.ink], ['--world', pal.bg], ['--accent', pal.accent], ['--on-accent', pal.on]]) root.style.setProperty(k, v);
    $$('#paints button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    if (scene.fog) scene.fog.color.copy(world.horizon);
    drawScreens();
  }
  const addPaint = (p, i) => { const b = document.createElement('button'); b.ariaLabel = b.title = p.name; b.innerHTML = `<i style="background:${p.flip ? 'conic-gradient(#1f9a6a,#2b52d8,#8a2bd6,#1f9a6a)' : p.paint}"></i>`; b.onclick = () => { paint(i); sound.click(); }; $('#paints').append(b); }; PAINTS.forEach(addPaint);

  function drawScreens(kmh = 0) {
    const F = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;
    let { ctx: c, c: k, t } = car.cluster, W = k.width, H = k.height;
    c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, W, H); c.fillStyle = pal.accent; c.fillRect(0, H - 14, W * (view === 'drive' ? Math.min(1, kmh / 180) : 1), 14);
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    if (view === 'drive') { c.textAlign = 'center'; c.font = F(800, 170); c.fillText(Math.round(kmh), W / 2, 178); c.font = F(600, 40); c.fillText('km/h', W / 2, 232); c.textAlign = 'left'; }
    else { c.font = F(800, 74); c.fillText('Prakhar Bhardwaj', 44, 122, W - 88); c.font = F(500, 42); c.fillText('AI and Python developer', 44, 190); }
    t.needsUpdate = true;
    ({ ctx: c, c: k, t } = car.touch); W = k.width; H = k.height;
    c.fillStyle = pal.bg; c.fillRect(0, 0, W, H); c.fillStyle = pal.ink; c.font = F(800, 66); c.fillText('BML Munjal', 44, 112); c.fillText('University', 44, 178);
    c.font = F(500, 38); c.fillText('Computer Science, 2024 to 2028', 44, 250, W - 88); c.fillStyle = pal.ink; c.fillRect(44, 318, W - 88, 108); c.fillStyle = '#fff'; c.font = F(700, 42); c.fillText('CGPA 7.97', 78, 387);
    t.needsUpdate = true;
  }

  /* ---------- camera ---------- */
  let W = 1, H = 1, tall = false;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const V = {
    locked: { at: V3(0, .62, 0), r: 6.9, yaw: .30, pitch: .055, fov: 32 },
    outside: { at: V3(0, .52, 0), r: 6.9, yaw: .74, pitch: .15, fov: 32, lim: [.02, 1.25], hint: 'Drag to walk around the car' },
    engine: { at: V3(-1.2, .72, 0), r: 2.75, yaw: Math.PI - .45, pitch: .86, fov: 38, lim: [.5, 1.3], span: .7, panel: 'skills' },
    boot: { at: V3(1.42, .52, 0), r: 2.7, yaw: .42, pitch: .80, fov: 38, lim: [.4, 1.2], span: .6, panel: 'experience' },
    cockpit: { seat: V3(-.33, .945, .37), yaw: .13, pitch: -.27, fov: 64, lim: [-.8, .5], span: 1.5, panel: 'about' },
  };
  let yaw = V.locked.yaw, pitch = V.locked.pitch, zoom = 1, gYaw = yaw, gPitch = pitch, idle = 0;
  const cp = V3(0, 0, 0), ct = V3(0, 0, 0), off = { x: 0, y: 0 };
  function viewPose(name, y, p) {
    const v = V[name];
    if (v.seat) return { pos: v.seat.clone(), at: v.seat.clone().add(V3(Math.cos(p) * Math.cos(y), Math.sin(p), -Math.cos(p) * Math.sin(y))), fov: tall ? 78 : v.fov };
    const fit = name === 'engine' || name === 'boot' ? Math.max(1, .95 / (W / H)) : Math.max(1, 1.45 / (W / H));
    const r = v.r * Math.min(2.7, fit) * zoom;
    return { pos: v.at.clone().add(V3(Math.cos(p) * Math.cos(y), Math.sin(p), Math.cos(p) * Math.sin(y)).multiplyScalar(r)), at: v.at.clone(), fov: v.fov };
  }
  let move = null; // {from,at,fov,via,t,len}
  const goal = { doorR: 0, doorL: 0, bonnet: 0, deck: 0 };
  const later = []; const after = (s, f) => later.push({ t: s, f });

  function go(name) {
    if (name === 'drive') return startDrive();
    if (view === 'drive') return leaveDrive(name);
    if (name === view) { if (V[name].panel) panel(V[name].panel); return; }
    const from = view; setView(name);
    const inOut = from === 'cockpit' || name === 'cockpit';
    Object.assign(goal, { bonnet: +(name === 'boot'), deck: +(name === 'engine') });
    if (name === 'cockpit') { goal.doorR = 1; after(calm ? .1 : 2.5, () => { goal.doorR = goal.doorL = 0; after(.55, () => sound.thunk()); }); }
    if (from === 'cockpit') { goal.doorR = 1; after(2, () => { if (view !== 'cockpit') { goal.doorR = 0; after(.5, () => sound.thunk()); } }); }
    else if (name !== 'cockpit') goal.doorR = goal.doorL = 0;
    sound.whirr();
    const v = V[name]; gYaw = yaw = v.yaw; gPitch = pitch = v.pitch; zoom = 1; idle = 0;
    move = { pos: camera.position.clone(), at: ct.clone(), fov: camera.fov, via: inOut ? V3(-.1, 1.22, 2.7) : null, t: from === 'cockpit' ? -.28 : 0, len: calm ? .01 : inOut ? 2.5 : 1.7 };
    panel(null); if (v.panel) after(move.len + .1, () => view === name && panel(v.panel));
    if (v.hint) toast(v.hint);
  }
  function setView(name) {
    view = name; body.dataset.view = name;
    $$('#dock button').forEach((b) => b.setAttribute('aria-current', b.dataset.go === name));
    car.tint(name === 'cockpit' || name === 'drive' ? .22 : .58);
    drawScreens(); lightCylinder(-1);
  }

  /* ---------- panel and small messages ---------- */
  const box = $('#panel'); let shown = null;
  function panel(id, next) {
    shown = id; body.classList.toggle('paneled', !!id); box.hidden = !id; if (!id) { box.replaceChildren(); return; }
    const s = $(`#text [data-panel="${id}"]`).cloneNode(true);
    const x = Object.assign(document.createElement('button'), { className: 'close', textContent: '×', ariaLabel: 'Close' });
    x.onclick = () => { closed = id; panel(null); if (view === 'drive' && D.hold) toast(touch ? 'Hold Go to drive on' : 'Press W to drive on'); };
    box.replaceChildren(x, s); box.scrollTop = 0; box.style.animation = 'none'; box.offsetWidth; box.style.animation = '';
    const foot = document.createElement('div'); foot.className = 'foot'; if (next) box.append(foot);
    for (const n0 of next || []) { const n = Object.assign(document.createElement('button'), { className: 'on', textContent: n0.label }); n.onclick = n0.run; foot.append(n); }
    $$('a[href^=http], a[href$=pdf]', box).forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  }
  let toastT; const toast = (m, s = 3.6) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), s * 1000); };
  let cylOn = -1;
  function lightCylinder(i) { cylOn = i; $$('[data-cyl]', box).forEach((d) => { const m = +d.dataset.cyl === i; d.classList.toggle('lit', m); if (m) d.scrollIntoView({ block: 'nearest' }); }); }
  box.addEventListener('pointerover', (e) => { const d = e.target.closest('[data-cyl]'); if (d && +d.dataset.cyl !== cylOn) lightCylinder(+d.dataset.cyl); });
  box.addEventListener('click', (e) => { const d = e.target.closest('[data-cyl]'); if (d) lightCylinder(+d.dataset.cyl); });

  /* ---------- labels that stick to the car ---------- */
  const doorsToggle = () => { const o = goal.doorR ? 0 : 1; goal.doorR = goal.doorL = o; o ? sound.whirr() : after(.5, () => sound.thunk()); };
  let beams = true;
  const SPOTS = [
    ['outside', [-.38, .70, .97], [0, 0, 1], 'Doors', doorsToggle], ['outside', [-.38, .70, -.97], [0, 0, -1], 'Doors', doorsToggle],
    ['outside', [.30, 1.04, .30], [.2, 1, .5], 'Get in', () => go('cockpit')], ['outside', [-1.2, 1.0, 0], [-.4, 1, 0], 'Engine', () => go('engine')],
    ['outside', [1.6, .66, 0], [.6, .8, 0], 'Boot', () => go('boot')], ['outside', [2.0, .5, -.66], [1, .2, -.5], 'Lights', () => { beams = !beams; car.lights(beams); sound.click(); }],
    ['cockpit', [.46, .872, .30], null, 'About me', () => panel('about')], ['cockpit', [.44, .79, -.10], null, 'Education', () => panel('education')],
    ['cockpit', [.33, .47, 0], null, 'Drive to my projects', () => go('drive')], ['cockpit', [.35, .50, -.42], null, 'Passenger seat', () => panel('contact')],
    ['boot', [1.40, .45, -.12], null, 'Experience', () => panel('experience')], ['boot', [1.50, .45, .27], null, 'Resume', () => open('assets/Prakhar-Bhardwaj-Resume.pdf', '_blank', 'noopener')],
    ...['Languages', 'Machine learning', 'Computer vision', 'Generative AI', 'Backend and web', 'Tools'].map((n, i) => ['engine', null, null, n, () => { if (shown !== 'skills') panel('skills'); lightCylinder(i); sound.click(); }, i]),
  ].map(([v, p, n, label, run, cyl]) => {
    const el = document.createElement('button'); el.className = 'spot off'; el.innerHTML = '<i></i><span></span>'; el.lastChild.textContent = label; el.onclick = run; $('#spots').append(el);
    return { v, p: p && V3(...p), n: n && V3(...n).normalize(), el, cyl };
  });
  const tmp = V3(0, 0, 0), tmp2 = V3(0, 0, 0);
  function placeSpots() {
    for (const s of SPOTS) {
      let show = s.v === view && !(tall && s.el.textContent === 'Lights') && !move && !root.classList.contains('reading');
      if (show) {
        if (s.cyl != null) car.cylinders[s.cyl].cap.getWorldPosition(tmp); else tmp.copy(s.p);
        if (s.n) show = s.n.dot(tmp2.copy(camera.position).sub(tmp).normalize()) > .12;
        tmp.project(camera);
        const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H;
        if (tmp.z > 1 || x < 0 || x > W || y < 50 || y > H - 70) show = false;
        else { const flip = x > W - 150; s.el.style.flexDirection = flip ? 'row-reverse' : ''; s.el.style.transform = `translate(${x - (flip ? s.el.offsetWidth - 13 : 13)}px,${y - 22}px)`; }
      }
      s.el.classList.toggle('off', !show);
    }
  }

  /* ---------- driving ---------- */
  const D = { x: 0, z: 0, h: 0, v: 0, s: 0, side: 0, steer: 0, auto: false, inside: false, hold: null, seen: new Set(), told: new Set(), roll: 0, dip: 0, gaze: 0, y: 0, vy: 0, m: 0, air: 0, pitch: 0, slide: 0, locked: false, rough: false, free: false, held: 0, ready: false, show: 0, pose: null };
  const visited = new Set(), CRUISE = 19, SLOW = 8.5; // metres a second: between projects, and beside one
  const keys = {}; const fwd = V3(1, 0, 0); let closed = null, named = null, camYaw = 0;
  const veil = (f) => { $('#fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('#fade').classList.remove('on'), 90); }, calm ? 0 : 400); };
  const wrap = (d) => ((d % world.L) + world.L * 1.5) % world.L - world.L / 2;
  function putCar(s) { body.classList.remove('held'); const p = world.at(s, -2.6); Object.assign(D, { x: p.x, z: p.z, h: world.headingAt(s), s, side: -2.6, v: 0, steer: 0, hold: null, show: 0, m: world.headingAt(s), y: 0, vy: 0, air: 0, pitch: 0, slide: 0 }); play.jumped(); camYaw = D.h; camera.position.set(p.x, 3, p.z); D.snap = true; }
  const insideShadows = (on) => [car.cabin, car.engine].forEach((g) => g.traverse((o) => { if (o.isMesh) o.castShadow = on; })); // hidden by the body on the road
  function startDrive(to) {
    if (view === 'drive') return;
    sound.start(); panel(null); goal.doorR = goal.doorL = goal.bonnet = goal.deck = 0;
    setTimeout(() => veil(() => {
      Object.assign(car.state, goal); move = null; later.length = 0; setView('drive'); insideShadows(false); studio.visible = false; world.group.visible = true;
      surround(); scene.fog = new THREE.Fog(pal.bg, 60, 780); scene.fog.color.copy(world.horizon); shadowSize(26); D.seen.clear(); D.inside = false; setFree(false); setAuto(touch || !!to); const st = world.stops.find((o) => o.id === to); if (st) { D.seen = new Set(world.stops.filter((o) => o !== st).map((o) => o.id)); putCar(st.s - 62); D.v = 14; } else putCar(world.S.START - 24); renderer.shadowMap.needsUpdate = true;
      toast(D.auto ? 'Sit back. The car stops at each project for you.' : 'W or ↑ to go, A and D or ← → to steer. The car stops at each project for you.', 6);
    }), calm ? 0 : 900);
  }
  function leaveDrive(name = 'outside') {
    sound.stop(); $('#toast').classList.remove('show');
    veil(() => {
      panel(null); insideShadows(true); studio.visible = true; world.group.visible = false; scene.fog = null; shadowSize(4.2); hemi.intensity = 0; beam.intensity = 0; off.x = off.y = 0;
      car.group.position.set(0, 0, 0); car.group.rotation.set(0, 0, 0); D.v = 0; D.steer = 0; car.wheels.forEach((w) => { w.hub.rotation.y = w.s < 0 ? Math.PI : 0; }); car.steer.rotation.x = 0;
      setView('outside'); surround(); yaw = gYaw = V.outside.yaw; pitch = gPitch = V.outside.pitch; zoom = 1; const p = viewPose('outside', yaw, pitch); camera.position.copy(p.pos); ct.copy(p.at); camera.fov = p.fov;
      if (name !== 'outside') go(name);
    });
  }
  const setAuto = (on) => { D.auto = on; if (!on) D.hold = null, body.classList.remove('held'); $('[data-do=auto]').setAttribute('aria-pressed', on); };
  const travel = (st) => veil(() => { D.seen = new Set(world.stops.filter((o) => o !== st).map((o) => o.id)); panel(null); closed = null; putCar(st.s - 62); setFree(false); setAuto(true); D.v = 14; });
  const driveOn = () => { D.seen.add(D.hold?.id); if (D.seen.size >= world.stops.length) D.seen.clear(), D.seen.add(D.hold?.id); D.hold = null; body.classList.remove('held'); closed = shown; panel(null); };
  function setFree(on) { D.free = on; play.setFree(on); $('[data-do=free]').setAttribute('aria-pressed', on); $('#progress').hidden = on; if (on) { if (D.hold) driveOn(); setAuto(false); toast('No speed limit now. Hold Space in a corner to drift, and cross the start line to time a lap.', 6); } }
  const counted = () => { $('#progress').textContent = `${visited.size} of ${world.stops.length} stops seen`; world.stops.forEach((o) => o.btn.classList.toggle('done', visited.has(o.id))); };
  function arrive(st) { // the car has pulled up: the camera goes to the screen and its demo starts over
    D.v = 0; D.hold = st; D.held = 0; D.ready = false; D.pose = st.show; closed = null; st.demo?.restart(); body.classList.add('held'); $('#toast').classList.remove('show');
    const i = world.stops.indexOf(st), next = world.stops[(i + 1) % world.stops.length], first = !visited.has(st.id); visited.add(st.id); counted();
    const buttons = [{ label: i === world.stops.length - 1 ? 'Go round again' : next.id === 'contact' ? 'Drive on to the last stop' : `Drive on to ${next.id === 'more' ? 'more projects' : next.name}`, run: driveOn }];
    if (visited.size === world.stops.length) {
      $('[data-do=free]').hidden = false; buttons.push({ label: 'Free drive, no speed limit', run: () => setFree(true) });
      if (first) { store.set('toured', true); if (!PAINTS.includes(SECRET)) { PAINTS.push(SECRET); addPaint(SECRET, 5); } sound.ding(9); toast('You’ve seen every project. That unlocks a secret paint and free drive.', 8); }
    } else if (first) sound.ding(visited.size);
    panel(st.id, buttons);
  }
  world.stops.forEach((st) => { const b = document.createElement('button'); b.textContent = st.name; b.onclick = () => { b.blur(); travel(st); }; $('#stops').append(b); st.btn = b; }); counted();
  { // map
    const xs = world.points.map((p) => p.x), zs = world.points.map((p) => p.z), a = Math.min(...xs), b = Math.min(...zs);
    const m = $('#map'); m.setAttribute('viewBox', `${a - 12} ${b - 12} ${Math.max(...xs) - a + 24} ${Math.max(...zs) - b + 24}`);
    m.innerHTML = `<path d="M${world.points.filter((_, i) => i % 9 === 0).map((p) => `${p.x.toFixed(0)} ${p.z.toFixed(0)}`).join('L')}Z"/>${world.stops.map((s) => { const p = world.at(s.s); return `<circle cx="${p.x}" cy="${p.z}" r="9"/>`; }).join('')}<circle class="me" r="14"/>`;
  }
  const me = $('#map .me');

  function drive(dt) {
    let gas = keys.gas ? 1 : 0, brake = keys.brake ? 1 : 0, st = (keys.left ? 1 : 0) - (keys.right ? 1 : 0), hand = keys.hand ? 1 : 0;
    if (D.auto && (gas || brake || st || hand) && !D.hold) { setAuto(false); toast('You have the wheel'); }
    const slope = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    // the tour sets the pace: brisk between projects, slow beside them, and a stop at each new one
    const ahead0 = D.free ? null : world.stops.filter((o) => !D.seen.has(o.id)).map((o) => ({ o, d: wrap(o.s - D.s) })).filter((q) => q.d > -3).sort((a, b) => a.d - b.d)[0], target = ahead0?.o;
    let limit = D.free ? 25 : CRUISE; // 25 is only for autopilot
    if (!D.free) for (const o of world.stops) { const d = wrap(o.s - D.s), past = o.id === 'more' ? -72 : -14; if (d > past && d < 160) limit = Math.min(limit, Math.sqrt(SLOW * SLOW + 2 * 5 * Math.max(0, d - 72))); }
    if (ahead0) limit = Math.min(limit, Math.sqrt(Math.max(0, 2 * 5 * (ahead0.d - .4))));
    if (D.hold) { D.held += dt; if (!keys.gas) D.ready = true; else if (D.ready && D.held > .8) { driveOn(); setAuto(false); } if (D.hold) { limit = 0; st = hand = 0; } }
    const hold = (want) => { gas = D.v < want - .3 ? .85 : 0; brake = D.v > want + .4 || want < .8 ? Math.min(1, .25 + (D.v - want) * .3) : 0; };
    if (ahead0 && ahead0.d < 1.6 && D.v < 2 && D.v >= 0 && !D.hold) arrive(ahead0.o);
    if (D.auto) {
      hold(D.hold ? 0 : limit);
      const p = world.at(D.s + 7 + D.v * .5, -2.6); const e = slope(Math.atan2(-(p.z - D.z), p.x - D.x) - D.h);
      D.steer += (THREE.MathUtils.clamp(e * 1.5, -.5, .5) - D.steer) * Math.min(1, dt * 9);
    } else {
      if (D.hold) hold(0); else if (!D.free && D.v > limit - .3) { gas = 0; if (D.v > limit + .4) brake = Math.max(brake, Math.min(1, .15 + (D.v - limit) * .25)); }
      const max = .5 / (1 + D.v * .19); D.steer += (st * max - D.steer) * Math.min(1, dt * (st ? 5 : 8));
      const e = slope(world.headingAt(D.s + D.v * .35) - D.h); // a light hand from the road
      if (Math.abs(e) < 1.1 && D.v > 3 && !hand && !D.air && D.slide < .12) D.h += e * dt * (st ? .5 : 1.9);
    }
    const rough = D.rough = Math.abs(D.side) > world.half + .6; if (D.auto) hand = 0; const drifting = hand && D.v > 7; D.locked = !!hand && D.v > 5 && !st;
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
    D.roll += (THREE.MathUtils.clamp(D.steer * D.v * D.v * .0011, -.03, .03) - D.roll) * Math.min(1, dt * 6); D.dip += ((gas * .010 - (brake && D.v > .5 ? .016 : 0)) - D.dip) * Math.min(1, dt * 5);
    car.group.rotation.set(D.roll, D.h, D.dip + D.pitch, 'YXZ'); blob.material.opacity = D.y > .1 ? 0 : .65;
    for (const w of car.wheels) { w.spin.rotation.z -= w.s * D.v * dt / w.r; if (w.front) w.hub.rotation.y = (w.s < 0 ? Math.PI : 0) + D.steer; }
    car.steer.rotation.x = -D.steer * 4.5; play.update(dt, D, H * renderer.getPixelRatio());
    car.M.tail.color.set(brake || hand ? 0xff3524 : 0xc81208);
    const gear = 14, r = Math.min(1, (D.v % gear) / gear * .6 + D.v / 60 + .04); sound.rev(D.v < .5 ? gas * .25 : r, gas, world.S.inTunnel(D.s));

    const here = world.stops.find((o) => Math.abs(wrap(o.s + 6 - D.s)) < 30);
    if (!here) { closed = null; named = null; if (!D.hold && shown) panel(null); }
    else if (D.free) { if (D.v < 13 && shown !== here.id && closed !== here.id) panel(here.id); else if (D.v >= 13 && named !== here.id && !shown && !D.told.has(here.id)) { named = here.id; D.told.add(here.id); toast(`${here.name}: slow down to take a look`); } }
    { const n = world.stops.map((o) => ({ o, d: wrap(o.s + 6 - D.s) })).map((q) => ({ o: q.o, d: q.d < -30 ? q.d + world.L : q.d })).sort((a, b) => a.d - b.d)[0], t = D.free || here || shown ? '' : `Next: <b>${n.o.name}</b> ${Math.max(10, Math.round(n.d / 10) * 10)} m`; if (t !== ahead) $('#next').innerHTML = ahead = t; }
    world.stops.forEach((o) => o.btn.setAttribute('aria-current', o === (here || target)));
    world.update(dt, { pos: car.group.position, s: D.s, v: Math.abs(D.v), holding: (D.hold || target)?.id === 'phishguard' }, () => { sound.shutter(); if (!calm) { const f = $('#fade'); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 70); } });
    me.setAttribute('cx', D.x); me.setAttribute('cy', D.z);

    // chase camera, or the driver's own eyes
    fwd.set(Math.cos(D.h), 0, -Math.sin(D.h));
    if (D.inside) {
      car.group.updateMatrixWorld(); tmp.copy(V.cockpit.seat); car.group.localToWorld(tmp); camera.position.copy(tmp);
      ct.set(6, tall ? .1 : -.05, .25).applyMatrix4(car.group.matrixWorld); ct.y += .35; camera.fov = tall ? 80 : 66;
    } else {
      let e = slope(D.m + slope(D.h - D.m) * .35 - camYaw); camYaw += e * Math.min(1, dt * 3.4); if (D.snap) camYaw = D.h, D.snap = false;
      const back = (tall ? 9.5 : 6.9) + D.v * .035, a = camYaw + gYawDrive; camera.position.set(D.x - Math.cos(a) * back, 2.25 + D.v * .012 + D.y * .6, D.z + Math.sin(a) * back);
      ct.set(D.x + fwd.x * 5, 1.35 + D.y * .7, D.z + fwd.z * 5); camera.fov = (tall ? 58 : 46) + D.v * .3;
      const w = here && D.v < 9 ? 1 - D.v / 9 : 0; D.gaze += (w - D.gaze) * Math.min(1, dt * 1.6); if (here) D.lookAt = here.look;
      if (D.lookAt && D.gaze > .001) { // turn towards the place you've stopped at
        const n = tmp.copy(D.lookAt).sub(camera.position).normalize(), c = tmp2.copy(ct).sub(camera.position).normalize();
        c.lerp(n, D.gaze * (tall ? .42 : .62)).normalize(); ct.copy(camera.position).addScaledVector(c, 10); camera.fov += D.gaze * 7;
      }
    }
    D.show = Math.min(1, Math.max(0, D.show + (D.hold ? dt / 1.7 : -dt / 1.1))); if (calm) D.show = D.hold ? 1 : 0;
    if (D.show > 0 && D.pose) { // over to the project's screen, sized to fill whatever the panel leaves free
      const k = ease(D.show), { from, to, w, h } = D.pose, far = from.distanceTo(to), fw = tall ? W - 24 : W - (shown ? box.offsetWidth : 0) - 270, fh = tall ? H * (shown ? .29 : .5) : H - 150;
      tmp.copy(from); if (!calm) { tmp.y += Math.sin(D.held * .35) * .25; tmp.x += Math.sin(D.held * .22) * .5; }
      const fov = 2 * Math.atan(Math.max(h * H / fh, w * H / Math.max(200, fw)) / 2 / far) * 180 / Math.PI;
      camera.position.lerp(tmp, k); ct.lerp(to, k); camera.fov += (fov - camera.fov) * k;
    }
  }
  let gYawDrive = 0, ahead = '';

  /* ---------- input ---------- */
  const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (root.classList.contains('reading')) return;
    if (e.key === 'Escape' && shown) { closed = shown; panel(null); if (D.hold) toast('Press W to drive on'); }
    if (view !== 'drive' || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space' && document.activeElement?.closest?.('button,a')) return;
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyC') $('[data-do=camera]').click();
    if (e.code === 'KeyN' && !e.repeat) $('[data-do=night]').click();
    if (e.code === 'KeyH' && !e.repeat) sound.horn();
  });
  addEventListener('keyup', (e) => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  $$('#pedals button').forEach((b) => { const k = b.dataset.key; b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = true; }; b.onpointerup = b.onpointercancel = () => { keys[k] = false; }; b.oncontextmenu = (e) => e.preventDefault(); });
  const fingers = new Map(); let pinch = 0;
  canvas.onpointerdown = (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointerup = canvas.onpointercancel = (e) => { fingers.delete(e.pointerId); pinch = 0; };
  canvas.onpointermove = (e) => {
    const f = fingers.get(e.pointerId); if (!f || view === 'locked') return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; idle = 0;
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = THREE.MathUtils.clamp(zoom * pinch / d, .62, 1.3); pinch = d; return; }
    if (view === 'drive') { gYawDrive = THREE.MathUtils.clamp(gYawDrive - dx * .006, -3, 3); return; }
    const v = V[view], k = v.seat ? .0032 : .0055;
    gYaw += dx * k * (v.seat ? 1 : 1); gPitch = THREE.MathUtils.clamp(gPitch + dy * k * (v.seat ? 1 : .8), ...v.lim); if (v.span) gYaw = THREE.MathUtils.clamp(gYaw, v.yaw - v.span, v.yaw + v.span);
  };
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (view !== 'locked') zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * .0007), .62, 1.3); }, { passive: false });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go],[data-do]'); if (!b) return;
    if (b.dataset.go) { sound.click(); go(b.dataset.go); }
    const d = b.dataset.do;
    if (d === 'sound') { const on = sound.toggle(); b.textContent = on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', on); }
    if (d === 'free') { b.blur(); setFree(!D.free); }
    if (d === 'auto') { b.blur(); if (D.free) setFree(false); if (D.hold) driveOn(); setAuto(!D.auto); if (D.auto) { gYawDrive = 0; if (D.seen.size >= world.stops.length) D.seen.clear(); } }
    if (d === 'night') { b.blur(); nightGoal = nightGoal ? 0 : 1; b.setAttribute('aria-pressed', !!nightGoal); sound.click(); }
    if (d === 'camera') { b.blur(); D.inside = !D.inside; b.textContent = D.inside ? 'Chase view' : 'Driver’s view'; }
  });

  /* ---------- unlocking ---------- */
  function unlock(quiet) {
    if (view !== 'locked') return;
    if (!quiet) sound.chirp();
    const flash = calm ? 0 : 2;
    for (let i = 0; i < flash; i++) { after(i * .28, () => car.blink(true)); after(i * .28 + .15, () => car.blink(false)); }
    after(quiet ? 0 : .62, () => { car.lights(true); litGoal = 1; go('outside'); });
  }
  $('#unlock').onclick = () => unlock(false); $('#jump').onclick = () => { unlock(true); after(.7, () => startDrive('cineva')); };

  // the same drawings, for the panels and the text version
  document.fonts?.ready.then(() => [['phishguard', 'A web address with https, www and the path crossed out. Three models read what is left and give a risk score.'], ['cird', 'A non-disclosure agreement with six clauses marked. One is missing and one needs review.'], ['proctoring', 'A webcam picture with boxes around a student, a phone and an extra person.']].forEach(([id, alt]) => {
    const f = document.createElement('figure'); f.innerHTML = '<img width="1024" height="600"><figcaption>Illustration</figcaption>'; f.firstChild.src = poster(id, 1024, 600).toDataURL('image/webp', .9); f.firstChild.alt = alt; $(`#text [data-panel=${id}] .lead`).after(f);
  }));

  /* ---------- frame ---------- */
  function resize() { W = innerWidth; H = innerHeight; tall = W / H < 1 || W <= 760; camera.aspect = W / H; renderer.setPixelRatio(quality); renderer.setSize(W, H, false); }
  addEventListener('resize', () => { resize(); renderer.render(scene, camera); }); resize(); shadowSize(4.2); paint(store.get('paint', 0)); document.fonts?.ready.then(() => drawScreens());
  car.lights(false); scene.environmentIntensity = 0;
  { const p = viewPose('locked', yaw, pitch); camera.position.copy(p.pos); ct.copy(p.at); }
  let last = performance.now(), took = 0, frames = 0, screenT = 0, cuts = 0, heavy = 0;
  function ease_off(avg) { if (window.debug) return; // drop sharpness first, then shadows and the floor reflection
    if (quality > .8) { quality = Math.max(.8, quality - (avg > .06 ? .6 : .25)); resize(); } else if (cuts < 1 && avg > .027) { cuts = 1; key.castShadow = false; mirror.material.visible = false; } else if (cuts < 2 && avg > .05) { cuts = 2; quality = .55; resize(); } else if (cuts < 3 && avg > .09) { cuts = 3; toast('The 3D is heavy for this computer. The text version has everything too.', 8); }
  }
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  function step(dt) {
    for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].f();
    lit += (litGoal - lit) * Math.min(1, dt * (calm ? 60 : 2.6));
    const driving = view === 'drive', was = night; night += Math.sign(nightGoal - night) * Math.min(Math.abs(nightGoal - night), dt / (calm ? .01 : 1.8));
    if (night !== was || driving !== nightSet) { nightSet = driving; world.setNight(night); if (scene.fog) scene.fog.color.copy(world.horizon); key.color.set(driving ? pal.w.light : 0xffffff).lerp(moon, driving ? night : 0); car.setGlare(driving ? night : 0); }
    const nk = driving ? night : 0; if (driving) { hemi.intensity = 1.25 - .97 * nk; beam.intensity = nk * 260; }
    scene.environmentIntensity = driving ? .62 * (1 - .72 * nk) : .10 + lit * .95; key.intensity = lit * (driving ? 2.9 - 2.45 * nk : .7); if (!driving) { room.setLight(lit); blob.material.opacity = .25 + .45 * lit; room.clear(camera.position, lit > .03); }
    for (const k in goal) { const d = goal[k] - car.state[k]; car.state[k] += Math.sign(d) * Math.min(Math.abs(d), dt * (.12 + Math.min(1, Math.abs(d) * 3.4)) * 1.5); if (calm) car.state[k] = goal[k]; }
    car.pose();
    car.cylinders.forEach((c, i) => { const on = view === 'engine' && i === cylOn; c.mat.emissiveIntensity += ((on ? .75 : 0) - c.mat.emissiveIntensity) * Math.min(1, dt * 9); c.group.position.y += (c.y + (on ? .07 : 0) - c.group.position.y) * Math.min(1, dt * 9); });

    if (view === 'drive') {
      drive(dt); key.position.set(D.x - 22, 34, D.z - 30); key.target.position.set(D.x + fwd.x * 14, 0, D.z + fwd.z * 14);
      if (!fingers.size && !D.hold) gYawDrive *= 1 - Math.min(1, dt * 1.2);
      if ((screenT += dt) > .1) { screenT = 0; $('#speed b').textContent = Math.round(Math.abs(D.v) * 3.6); if (D.inside) drawScreens(Math.abs(D.v) * 3.6); }
    } else {
      key.position.set(2.5, 9, 3.5); key.target.position.set(0, 0, 0);
      idle += dt; if (view === 'outside' && idle > 5 && !shown && !calm && !goal.doorR) gYaw += dt * .07;
      yaw += (gYaw - yaw) * Math.min(1, dt * 7); pitch += (gPitch - pitch) * Math.min(1, dt * 7);
      const p = viewPose(view, yaw, pitch);
      if (move) {
        move.t += dt / move.len; const t = Math.min(1, Math.max(0, move.t)), e = ease(t);
        if (move.via) { const k = new THREE.CatmullRomCurve3([move.pos, move.via, p.pos], false, 'centripetal'); k.getPoint(e, camera.position); } else {
          // swing round the car instead of cutting through it
          camera.position.lerpVectors(move.pos, p.pos, e); const d = Math.hypot(camera.position.x, camera.position.z), a = Math.hypot(move.pos.x, move.pos.z), b = Math.hypot(p.pos.x, p.pos.z), want = a + (b - a) * e; if (d > .01) { camera.position.x *= want / d; camera.position.z *= want / d; } camera.position.y += Math.sin(e * Math.PI) * .5;
        }
        ct.lerpVectors(move.at, p.at, e); if (move.via) ct.lerpVectors(move.at, p.at, ease(Math.min(1, t * 1.1))); camera.fov = move.fov + (p.fov - move.fov) * e;
        if (t >= 1) move = null;
      } else { camera.position.copy(p.pos); ct.copy(p.at); camera.fov = p.fov; }
    }
    // keep the subject in the space the panel leaves free
    const px = shown && !tall ? box.offsetWidth / 2 - (view === 'drive' ? 90 : 0) : 0, py = shown && tall ? H * (view === 'drive' && D.hold ? .135 : .2) : 0;
    off.x += (px - off.x) * Math.min(1, dt * 5); off.y += (py - off.y) * Math.min(1, dt * 5);
    camera.setViewOffset(W, H, off.x, off.y + (view === 'locked' ? -H * .10 : view === 'drive' && !D.inside ? H * .045 : 0), W, H);
    camera.near = view === 'drive' && !D.inside ? .45 : .04; camera.updateProjectionMatrix(); camera.lookAt(ct); camera.updateMatrixWorld();
    mirror.visible = view !== 'cockpit' || !!move;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now; if (root.classList.contains('reading')) return;
    // slow computers take several small steps per picture, so nothing plays in slow motion
    if (heavy) { ease_off(heavy); heavy = 0; } // before drawing, because resizing clears the picture
    let left = Math.max(.0001, Math.min(.3, raw)); while (left > 0) { const d = Math.min(.05, left); step(d); left -= d; if (left < 1e-6) break; }
    placeSpots(); renderer.render(scene, camera);
    if (raw > 1 || document.hidden) return; // the tab was away
    took += raw; if (++frames >= 24 && took > 1 || took > 3) { const avg = took / frames; frames = took = 0; if (avg > .0205) heavy = avg; }
  }
  if (location.search === '?debug') window.debug = { car, world, play, D, scene, camera, renderer, step(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); placeSpots(); renderer.render(scene, camera); }, pause() { frame = () => {}; }, go, setNight: (n) => { nightGoal = n; }, visited, arrive, setFree, travel, view: () => view, spot: (s, side = -2.6) => { putCar(s); if (side !== -2.6) { const p = world.at(s, side); D.x = p.x; D.z = p.z; } } };
  step(.001); renderer.compile(scene, camera); requestAnimationFrame(frame);
  const u = $('#unlock'); u.disabled = $('#jump').disabled = false; $('span', u).textContent = 'Unlock the car';
    const want = location.hash.slice(1);
  if (V[want] || want === 'drive' || want === 'projects') { unlock(true); if (want !== 'outside') after(1, () => (want === 'projects' ? startDrive('cineva') : go(want))); }
}
