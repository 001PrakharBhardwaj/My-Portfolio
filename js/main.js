import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createCar } from './car.js';
import { createWorld } from './world.js';
import { studioEnv } from './env.js';
import { sound } from './sound.js';
import { createPlay, store } from './play.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

const PAINTS = [
  { name: 'Vermilion', paint: '#d41602', accent: '#d81e05', bg: '#f0906a', sky: '#f7c39a', ground: '#e2714c', hill: '#c04e34', tree: '#8d2b20', road: '#5b2a26', sun: '#fff0c9', ink: '#2b0a05', on: '#fff' },
  { name: 'Marigold', paint: '#f2a200', accent: '#f2a200', bg: '#f8d36f', sky: '#fcebb4', ground: '#e9b43c', hill: '#c98a1f', tree: '#7d5512', road: '#4d3d26', sun: '#ffffff', ink: '#2a1c03', on: '#2a1c03' },
  { name: 'Ultramarine', paint: '#0b2bc0', accent: '#2146e6', bg: '#93b9f5', sky: '#d3e3ff', ground: '#6d98e4', hill: '#4470c8', tree: '#1f3f93', road: '#2b3558', sun: '#ffffff', ink: '#081238', on: '#fff' },
  { name: 'Pearl', paint: '#efeee9', accent: '#e0447c', bg: '#eba9c0', sky: '#f9dbe4', ground: '#d9849f', hill: '#b85f80', tree: '#7d2f50', road: '#54293c', sun: '#ffffff', ink: '#330c1d', on: '#fff' },
  { name: 'Black', paint: '#08080a', accent: '#c21807', bg: '#d2452e', sky: '#f08a5d', ground: '#b23320', hill: '#8a2114', tree: '#4d0f0a', road: '#2c1210', sun: '#ffd9a0', ink: '#230604', on: '#fff' },
];
const SECRET = { name: 'Beetle wing, your reward', flip: true, paint: '#1f7a5a', accent: '#7a2bd6', bg: '#a9a2ea', sky: '#e3dcff', ground: '#6f66c9', hill: '#4c43a6', tree: '#2a2170', road: '#2a2648', sun: '#ffffff', ink: '#160f3a', on: '#fff' };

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
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#160805');
  const camera = new THREE.PerspectiveCamera(32, 1, .04, 1400);
  const car = createCar(); scene.add(car.group);
  const world = createWorld(touch); world.group.visible = false; scene.add(world.group);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  scene.add(key, key.target);
  const beam = new THREE.SpotLight(0xfff2dc, 0, 75, .52, .7, 1.1); beam.position.set(2.1, .75, 0); beam.target.position.set(16, -.6, 0); car.group.add(beam, beam.target);
  const shadowSize = (k) => { const c = key.shadow.camera; c.left = c.bottom = -k; c.right = c.top = k; c.near = 1; c.far = 160; c.updateProjectionMatrix(); };

  // Studio floor: a mirror that fades out, a soft shadow and nothing else
  const studio = new THREE.Group(); scene.add(studio);
  const fadeShader = { ...Reflector.ReflectorShader, name: 'FadingReflector',
    vertexShader: Reflector.ReflectorShader.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv;varying vec2 vP;').replace('vUv = textureMatrix', 'vP=position.xy;vUv = textureMatrix'),
    fragmentShader: `uniform vec3 color;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec2 vP;
      void main(){vec3 c=texture2DProj(tDiffuse,vUv).rgb;float a=.30*(1.-smoothstep(1.2,4.2,length(vP*vec2(.72,1.))));gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}` };
  const mirror = new Reflector(new THREE.CircleGeometry(6, 48), { textureWidth: touch ? 512 : 1024, textureHeight: touch ? 512 : 1024, shader: fadeShader, multisample: 4 });
  mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.rotation.x = -Math.PI / 2; mirror.position.y = .002; studio.add(mirror);
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.ShadowMaterial({ opacity: .3 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = .004; catcher.receiveShadow = true; studio.add(catcher);
  // The showroom: my name wraps the wall, and a ring of light marks the turntable
  const wallMat = (() => {
    const c = document.createElement('canvas'); c.width = touch ? 2048 : 4096; c.height = c.width / 8; const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c);
    const draw = () => { x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = `800 ${c.height * .86}px Archivo, Arial, sans-serif`; x.textBaseline = 'middle'; const w = x.measureText('PRAKHAR BHARDWAJ').width; x.save(); x.scale(c.width * .94 / w, 1); x.fillText('PRAKHAR BHARDWAJ', 0, c.height * .54); x.restore(); tx.needsUpdate = true; };
    draw(); document.fonts?.load('800 80px Archivo').then(draw); tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -2; tx.offset.x = .53; tx.anisotropy = 8; tx.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.BackSide, opacity: 0, toneMapped: false, depthWrite: false });
  })();
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 3.5, 96, 1, true), wallMat); wall.position.y = 1.95; wall.renderOrder = -2; studio.add(wall);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.RingGeometry(3.12, 3.17, 128), haloMat); halo.rotation.x = -Math.PI / 2; halo.position.y = .01; studio.add(halo);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .014).rotateX(-Math.PI / 2), haloMat, 72); { const o = new THREE.Object3D(); for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; o.position.set(Math.cos(a) * 3.32, .01, Math.sin(a) * 3.32); o.rotation.y = -a; o.scale.x = i % 6 ? 1 : 2; o.updateMatrix(); ticks.setMatrixAt(i, o.matrix); } } studio.add(ticks);
  const blob = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.filter = 'blur(22px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(62, 56, 388, 144, 50); x.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .62, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; return m;
  })(); car.group.add(blob);

  /* ---------- paint ---------- */
  const play = createPlay(world, { say: (m, s) => toast(m, s), sound, onWord() {
    if (PAINTS.length < 6) { PAINTS.push(SECRET); addPaint(SECRET, 5); } paint(5); sound.ding(9); toast('That’s my name. You’ve unlocked a secret paint.', 7);
  } });
  if (play.found.size === 7) PAINTS.push(SECRET);
  let nightGoal = 0, night = 0;
  let pal = PAINTS[0], env, lit = 0, litGoal = 0;
  const dark = new THREE.Color('#160805'), moon = new THREE.Color('#8fa4ff'); let nightSet = null; const bgGoal = new THREE.Color();
  function paint(i) {
    if (!PAINTS[i]) i = 0;
    pal = PAINTS[i]; car.setPaint(pal.paint, pal.accent, pal.flip); world.setPalette(pal); play.setPalette(pal); wallMat.color.set(pal.sky).lerp(new THREE.Color('#fff'), .3); store.set('paint', i); bgGoal.set(pal.bg);
    env?.dispose(); env = studioEnv(renderer, pal.bg); scene.environment = env;
    hemi.color.set(pal.sky); hemi.groundColor.set(pal.ground);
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
  let view = 'locked', W = 1, H = 1, tall = false;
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
    x.onclick = () => { closed = id; panel(null); };
    box.replaceChildren(x, s); box.scrollTop = 0; box.style.animation = 'none'; box.offsetWidth; box.style.animation = '';
    if (next) { const n = Object.assign(document.createElement('button'), { className: 'on', textContent: next.label }); n.onclick = next.run; box.append(n); }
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
    ['cockpit', [.46, .75, .37], null, 'About me', () => panel('about')], ['cockpit', [.44, .69, -.05], null, 'Education', () => panel('education')],
    ['cockpit', [.33, .47, 0], null, 'Start the engine', () => go('drive')], ['cockpit', [.35, .50, -.42], null, 'Passenger seat', () => panel('contact')],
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
  const D = { x: 0, z: 0, h: 0, v: 0, s: 0, side: 0, steer: 0, auto: false, inside: false, hold: null, seen: new Set(), told: new Set(), roll: 0, dip: 0, gaze: 0, y: 0, vy: 0, m: 0, air: 0, pitch: 0, slide: 0, locked: false, rough: false };
  const keys = {}; const fwd = V3(1, 0, 0); let closed = null, named = null, camYaw = 0;
  const veil = (f) => { $('#fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('#fade').classList.remove('on'), 90); }, calm ? 0 : 400); };
  const wrap = (d) => ((d % world.L) + world.L * 1.5) % world.L - world.L / 2;
  function putCar(s) { const p = world.at(s, -2.6); Object.assign(D, { x: p.x, z: p.z, h: world.headingAt(s), s, side: -2.6, v: 0, steer: 0, hold: null, m: world.headingAt(s), y: 0, vy: 0, air: 0, pitch: 0, slide: 0 }); play.jumped(); camYaw = D.h; camera.position.set(p.x, 3, p.z); D.snap = true; }
  const insideShadows = (on) => [car.cabin, car.engine].forEach((g) => g.traverse((o) => { if (o.isMesh) o.castShadow = on; })); // hidden by the body on the road
  let hintT;
  function startDrive() {
    if (view === 'drive') return;
    sound.start(); panel(null); goal.doorR = goal.doorL = goal.bonnet = goal.deck = 0;
    setTimeout(() => veil(() => {
      Object.assign(car.state, goal); move = null; later.length = 0; setView('drive'); insideShadows(false); studio.visible = false; world.group.visible = true;
      scene.fog = new THREE.Fog(pal.bg, 70, 620); scene.fog.color.copy(world.horizon); shadowSize(26); D.seen.clear(); D.inside = false; setAuto(touch); putCar(world.S.START - 24); renderer.shadowMap.needsUpdate = true;
      toast(touch ? 'It’s driving itself. Turn off Autopilot to take the wheel.' : 'W or ↑ to go, S to brake, A and D or ← → to steer. Hold Space in a corner to drift.', 7);
      if (!touch && play.found.size < 7) hintT = setTimeout(() => view === 'drive' && !D.auto && toast('Seven letters are hidden on this road. Find them all for a secret paint.', 6), 14000);
    }), calm ? 0 : 900);
  }
  function leaveDrive(name = 'outside') {
    sound.stop(); clearTimeout(hintT);
    veil(() => {
      panel(null); insideShadows(true); studio.visible = true; world.group.visible = false; scene.fog = null; shadowSize(4.2); hemi.intensity = 0; beam.intensity = 0; off.x = off.y = 0;
      car.group.position.set(0, 0, 0); car.group.rotation.set(0, 0, 0); D.v = 0; D.steer = 0; car.wheels.forEach((w) => { w.hub.rotation.y = w.s < 0 ? Math.PI : 0; }); car.steer.rotation.x = 0;
      setView('outside'); yaw = gYaw = V.outside.yaw; pitch = gPitch = V.outside.pitch; zoom = 1; const p = viewPose('outside', yaw, pitch); camera.position.copy(p.pos); ct.copy(p.at); camera.fov = p.fov;
      if (name !== 'outside') go(name);
    });
  }
  const setAuto = (on) => { D.auto = on; if (!on) D.hold = null; $('[data-do=auto]').setAttribute('aria-pressed', on); };
  const travel = (st) => veil(() => { D.seen = new Set(world.stops.filter((o) => o !== st).map((o) => o.id)); panel(null); closed = null; putCar(st.s - 62); setAuto(true); D.v = 17; });
  const driveOn = () => { D.seen.add(D.hold?.id); if (D.seen.size >= world.stops.length) D.seen.clear(), D.seen.add(D.hold?.id); D.hold = null; closed = shown; panel(null); };
  world.stops.forEach((st) => { const b = document.createElement('button'); b.textContent = st.name; b.onclick = () => { b.blur(); travel(st); }; $('#stops').append(b); st.btn = b; });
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
    let target = null;
    if (D.auto) {
      const next = world.stops.filter((o) => !D.seen.has(o.id)).map((o) => ({ o, d: wrap(o.s - D.s) })).filter((q) => q.d > -3).sort((a, b) => a.d - b.d)[0];
      let want = 25; if (next) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 6.5 * (next.d - .4)))); target = next.o; }
      if (D.hold) want = 0;
      gas = D.v < want - .3 ? .85 : 0; brake = D.v > want + .4 || want < .8 ? Math.min(1, .25 + (D.v - want) * .3) : 0;
      const p = world.at(D.s + 7 + D.v * .5, -2.6); const e = slope(Math.atan2(-(p.z - D.z), p.x - D.x) - D.h);
      D.steer += (THREE.MathUtils.clamp(e * 1.5, -.5, .5) - D.steer) * Math.min(1, dt * 9);
      if (next && next.d < 1.6 && D.v < 2 && !D.hold) { D.v = 0; D.hold = next.o; closed = null; panel(next.o.id, { label: next.o.id === 'contact' ? 'Go round again' : 'Drive on', run: driveOn }); }
    } else {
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
    else if (!D.auto) { if (D.v < 13 && shown !== here.id && closed !== here.id) panel(here.id); else if (D.v >= 13 && named !== here.id && !shown && !D.told.has(here.id)) { named = here.id; D.told.add(here.id); toast(`${here.name}: slow down to take a look`); } }
    world.stops.forEach((o) => o.btn.setAttribute('aria-current', o === (here || target)));
    world.update(dt, { pos: car.group.position, s: D.s, v: Math.abs(D.v), holding: D.auto && (target || D.hold)?.id === 'phishguard' }, () => { sound.shutter(); if (!calm) { const f = $('#fade'); f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 70); } });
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
  }
  let gYawDrive = 0;

  /* ---------- input ---------- */
  const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (root.classList.contains('reading')) return;
    if (e.key === 'Escape' && shown) { closed = shown; if (D.hold) driveOn(); else panel(null); }
    if (view !== 'drive' || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Space' && document.activeElement?.closest?.('button,a')) return;
    if (MAP[e.code]) { if (D.hold && MAP[e.code] === 'gas') { driveOn(); setAuto(false); } keys[MAP[e.code]] = true; e.preventDefault(); }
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
    if (d === 'auto') { b.blur(); if (D.hold) driveOn(); setAuto(!D.auto); if (D.auto) { gYawDrive = 0; if (D.seen.size >= world.stops.length) D.seen.clear(); } }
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
  $('#unlock').onclick = () => unlock(false);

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
    if (night !== was || driving !== nightSet) { nightSet = driving; world.setNight(night); play.setNight(night); if (scene.fog) scene.fog.color.copy(world.horizon); key.color.set(0xffffff).lerp(moon, driving ? night : 0); }
    const nk = driving ? night : 0; if (driving) { hemi.intensity = 1.5 - 1.22 * nk; beam.intensity = nk * 260; }
    scene.background.copy(dark).lerp(bgGoal, lit); scene.environmentIntensity = (.22 + lit * .83) * (1 - .72 * nk); key.intensity = lit * (driving ? 2.2 - 1.75 * nk : 1.1); wallMat.opacity = lit * .42; haloMat.opacity = lit * .8; catcher.material.opacity = .28 * lit; if (!driving) blob.material.opacity = .25 + .4 * lit;
    for (const k in goal) { const d = goal[k] - car.state[k]; car.state[k] += Math.sign(d) * Math.min(Math.abs(d), dt * (.12 + Math.min(1, Math.abs(d) * 3.4)) * 1.5); if (calm) car.state[k] = goal[k]; }
    car.pose();
    car.cylinders.forEach((c, i) => { const on = view === 'engine' && i === cylOn; c.mat.emissiveIntensity += ((on ? .75 : 0) - c.mat.emissiveIntensity) * Math.min(1, dt * 9); c.group.position.y += (c.y + (on ? .07 : 0) - c.group.position.y) * Math.min(1, dt * 9); });

    if (view === 'drive') {
      drive(dt); key.position.set(D.x - 22, 34, D.z - 30); key.target.position.set(D.x + fwd.x * 14, 0, D.z + fwd.z * 14);
      if (!fingers.size && !D.hold) gYawDrive *= 1 - Math.min(1, dt * 1.2);
      if ((screenT += dt) > .1) { screenT = 0; $('#speed b').textContent = Math.round(Math.abs(D.v) * 3.6); if (D.inside) drawScreens(Math.abs(D.v) * 3.6); }
    } else {
      key.position.set(2.5, 9, 3.5); key.target.position.set(0, 0, 0);
      idle += dt; if (view === 'outside' && idle > 5 && !calm && !goal.doorR) gYaw += dt * .07;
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
    const px = shown && !tall ? box.offsetWidth / 2 - (view === 'drive' ? 90 : 0) : 0, py = shown && tall ? H * .2 : 0;
    off.x += (px - off.x) * Math.min(1, dt * 5); off.y += (py - off.y) * Math.min(1, dt * 5);
    camera.setViewOffset(W, H, off.x, off.y + (view === 'locked' ? -H * .10 : view === 'drive' && !D.inside ? H * .045 : 0), W, H);
    camera.lookAt(ct); camera.updateMatrixWorld();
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
  if (location.search === '?debug') window.debug = { car, world, play, D, scene, camera, renderer, step(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); placeSpots(); renderer.render(scene, camera); }, pause() { frame = () => {}; }, go, setNight: (n) => { nightGoal = n; }, view: () => view, spot: (s, side = -2.6) => { putCar(s); if (side !== -2.6) { const p = world.at(s, side); D.x = p.x; D.z = p.z; } } };
  step(.001); renderer.compile(scene, camera); requestAnimationFrame(frame);
  const u = $('#unlock'); u.disabled = false; $('span', u).textContent = 'Unlock the car';
    const want = location.hash.slice(1);
  if (V[want] || want === 'drive') { unlock(true); if (want !== 'outside') after(1, () => go(want)); }
}
