// Everything beside the road that isn't a project: town, lake, tunnel, turbines, balloons, lights.
import * as THREE from 'three';

export function addScenery({ group, mats, mesh, many, at, headingAt, locate, clear, near, L, N, P, T, HALF, rnd, stops, touch }) {
  const M4 = new THREE.Object3D(), C = new THREE.Color();
  const TOWN = [.462, .545], TUNNEL = [.805, .85];
  const inSpan = (s, [a, b], pad = 0) => s > a * L - pad && s < b * L + pad;
  const START = stops[0].s - 72;

  /* ---------- lake, in the widest gap inside the loop ---------- */
  let lake = { x: 0, z: -120, r: 0 };
  for (let x = -120; x <= 160; x += 8) for (let z = -210; z <= -40; z += 8) {
    let d = 1e9; for (let i = 0; i < N; i += 12) d = Math.min(d, Math.hypot(P[i].x - x, P[i].z - z));
    if (d > lake.r) lake = { x, z, r: d };
  }
  lake.r = Math.min(74, lake.r - 13);
  const shore = (a, k = 1) => lake.r * k * (.86 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5));
  const disc = (k, y) => { const pos = [lake.x, y, lake.z], ix = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = shore(a, k); pos.push(lake.x + Math.cos(a) * r, y, lake.z + Math.sin(a) * r); if (i) ix.push(0, i + 1, i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const sand = new THREE.MeshLambertMaterial(); const beach = mesh(disc(1.07, .02), sand); beach.castShadow = false; beach.receiveShadow = true;
  const water = new THREE.ShaderMaterial({ fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, t: { value: 0 } },
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;uniform vec3 a,b;uniform float t;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(v.y,0.),4.);
      float n=sin(w.x*.9+t*1.3+sin(w.z*.7+t))*sin(w.z*1.7-t*1.1+sin(w.x*.5));vec3 c=mix(a,b,clamp(f+n*.09,0.,1.));c+=b*step(.93,n)*.5;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  const wm = mesh(disc(1, .05), water); wm.castShadow = false;
  const boats = Array.from({ length: 5 }, (_, i) => {
    const b = new THREE.Group(); group.add(b);
    const hull = new THREE.Shape(); hull.moveTo(-2, .9); hull.lineTo(2.4, .9); hull.quadraticCurveTo(1.7, 0, .8, 0); hull.lineTo(-1.6, 0);
    mesh(new THREE.ExtrudeGeometry(hull, { depth: 1.1, bevelEnabled: true, bevelSize: .12, bevelThickness: .2, bevelSegments: 2 }).translate(0, 0, -.55), i % 2 ? mats.accent : mats.light, 0, 0, 0, b);
    const sail = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ShapeGeometry(s); };
    const sm = i % 2 ? sailLight : sailAccent; mesh(new THREE.CylinderGeometry(.06, .06, 7, 6), mats.dark, .3, 4.3, 0, b);
    mesh(sail([[.2, 1.5], [-2, 1.5], [.2, 7.4]]), sm, 0, 0, 0, b); mesh(sail([[.45, 1.5], [2.2, 1.5], [.45, 6.4]]), sm, 0, 0, 0, b);
    return { b, a: i * 1.3, r: lake.r * (.25 + .11 * i), v: (.012 + .006 * i) * (i % 2 ? 1 : -1) };
  });

  /* ---------- keep-outs, shared with the trees and hills ---------- */
  const free = (x, z, pad = 0) => {
    if (Math.hypot(x - lake.x, z - lake.z) < lake.r * 1.1 + pad) return false;
    const q = locate(x, z), d = Math.hypot(x - P[q.i].x, z - P[q.i].z);
    if (inSpan(q.s, TOWN, 6) && d < 58 + pad) return false;
    if (inSpan(q.s, TUNNEL, 8) && d < 32 + pad) return false;
    return !(Math.abs(q.s - START) < 40 && d < 30);
  };

  /* ---------- town ---------- */
  const glowing = { value: 0 }; // 0 day, 1 night
  const wall = new THREE.MeshLambertMaterial({ color: 0xffffff });
  wall.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = glowing;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;varying float vS,vU;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vU=abs(normal.y);vW=vec2(abs(normal.x)>.5?position.z*sc.z:position.x*sc.x,(position.y+.5)*sc.y);vS=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071)*50.;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;varying float vS,vU;uniform float uNight;float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(vU<.5&&vW.y>3.2){vec2 g=vec2(vW.x/1.7,vW.y/2.3),c=fract(g+.5)-.5,id=floor(g+.5);float win=step(abs(c.x),.27)*step(abs(c.y),.3);
        float on=step(.45,hh(id+floor(vS)));diffuseColor.rgb*=1.-win*.62;totalEmissiveRadiance+=win*on*uNight*vec3(1.,.74,.36)*.95;}
      if(vU<.5&&vW.y<2.7&&vW.y>.4){float sh=step(.1,fract(vW.x/3.));diffuseColor.rgb*=1.-sh*.55;totalEmissiveRadiance+=sh*uNight*vec3(1.,.62,.3)*.8;}`);
  };
  const blocks = [], roofs = [];
  for (const k of [-1, 1]) for (let s = TOWN[0] * L; s < TOWN[1] * L; s += 11.5) for (const [near0, tall] of [[HALF + 9, 0], [HALF + 24, 1], [HALF + 40, 2]]) {
    if (rnd() < .1) continue;
    const d = 8 + rnd() * 3, w = 8 + rnd() * 2.6, h = 6 + rnd() * 5 + tall * (5 + rnd() * 9), p = at(s, k * (near0 + d / 2));
    if (!clear(p.x, p.z, HALF + 5 + d / 2) || Math.hypot(p.x - lake.x, p.z - lake.z) < lake.r + 8) continue;
    blocks.push([p.x, h / 2, p.z, headingAt(s), [w, h, d]]); roofs.push([p.x, h + .2, p.z, headingAt(s), [w + .5, .45, d + .5]]);
    if (rnd() < .5) roofs.push([p.x + 1.2, h + 1, p.z, headingAt(s), [2.2, 1.6, 2]]);
  }
  const town = many(new THREE.BoxGeometry(1, 1, 1), wall, blocks, true); many(new THREE.BoxGeometry(1, 1, 1), mats.dark, roofs);
  const bays = [], pave = new THREE.MeshLambertMaterial({ color: 0xb9b3ab });
  { // pavements
    const slabs = [], bay = []; for (let s = TOWN[0] * L - 4; s < TOWN[1] * L; s += 4) for (const k of [-1, 1]) { const p = at(s, k * (HALF + 4.1)); slabs.push([p.x, .06, p.z, headingAt(s), [4.3, .12, 3.6]]); const b = at(s, k * (HALF + 1.15)); bay.push([b.x, -.052, b.z, headingAt(s), [4.3, .1, 2.35]]); }
    many(new THREE.BoxGeometry(1, 1, 1), pave, slabs).receiveShadow = true; many(new THREE.BoxGeometry(1, 1, 1), mats.road, bay).receiveShadow = true;
    for (const k of [-1, 1]) for (let s = TOWN[0] * L + 5; s < TOWN[1] * L - 5; s += 6.4) if (rnd() < .62) { const p = at(s, k * (HALF + 1.25)); bays.push([p.x, 0, p.z, headingAt(s) + (k > 0 ? Math.PI : 0)]); }
  }

  /* ---------- street lamps ---------- */
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), pool = new THREE.MeshBasicMaterial({ color: 0xffc987, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.4, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); pool.map = new THREE.CanvasTexture(c); }
  const lamps = [];
  for (let s = 0; s < L; s += 23) { const st = near({ s }, 60); if (inSpan(s, TUNNEL, 12)) continue; { const m = s - stops.find((o) => o.id === 'more').s; if (m > -14 && m < 84) continue; } if (inSpan(s, TOWN, 10) || st || Math.abs(s - START) < 45) lamps.push(s); }
  const lp = (s, side) => at(s, side), heads = lamps.map((s) => { const p = lp(s, HALF + 1.1); return [p.x, 6.6, p.z, headingAt(s)]; });
  many(new THREE.CylinderGeometry(.07, .11, 6.8, 8), mats.dark, lamps.map((s) => { const p = lp(s, HALF + 2.6); return [p.x, 3.4, p.z]; }));
  many(new THREE.BoxGeometry(.1, .1, 1.9), mats.dark, lamps.map((s) => { const p = lp(s, HALF + 1.7); return [p.x, 6.75, p.z, headingAt(s)]; }));
  many(new THREE.BoxGeometry(.3, .09, .8), bulb, heads);
  const pools = many(new THREE.PlaneGeometry(17, 13).rotateX(-Math.PI / 2), pool, lamps.map((s) => { const p = lp(s, HALF - 2.5); return [p.x, .03, p.z, headingAt(s)]; })); pools.renderOrder = 1;

  /* ---------- corners: kerbs and guard rails ---------- */
  const bend = (i) => { const a = T[(i - 9 + N) % N], b = T[(i + 9) % N]; return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (18 * L / N); }; // + turns right
  const kerbA = [], kerbB = [], rails = [], railPosts = [], arrows = [];
  for (let s = 0, n = 0; s < L; s += 1.5, n++) {
    const i = Math.round(s / L * N) % N, k = bend(i); if (Math.abs(k) < .0125 || inSpan(s, TOWN, 4)) continue;
    if (!inSpan(s, TUNNEL, 2)) for (const e of [-1, 1]) { const p = at(s, e * (HALF + .28)); (n % 2 ? kerbA : kerbB).push([p.x, n % 2 ? .035 : .041, p.z, headingAt(s)]); }
    const out = -Math.sign(k); if (n % 2 === 0 && !inSpan(s, TUNNEL, 14) && !inSpan(s, TOWN, 4) && !near({ s }, 62) && Math.abs(s - START) > 30) {
      const p = at(s, out * (HALF + 2.3)); rails.push([p.x, .72, p.z, headingAt(s)]); if (n % 4 === 0) railPosts.push([p.x, .4, p.z, headingAt(s)]);
      if (n % 12 === 0 && !near({ s: s + 72 }, 140)) { const q = at(s, out * (HALF + 3)); arrows.push({ q, h: headingAt(s), out }); }
    }
  }
  const kg = new THREE.BoxGeometry(1.5, .09, .62); many(kg, mats.accent, kerbA); many(kg, mats.light, kerbB);
  many(new THREE.BoxGeometry(3.15, .34, .07), mats.light, rails); many(new THREE.BoxGeometry(3.16, .06, .1), mats.accent, rails); many(new THREE.BoxGeometry(.12, .8, .12), mats.dark, railPosts);
  { // chevron boards
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#17120f'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#fff'; x.lineWidth = 26; for (const o of [30, 110, 190]) { x.beginPath(); x.moveTo(o, 10); x.lineTo(o + 40, 64); x.lineTo(o, 118); x.stroke(); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: tx, color: 0xdddddd });
    for (const { q, h, out } of arrows) { const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), m); b.position.set(q.x, 1.7, q.z); b.rotation.y = h - Math.PI / 2; if (out > 0) b.scale.x = 1; else { b.rotation.y = h - Math.PI / 2; } group.add(b); if (out > 0) { b.rotation.z = Math.PI; } const bk = mesh(new THREE.BoxGeometry(2.5, 1.3, .08), mats.dark, q.x, 1.7, q.z); bk.rotation.y = b.rotation.y; bk.translateZ(-.06); mesh(new THREE.BoxGeometry(.1, 1.1, .1), mats.dark, q.x, .55, q.z); }
  }

  /* ---------- tunnel through a hill ---------- */
  const strip = new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false });
  {
    const a0 = TUNNEL[0] * L, a1 = TUNNEL[1] * L, K = 44, Q = 32, R = HALF + 2.1;
    const inner = (q) => { const a = Math.PI * (1 - q / Q); return [Math.cos(a) * R, Math.sin(a) ** .8 * (R - .7)]; };
    const outer = (q, e) => { const t = q / Q * 2 - 1, w = 30 - 9 * e; return [t * w, (17 - 5.5 * e) * Math.cos(t * Math.PI / 2) ** 1.5 - .3 + (Math.abs(t) > .97 ? -1 : 0)]; };
    const grid = (fn) => { const pos = [], ix = []; for (let i = 0; i <= K; i++) { const s = a0 + (a1 - a0) * i / K, e = Math.abs(i / K * 2 - 1) ** 4; for (let q = 0; q <= Q; q++) { const [x, y] = fn(q, e), p = at(s, x); pos.push(p.x, y, p.z); if (i < K && q < Q) { const a = i * (Q + 1) + q, b = a + Q + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    const dbl = (m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
    const grass = dbl(mats.hill), lining = new THREE.MeshLambertMaterial({ color: 0x57505a, side: THREE.DoubleSide, emissive: 0x3a2c26 }), stone = new THREE.MeshLambertMaterial({ color: 0xcfc4bf, side: THREE.DoubleSide });
    mesh(grid(outer), grass); mesh(grid(inner), lining).castShadow = false; own.grass = grass;
    for (const s of [a0, a1]) { // portal: a wall with an arch cut out of it
      const pos = [], ix = []; for (let q = 0; q <= Q; q++) { const [x, y] = inner(q), [X, Y] = outer(q, 1), p = at(s, x), o = at(s, X); pos.push(p.x, y, p.z, o.x, Y, o.z); if (q < Q) { const a = q * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, stone);
      const ring = Array.from({ length: Q + 1 }, (_, q) => { const [x, y] = inner(q), p = at(s, x); return new THREE.Vector3(p.x, y, p.z); }); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring), 60, .42, 8), mats.accent);
    }
    const ls = []; for (let s = a0 + 3; s < a1; s += 6) for (const k of [-1, 1]) { const p = at(s, k * 5.4); ls.push([p.x, 4.55, p.z, headingAt(s)]); }
    many(new THREE.BoxGeometry(3.4, .1, .3), strip, ls);
  }

  /* ---------- wind turbines, balloons, clouds, stones, grass ---------- */
  const rotors = [], spots = (n, test, tries = 900) => { const o = []; while (o.length < n && tries--) { const v = test(); if (v) o.push(v); } return o; };
  spots(7, () => { const s = (.27 + rnd() * .12) * L, p = at(s, (rnd() < .5 ? -1 : 1) * (45 + rnd() * 60)); return clear(p.x, p.z, 34) && free(p.x, p.z, 6) && !rotors.some((r) => r.position.distanceTo(new THREE.Vector3(p.x, r.position.y, p.z)) < 24) && (() => {
    const h = 24 + rnd() * 9; mesh(new THREE.CylinderGeometry(.35, .75, h, 12), mats.light, p.x, h / 2, p.z);
    const face = rnd() * .8 - .4, r = new THREE.Group(); r.position.set(p.x, h, p.z); r.rotation.y = face; group.add(r);
    mesh(new THREE.BoxGeometry(1, 1.1, 2.6), mats.light, 0, 0, 0, r); const hub = new THREE.Group(); hub.position.z = 1.6; r.add(hub); mesh(new THREE.SphereGeometry(.7, 14, 10), mats.accent, 0, 0, 0, hub);
    const bs = new THREE.Shape(); bs.moveTo(-.25, 0); bs.lineTo(-.6, 2.4); bs.lineTo(-.1, 11.5); bs.lineTo(.12, 11.5); bs.lineTo(.32, 0); const bg = new THREE.ExtrudeGeometry(bs, { depth: .12, bevelEnabled: false });
    for (let i = 0; i < 3; i++) mesh(bg, mats.light, 0, 0, 0, hub).rotation.z = i * Math.PI * 2 / 3; r.userData = { hub, v: .7 + rnd() * .5 }; rotors.push(r); return true;
  })(); });

  const balloons = [[70, 52, -92], [-60, 70, -170], [165, 78, -60], [-150, 58, -20], [40, 88, -330], [260, 60, -240]].map(([x, y, z], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); group.add(g);
    const prof = Array.from({ length: 22 }, (_, k) => { const t = k / 21; return new THREE.Vector2(Math.max(.02, t < .42 ? 1.1 + 6.4 * Math.sin(t / .42 * Math.PI / 2) ** 1.15 : 7.5 * Math.max(0, Math.cos((t - .42) / .58 * Math.PI / 2)) ** .62), t * 17); });
    for (let k = 0; k < 8; k++) mesh(new THREE.LatheGeometry(prof, 5, k * Math.PI / 4, Math.PI / 4), k % 2 ? sailLight : i % 2 ? sailDark : sailAccent, 0, 3.4, 0, g).castShadow = false;
    mesh(new THREE.BoxGeometry(1.9, 1.5, 1.9), mats.trunk, 0, 0, 0, g); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mesh(new THREE.CylinderGeometry(.03, .03, 3, 4), mats.dark, a * .85, 2.1, b * .85, g);
    return { g, y, p: i * 1.7 };
  });
  const rocks = spots(110, () => { const p = at(rnd() * L, (rnd() < .5 ? -1 : 1) * (HALF + 3.5 + rnd() ** 2 * 40)); if (!clear(p.x, p.z, HALF + 3) || !free(p.x, p.z) || near(locate(p.x, p.z), 60)) return; const k = .3 + rnd() ** 2 * 1.5; return [p.x, k * .25, p.z, rnd() * 6, [k * 1.3, k * .8, k]]; }, 3000);
  many(new THREE.DodecahedronGeometry(1, 0), mats.rock, rocks);
  const blade = new THREE.ConeGeometry(.055, .6, 3); const tuft = new THREE.BufferGeometry();
  { const all = [], nor = [], ix = []; [[0, 0, 0], [.16, .3, .08], [-.15, -.28, .06], [.03, .2, -.16]].forEach(([x, r, z]) => { const g = blade.clone().rotateZ(r).translate(x, .24, z), o = all.length / 3; all.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); ix.push(...[...g.index.array].map((v) => v + o)); }); tuft.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); tuft.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tuft.setIndex(ix); }
  many(tuft, mats.grass, spots(touch ? 600 : 1700, () => { const s = rnd() * L, p = at(s, (rnd() < .5 ? -1 : 1) * (HALF + 1.6 + rnd() ** 2 * 20)); if (inSpan(s, TOWN, 6) || inSpan(s, TUNNEL, 2) || !clear(p.x, p.z, HALF + 1.4)) return; const k = .45 + rnd() * .6; return [p.x, 0, p.z, rnd() * 6, [k, k, k]]; }, 5000));

  /* ---------- start line with a grandstand ---------- */
  {
    const chk = [[], []]; for (let a = 0; a < 3; a++) for (let b = 0; b < 14; b++) { const p = at(START + a * .8, -HALF + .4 + b * .8); chk[(a + b) % 2].push([p.x, .018, p.z, headingAt(START)]); }
    many(new THREE.BoxGeometry(.8, .01, .8), mats.dark, chk[0]); many(new THREE.BoxGeometry(.8, .01, .8), mats.line, chk[1]);
    const h = headingAt(START), g = new THREE.Group(), p = at(START, 0); g.position.copy(p); g.rotation.y = h; group.add(g); // x along the road, z to its right
    const c = document.createElement('canvas'); c.width = 1400; c.height = 170; const x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const draw = () => { x.fillStyle = '#17120f'; x.fillRect(0, 0, 1400, 170); x.fillStyle = '#fff'; x.font = '800 104px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('START', 700, 122); for (let i = 0; i < 24; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.fillRect(i % 12 * 42 + (i > 11 ? 896 : 0), j * 42.5, 42, 42.5); } tx.needsUpdate = true; }; draw(); document.fonts?.ready.then(draw);
    for (const z of [-7.2, 7.2]) mesh(new THREE.BoxGeometry(.5, 7.6, .5), mats.accent, 0, 3.8, z, g);
    mesh(new THREE.BoxGeometry(.7, 1.9, 15.6), mats.accent, 0, 7.1, 0, g); const f = mesh(new THREE.PlaneGeometry(14.6, 1.6), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }), -.37, 7.1, 0, g); f.rotation.y = -Math.PI / 2;
    const people = [[], [], []];
    for (let r = 0; r < 6; r++) { mesh(new THREE.BoxGeometry(30, .8 + r * .8, 1.5), r % 2 ? mats.light : sand, 12, .4 + r * .4, 12.5 + r * 1.5, g); for (let k = 0; k < 34; k++) if (rnd() < .82) people[Math.floor(rnd() * 3)].push([-2 + k * .86 + rnd() * .3, 1.25 + r * .8, 12.4 + r * 1.5]); }
    for (const x0 of [-3, 12, 27]) mesh(new THREE.BoxGeometry(.3, 9, .3), mats.dark, x0, 4.5, 21.8, g); const roof = mesh(new THREE.BoxGeometry(32, .25, 11), mats.accent, 12, 9, 17, g); roof.rotation.x = -.1;
    const cap = new THREE.CapsuleGeometry(.24, .45, 2, 6); const head = new THREE.SphereGeometry(.15, 8, 6).translate(0, .58, 0), skin = new THREE.MeshLambertMaterial({ color: 0xb98563 }); own.crowd = people.flatMap((l, i) => [[cap, [mats.accent, mats.light, mats.dark][i]], [head, skin]].map(([geo, mt]) => { const im = many(geo, mt, l); group.remove(im); g.add(im); return { im, l, i }; }));
  }

  /* ---------- night sky ---------- */
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 900 }, () => { const a = rnd() * 6.283, y = .04 + rnd() * .96, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800]; }).flat(), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false; stars.renderOrder = -4; group.add(stars);

  let clock = 0;
  return {
    START, TOWN, TUNNEL, lake, free, inTunnel: (s) => inSpan(s, TUNNEL), inTown: (s) => inSpan(s, TOWN, 4), bays,
    setPalette(p) {
      const w = p.w; sand.color.set('#e6d3a8').lerp(C.set(w.dry), .3); water.uniforms.a.value.set('#17566f').lerp(C.set(w.sky), .25);
      sailAccent.color.set(p.accent); own.grass.color.set(w.hill).lerp(C.set(w.ground), .4); mats.rock.color.set('#9b958c').lerp(C.set(w.dry), .18); mats.grass.color.set(w.ground).lerp(C.set(w.trees[1]), .35).multiplyScalar(.9);
      blocks.forEach((_, i) => town.setColorAt(i, C.set(['#e8dcc6', '#c9785a', '#f1ece2', '#8fa9ad', '#d9b36c', '#b9604f', '#a9b294'][(i * 5) % 7]))); town.instanceColor.needsUpdate = true;
    },
    setNight(k, sky) {
      glowing.value = k; pool.opacity = k * .5; stars.material.opacity = k; bulb.color.set(0xffffff).lerp(C.set('#ffd9a0'), k).multiplyScalar(1 + k * .4); water.uniforms.b.value.copy(sky);
      strip.color.set('#ffe2b0');
    },
    update(dt, pos) {
      clock += dt; water.uniforms.t.value = clock; stars.position.set(pos.x, 0, pos.z);
      rotors.forEach((r) => { r.userData.hub.rotation.z += dt * r.userData.v; });
      balloons.forEach(({ g, y, p }) => { g.position.y = y + Math.sin(clock * .35 + p) * 3; g.rotation.y = clock * .06 + p; });
      boats.forEach((o) => { o.a += o.v * dt; o.b.position.set(lake.x + Math.cos(o.a) * o.r, Math.sin(clock + o.a * 9) * .08, lake.z + Math.sin(o.a) * o.r); o.b.rotation.set(Math.sin(clock * .8 + o.r) * .05, -o.a - Math.PI / 2 * Math.sign(o.v), 0); });
      const cx = at(START).distanceTo(pos); if (cx < 90) own.crowd.forEach(({ im, l, i }) => { l.forEach((f, k) => { M4.position.set(f[0], f[1] + Math.max(0, Math.sin(clock * 5 + k * 1.9 + i)) * .22, f[2]); M4.updateMatrix(); im.setMatrixAt(k, M4.matrix); }); im.instanceMatrix.needsUpdate = true; });
    },
  };
}
const own = {};
const sailMat = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
const sailLight = sailMat(0xf6efe9), sailAccent = sailMat(0xd81e05), sailDark = sailMat(0x2a2030);
