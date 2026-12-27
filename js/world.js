// The road: a closed loop with one roadside place for each project.
import * as THREE from 'three';

const PTS = [[0, 0], [110, 6], [200, -40], [235, -140], [185, -225], [85, -215], [10, -255], [-95, -285], [-185, -225], [-200, -115], [-135, -55], [-80, 5]];
const N = 1800, HALF = 5.6;
const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);

export function createWorld() {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const L = curve.getLength(), P = [], T = [];
  for (let i = 0; i < N; i++) { P.push(curve.getPointAt(i / N)); T.push(curve.getTangentAt(i / N)); }
  const idx = (s) => ((Math.round(s / L * N) % N) + N) % N;
  const at = (s, side = 0) => { const i = idx(s), t = T[i]; return new THREE.Vector3(P[i].x - t.z * side, 0, P[i].z + t.x * side); };
  const headingAt = (s) => { const t = T[idx(s)]; return Math.atan2(-t.z, t.x); };
  function locate(x, z, near) { // nearest point on the road
    let best = 1e9, bi = 0;
    const c = near == null ? 0 : idx(near), w = near == null ? N / 2 : 40;
    for (let k = -w; k <= w; k++) { const i = (c + k + N) % N, d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const t = T[bi], dx = x - P[bi].x, dz = z - P[bi].z;
    return { s: bi / N * L, side: -t.z * dx + t.x * dz, i: bi };
  }

  const mats = {
    ground: new THREE.MeshLambertMaterial(), road: new THREE.MeshLambertMaterial(), line: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    hill: new THREE.MeshLambertMaterial({ color: 0xffffff }), tree: new THREE.MeshLambertMaterial(), trunk: new THREE.MeshLambertMaterial(),
    dark: new THREE.MeshLambertMaterial({ color: 0x1a1518 }), light: new THREE.MeshLambertMaterial({ color: 0xf4f0ee }), accent: new THREE.MeshLambertMaterial(),
  };
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = group) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  const ground = mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), mats.ground, 0, -.02, -120); ground.receiveShadow = true; ground.castShadow = false;
  const ribbon = (a, b, y, mat) => {
    const pos = [], ix = [];
    for (let i = 0; i <= N; i++) { const p = P[i % N], t = T[i % N]; pos.push(p.x - t.z * a, y, p.z + t.x * a, p.x - t.z * b, y, p.z + t.x * b); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { ix.reverse(); g.setIndex(ix); g.computeVertexNormals(); }
    const m = mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; return m;
  };
  ribbon(-HALF, HALF, .0, mats.road); ribbon(-HALF + .25, -HALF + .42, .012, mats.line); ribbon(HALF - .42, HALF - .25, .012, mats.line);

  const O = new THREE.Object3D();
  const many = (g, m, list, colours) => {
    const im = new THREE.InstancedMesh(g, m, list.length); im.frustumCulled = false;
    list.forEach((f, i) => { O.position.set(f[0], f[1], f[2]); O.rotation.set(0, f[3] || 0, 0); O.scale.set(...(f[4] || [1, 1, 1])); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
    if (colours) list.forEach((_, i) => im.setColorAt(i, new THREE.Color(1, 1, 1)));
    group.add(im); return im;
  };
  const dashes = [], posts = [];
  for (let s = 0; s < L; s += 9) { const p = at(s); dashes.push([p.x, .012, p.z, headingAt(s)]); }
  for (let s = 0; s < L; s += 14) for (const k of [-1, 1]) { const p = at(s, k * (HALF + 1)); posts.push([p.x, .4, p.z, headingAt(s)]); }
  many(new THREE.BoxGeometry(3.4, .006, .16), mats.line, dashes);
  many(new THREE.BoxGeometry(.1, .8, .1), mats.light, posts);
  many(new THREE.BoxGeometry(.11, .16, .11), mats.accent, posts.map(([x, , z, r]) => [x, .62, z, r]));

  // stops, as fractions of the lap
  const stops = [
    { id: 'cineva', name: 'Cineva', f: .10 }, { id: 'phishguard', name: 'PhishGuard', f: .25 }, { id: 'cird', name: 'CIRD', f: .41 },
    { id: 'proctoring', name: 'AI Proctoring', f: .57 }, { id: 'more', name: 'More projects', f: .73 }, { id: 'contact', name: 'Contact', f: .90 },
  ].map((o) => ({ ...o, s: o.f * L }));
  const stop = Object.fromEntries(stops.map((o) => [o.id, o]));

  // scenery, kept clear of the road and the stops
  const clear = (x, z, r) => { const q = locate(x, z); return Math.hypot(x - P[q.i].x, z - P[q.i].z) > r ? q : null; };
  const near = (q, d) => stops.some((o) => { const k = q.s - o.s; return k > -8 && k < d; });
  const trees = [], hills = [];
  while (trees.length < 330) {
    const s = rnd() * L, k = (rnd() < .5 ? -1 : 1) * (HALF + 5 + rnd() ** 2 * 60), p = at(s, k), q = clear(p.x, p.z, HALF + 4);
    if (!q || (near(q, 55) && Math.abs(k) < 34)) continue;
    const h = 3 + rnd() * 5; trees.push([p.x, h * .5 + .5, p.z, 0, [h * .17, h * .5, h * .17]]);
  }
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, r = 330 + rnd() * 260, w = 60 + rnd() * 90; hills.push([Math.cos(a) * r + 10, -6, Math.sin(a) * r * .9 - 130, 0, [w, 22 + rnd() * 60, w]]); }
  for (let i = 0; i < 60 && hills.length < 62; i++) { const x = -160 + rnd() * 350, z = -240 + rnd() * 220; if (clear(x, z, 46)) hills.push([x, -4, z, 0, [26 + rnd() * 10, 9 + rnd() * 10, 26 + rnd() * 10]]); }
  many(new THREE.SphereGeometry(1, 14, 12), mats.tree, trees);
  many(new THREE.CylinderGeometry(.09, .12, 1.4, 6), mats.trunk, trees.map(([x, , z]) => [x, .5, z]));
  const hillMesh = many(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mats.hill, hills, true);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(62, 64), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })); group.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(850, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float h;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,smoothstep(.0,.55,h)),1.);\n#include <colorspace_fragment>\n}',
  })); sky.renderOrder = -5; group.add(sky);

  /* ---------- places ---------- */
  const place = (s, side, turn = 0) => { const g = new THREE.Group(), p = at(s, side), t = T[idx(s)]; g.position.copy(p); g.rotation.y = Math.atan2(-t.x, -t.z) + turn; group.add(g); return g; };
  const board = (w, h, draw, px = 1024) => {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const paint = (...a) => { draw(c.getContext('2d'), c.width, c.height, ...a); t.needsUpdate = true; };
    paint(); document.fonts?.ready.then(() => paint());
    return { mat: new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), paint };
  };
  const F = (w, px) => `${w} ${px}px Archivo, Arial, sans-serif`;

  { // Cineva: drive-in cinema
    const g = place(stop.cineva.s + 38, -17, .34);
    const tx = new THREE.TextureLoader().load('assets/cineva-editor.webp'); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    mesh(new THREE.BoxGeometry(18.4, 10.6, .7), mats.dark, 0, 8, -.4, g);
    mesh(new THREE.PlaneGeometry(17.8, 10), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }), 0, 8, 0, g);
    for (const x of [-7, 0, 7]) { mesh(new THREE.BoxGeometry(.5, 8, .5), mats.dark, x, 2, -.8, g); const b = mesh(new THREE.BoxGeometry(.35, 9, .35), mats.dark, x, 3.6, -3, g); b.rotation.x = .5; }
    const m = board(9, 1.5, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1518'; c.font = F(800, h * .62); c.textAlign = 'center'; c.fillText('NOW SHOWING: CINEVA', w / 2, h * .72, w * .94); });
    mesh(new THREE.PlaneGeometry(9, 1.5), m.mat, 0, 1.7, .5, g); mesh(new THREE.BoxGeometry(9.2, 1.7, .2), mats.dark, 0, 1.7, .36, g);
    for (let i = 0; i < 4; i++) { // parked audience
      const c = new THREE.Group(); c.position.set(-6 + i * 4, 0, 9 + (i % 2) * 5); g.add(c);
      const col = i % 2 ? mats.light : mats.accent; mesh(new THREE.BoxGeometry(1.8, .7, 4), col, 0, .7, 0, c); mesh(new THREE.BoxGeometry(1.5, .6, 2), mats.dark, 0, 1.3, .2, c);
      for (const [x, z] of [[-.8, 1.2], [.8, 1.2], [-.8, -1.2], [.8, -1.2]]) mesh(new THREE.CylinderGeometry(.36, .36, .3, 14).rotateZ(Math.PI / 2), mats.dark, x, .36, z, c);
    }
  }
  const arms = [];
  let gate;
  { // PhishGuard: checkpoint
    const g = place(stop.phishguard.s + 12, 0);
    for (const x of [-7.4, 7.4]) mesh(new THREE.BoxGeometry(.7, 7.4, .7), mats.dark, x, 3.7, 0, g);
    mesh(new THREE.BoxGeometry(15.5, 2.5, .8), mats.dark, 0, 6.6, 0, g);
    gate = board(14.6, 2, (c, w, h, open) => {
      c.fillStyle = '#120c0e'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.font = F(700, h * .42);
      const parts = [['https://www.', 0], ['my-bank-login.example', 1], ['/verify', 0]]; let x = w * .045;
      const total = parts.reduce((a, [t]) => a + c.measureText(t).width, 0), k = Math.min(1, w * .91 / total); c.font = F(700, h * .42 * k);
      for (const [t, on] of parts) { const m = c.measureText(t).width; c.fillStyle = on ? '#ffd23f' : '#8d7f84'; c.fillText(t, x, h * .36); if (!on) c.fillRect(x, h * .36, m, 5); x += m; }
      c.font = F(600, h * .24); c.fillStyle = '#fff'; c.fillText(open ? 'Checked. Drive on.' : 'PhishGuard checkpoint: reading the address', w * .045, h * .77);
    }, 1400);
    mesh(new THREE.PlaneGeometry(14.6, 2), gate.mat, 0, 6.6, .42, g);
    for (const k of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(6.7 * k, 1.1, .5); g.add(a); arms.push({ a, k });
      mesh(new THREE.BoxGeometry(.6, 1.3, .6), mats.accent, 6.9 * k, .65, .5, g);
      for (let i = 0; i < 8; i++) mesh(new THREE.BoxGeometry(.8, .18, .1), i % 2 ? mats.light : mats.accent, -k * (.4 + i * .8), 0, 0, a);
    }
    mesh(new THREE.BoxGeometry(3, 3, 3), mats.light, -10.5, 1.5, 0, g); mesh(new THREE.BoxGeometry(3.6, .25, 3.6), mats.accent, -10.5, 3.1, 0, g); mesh(new THREE.BoxGeometry(2.2, 1.1, 3.05), mats.dark, -10.5, 1.9, 0, g);
  }
  { // CIRD: a contract the size of a building
    const g = place(stop.cird.s + 31, -13, .32), h = 13, w = 9.4;
    const m = board(w, h, (c, W, H) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a1518'; c.textBaseline = 'alphabetic'; c.font = F(800, 62); c.fillText('Non-disclosure', 70, 150); c.fillText('agreement', 70, 215);
      ['Definition', 'Permitted use', 'Exclusions', 'Confidentiality period', 'Return of information', 'Permitted disclosure', 'Security', 'Liability', 'Governing law', 'Termination'].forEach((t, i) => {
        const y = 310 + i * 92, bad = i === 4, mid = i === 7; c.fillStyle = bad ? '#ffd9d2' : '#f3eff0'; c.fillRect(70, y - 48, W - 140, 76);
        c.fillStyle = '#1a1518'; c.font = F(600, 38); c.fillText(t, 92, y + 4); c.textAlign = 'right'; c.font = F(700, 34); c.fillStyle = bad ? '#c4200c' : mid ? '#946200' : '#1c46b8'; c.fillText(bad ? 'Missing' : mid ? 'Review' : 'Present', W - 92, y + 4); c.textAlign = 'left';
      });
      c.fillStyle = '#6d6266'; c.font = F(500, 30); c.fillText('Example result', 70, H - 56);
    });
    mesh(new THREE.BoxGeometry(w + 1, h + 1.2, .5), mats.accent, 0, h / 2 + 1, -.35, g); mesh(new THREE.PlaneGeometry(w, h), m.mat, 0, h / 2 + .8, 0, g);
    mesh(new THREE.BoxGeometry(3.6, 1.2, .8), mats.dark, 0, h + 1.5, .1, g); mesh(new THREE.TorusGeometry(.7, .18, 10, 28), mats.dark, 0, h + 2.4, .1, g);
    for (const x of [-3.5, 3.5]) { const b = mesh(new THREE.BoxGeometry(.4, 11, .4), mats.dark, x, 4.6, -3, g); b.rotation.x = .45; }
    const pen = new THREE.Group(); pen.position.set(7.6, 0, 2.4); pen.rotation.z = -.16; g.add(pen);
    mesh(new THREE.CylinderGeometry(.42, .42, 7, 20), mats.accent, 0, 5, 0, pen); mesh(new THREE.ConeGeometry(.42, 1.4, 20).rotateX(Math.PI), mats.dark, 0, .8, 0, pen); mesh(new THREE.CylinderGeometry(.44, .44, .9, 20), mats.light, 0, 8.6, 0, pen);
  }
  const cam = new THREE.Group(); let flash;
  { // AI Proctoring: a webcam that keeps watching you
    const g = place(stop.proctoring.s + 17, -9.5);
    mesh(new THREE.CylinderGeometry(.22, .34, 6, 16), mats.dark, 0, 3, 0, g); mesh(new THREE.CylinderGeometry(1.1, 1.3, .4, 24), mats.dark, 0, .2, 0, g);
    cam.position.set(0, 6.9, 0); g.add(cam);
    const shell = mesh(new THREE.CapsuleGeometry(1.15, 1.7, 8, 28).rotateZ(Math.PI / 2), mats.light, 0, 0, 0, cam); shell.scale.z = .8;
    mesh(new THREE.CylinderGeometry(.98, 1.05, .5, 40).rotateX(Math.PI / 2), mats.dark, 0, 0, .85, cam);
    mesh(new THREE.TorusGeometry(.72, .07, 10, 40), mats.accent, 0, 0, 1.11, cam); mesh(new THREE.SphereGeometry(.62, 28, 18), new THREE.MeshStandardMaterial({ color: 0x0b1030, roughness: .05, metalness: .3 }), 0, 0, .78, cam);
    mesh(new THREE.SphereGeometry(.12, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), -.2, .22, 1.3, cam); mesh(new THREE.SphereGeometry(.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }), 1.35, .1, .9, cam);
    flash = mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false }), 0, 0, 1.5, cam); flash.castShadow = false;
    const m = board(6.4, 2.7, (c, w, h) => { c.fillStyle = '#1a1518'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = F(800, h * .25); c.fillText('Eyes on the road.', w * .06, h * .42); c.fillStyle = '#ffd23f'; c.font = F(600, h * .15); c.fillText('AI Proctoring is watching you.', w * .06, h * .72); });
    mesh(new THREE.PlaneGeometry(6.4, 2.7), m.mat, -4.9, 2.6, .2, g); mesh(new THREE.BoxGeometry(6.6, 2.9, .2), mats.accent, -4.9, 2.6, .08, g);
    for (const x of [-7.4, -2.4]) mesh(new THREE.BoxGeometry(.2, 2, .2), mats.dark, x, .8, 0, g);
  }
  [['PocketCloud', 'Your devices, one private library'], ['FlightWise', 'Predicting late US flights'], ['Gesture Spotify', 'Music, by hand signals'], ['Luxury Motors', 'A dealership website'], ['Airport System', 'A web project in JavaScript'], ['Android apps', 'Player, gallery, converter']].forEach(([a, b], i) => {
    const g = place(stop.more.s + 14 + i * 9, i % 2 ? 10.5 : -10.5, i % 2 ? -.3 : .3);
    const m = board(6.6, 3.3, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1518'; c.font = F(800, h * .23); c.fillText(a, w * .06, h * .42, w * .88); c.font = F(500, h * .125); c.fillText(b, w * .06, h * .68, w * .88); }, 900);
    mesh(new THREE.PlaneGeometry(6.6, 3.3), m.mat, 0, 3.7, .13, g); mesh(new THREE.BoxGeometry(6.9, 3.6, .2), mats.accent, 0, 3.7, 0, g);
    for (const x of [-2.4, 2.4]) mesh(new THREE.BoxGeometry(.22, 2.2, .22), mats.dark, x, 1, -.05, g);
  });
  { // Contact: finish gantry
    const g = place(stop.contact.s + 24, 0);
    for (const x of [-7.6, 7.6]) { mesh(new THREE.BoxGeometry(1.1, 9, 1.1), mats.accent, x, 4.5, 0, g); mesh(new THREE.BoxGeometry(1.6, .6, 1.6), mats.dark, x, .3, 0, g); }
    const m = board(16.4, 3.4, (c, w, h) => { c.fillStyle = '#1a1518'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = F(800, h * .36); c.fillText('Thanks for the drive', w / 2, h * .46); c.fillStyle = '#ffd23f'; c.font = F(600, h * .23); c.fillText('pra001khar@gmail.com', w / 2, h * .82); }, 1600);
    mesh(new THREE.BoxGeometry(17, 3.8, .9), mats.accent, 0, 8.6, 0, g); mesh(new THREE.PlaneGeometry(16.4, 3.4), m.mat, 0, 8.6, .47, g);
    const flag = many(new THREE.BoxGeometry(1.02, .01, 1.02), mats.dark, Array.from({ length: 22 }, (_, i) => { const p = at(stop.contact.s + 24 + (i % 2 ? .5 : -.5), -5.1 + Math.floor(i / 1) * .5 - .25); return [p.x, .016, p.z, headingAt(stop.contact.s + 24)]; }).filter((_, i) => i < 21)); flag.receiveShadow = true;
  }

  // where the camera should look when parked at each stop
  const look = { cineva: [38, -15, 6], phishguard: [12, 0, 4.4], cird: [31, -12, 6.5], proctoring: [17, -9.5, 5], more: [34, 0, 3.5], contact: [24, 0, 6] };
  for (const o of stops) { const [d, side, y] = look[o.id]; o.look = at(o.s + d, side); o.look.y = y; }
  const c1 = new THREE.Color();
  let armOpen = 0, wasOpen = false, shot = 0;
  return {
    group, L, stops, at, headingAt, locate, half: HALF, points: P,
    setPalette(p) {
      mats.ground.color.set(p.ground); mats.road.color.set(p.road); mats.tree.color.set(p.tree); mats.trunk.color.set(p.ink); mats.accent.color.set(p.accent);
      sun.material.color.set(p.sun); sky.material.uniforms.a.value.set(p.bg); sky.material.uniforms.b.value.set(p.sky);
      hills.forEach((h, i) => hillMesh.setColorAt(i, c1.set(p.hill).lerp(new THREE.Color(p.ground), (i * 37 % 10) / 14))); hillMesh.instanceColor.needsUpdate = true;
    },
    update(dt, car, onFlash) { // car: {pos, s, v}
      sun.position.set(car.pos.x - 330, 66, car.pos.z - 560); sun.lookAt(car.pos.x, 30, car.pos.z); sky.position.set(car.pos.x, 0, car.pos.z);
      const wrap = (d) => ((d + L * 1.5) % L) - L / 2;
      const g = wrap(stop.phishguard.s + 12 - car.s), open = !car.holding && g < 6 + car.v * 2.2 && g > -14;
      const idle = g > 0 && g < 16; armOpen += ((open || (idle && (this.wait = (this.wait || 0) + dt) > 1.6) ? 1 : 0) - armOpen) * Math.min(1, dt * 5); if (!idle) this.wait = 0;
      arms.forEach(({ a, k }) => { a.rotation.z = -k * 1.35 * armOpen; });
      if (armOpen > .5 !== wasOpen) { wasOpen = armOpen > .5; gate.paint(wasOpen); }
      cam.parent.updateMatrixWorld(); const d = wrap(stop.proctoring.s + 17 - car.s);
      if (Math.abs(d) < 120) cam.lookAt(car.pos.x, .8, car.pos.z);
      if (d < 7 && this.last > 7 && car.v > 1) { shot = 1; onFlash(); } this.last = d;
      shot = Math.max(0, shot - dt * 2.6); flash.material.opacity = shot;
    },
  };
}
