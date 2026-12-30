// The car's shape, in code: one smooth body surface, cut into panels by masks.
// Building it takes a couple of seconds, so the site doesn't run this. tools/bake.html runs it once and saves assets/car.bin.
// Axes: +x forward, +y up, +z the car's right side (it is right-hand drive).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- body surface ---------- */
// x, bottom, half width, waist tuck, shoulder y, base z, base y, cant z, cant y, roof y, plan sweep
const ST = [
  [2.28, .34, .78, 0, .385, .52, .39, .34, .39, .39, .42],
  [2.27, .17, .84, 0, .44, .56, .45, .36, .455, .455, .40],
  [2.02, .12, .93, 0, .57, .60, .53, .36, .53, .53, .26],
  [1.68, .12, .965, 0, .765, .64, .665, .36, .60, .605, .08],
  [1.32, .12, .975, 0, .845, .66, .80, .40, .675, .685, 0],
  [.98, .12, .96, .01, .80, .68, .775, .46, .765, .78, 0],
  [.62, .12, .945, .05, .70, .75, .765, .60, .90, .955, 0],
  [.22, .12, .94, .075, .70, .775, .80, .60, 1.085, 1.145, 0],
  [-.2, .12, .95, .06, .745, .785, .83, .585, 1.135, 1.195, 0],
  [-.6, .12, .985, .02, .83, .78, .87, .55, 1.09, 1.16, 0],
  [-1.0, .13, 1.01, 0, .905, .74, .885, .50, 1.0, 1.065, 0],
  [-1.4, .15, 1.02, 0, .925, .70, .885, .46, .94, .97, 0],
  [-1.8, .19, 1.0, 0, .905, .68, .88, .44, .905, .915, .03],
  [-2.12, .25, .97, 0, .895, .68, .905, .44, .915, .915, .10],
  [-2.25, .33, .94, 0, .865, .66, .89, .44, .90, .90, .14],
  [-2.2, .58, .88, 0, .62, .6, .62, .4, .62, .62, .12],
];
function row(s) {
  const [x, b, w, t, ys, zb, yb, zc, yc, yr, sw] = s;
  const pts = [
    [0, b], [.6 * w, b], [.93 * w, b + .005], [w - t * .3, b + .07],
    [w - t, b + (ys - b) * .55], [w, ys - .03], [w * .9, ys + .015],
    [zb, yb], [zc, yc], [zc * .55, yr], [0, yr],
  ];
  return pts.map(([z, y]) => [x - Math.sign(x) * sw * (z / w) ** 2, y, z]);
}
const NET = ST.map(row);
const NU = NET.length, NV = NET[0].length;
const basis = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
function net(i, j) {
  i = Math.min(NU - 1, Math.max(0, i));
  let s = 1;
  if (j < 0) { j = -j; s = -1; }
  if (j >= NV) { j = 2 * (NV - 1) - j; s = -1; }
  const p = NET[i][j];
  return [p[0], p[1], p[2] * s];
}
function surface(u, v) { // u nose to tail 0..1, v bottom centre to roof centre 0..1
  const fu = u * (NU + 1) - 1, fv = v * (NV - 1);
  const iu = Math.min(NU - 1, Math.floor(fu)), iv = Math.min(NV - 2, Math.floor(fv));
  const bu = basis(fu - iu), bv = basis(fv - iv);
  const o = [0, 0, 0];
  for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) {
    const p = net(iu - 1 + a, iv - 1 + c), k = bu[a] * bv[c];
    o[0] += p[0] * k; o[1] += p[1] * k; o[2] += p[2] * k;
  }
  return o;
}
// Pressed-in shapes: a hollow along each flank under a sharp crease, and two ridges down the bonnet.
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function sculpt(p) {
  const [x, y] = p, z = Math.abs(p[2]), sg = Math.sign(p[2]) || 1;
  const along = sstep(-.98, -.30, x) * sstep(1.0, .55, x), line = .665 - .115 * (x + .6), d = y - line;
  if (z > .6 && along) p[2] -= sg * .040 * along * (d > 0 ? Math.exp(-((d / .035) ** 2)) : Math.exp(-((d / .20) ** 2)));
  const nose = sstep(1.02, 1.2, x) * sstep(2.12, 1.8, x), zc = .47 - .16 * (x - 1.0);
  if (nose && y > .4) p[1] += nose * (.016 * Math.exp(-(((z - zc) / .055) ** 2)) - .010 * Math.exp(-((z / .24) ** 2)));
  return p;
}
function buildBody(U = 160, V = 72) {
  const pos = [], idx = [], C = 2 * V + 1;
  for (let i = 0; i <= U; i++) for (let j = -V; j <= V; j++) {
    const p = sculpt(surface(i / U, 1 - Math.abs(j) / V));
    pos.push(p[0], p[1], j < 0 ? -p[2] : p[2]);
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < C - 1; j++) {
    const a = i * C + j, b = a + 1, c = a + C, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- masks: signed distances, in JS and GLSL alike ---------- */
// Round a polygon's corners so cut lines read as pressed metal, not straight facets.
function soften(pts, n = 1, k = .2) {
  for (; n--;) pts = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; return [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]]; });
  return pts;
}
// Pull every edge of a convex outline inwards, so growing it back by r leaves true rounded corners.
function rounded(pts, r) {
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); const k = Math.sign(area) * r;
  const e = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [p[0] - dy / l * k, p[1] + dx / l * k, dx, dy]; });
  return e.map((b, i) => { const a = e[(i + e.length - 1) % e.length], c = a[2] * b[3] - a[3] * b[2], t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / c; return [a[0] + a[2] * t, a[1] + a[3] * t]; });
}
let polyId = 0;
const ax = { xy: ['x', 'y'], xz: ['x', 'z'], zy: ['z', 'y'] };
function poly(plane, pts, round = 0) {
  const n = pts.length, id = `poly${polyId++}`, [A, B] = ax[plane];
  const f = (x) => x.toFixed(4);
  return {
    js(p) {
      const px = p[A], py = p[B];
      let d = (px - pts[0][0]) ** 2 + (py - pts[0][1]) ** 2, s = 1;
      for (let i = 0, j = n - 1; i < n; j = i, i++) {
        const ex = pts[j][0] - pts[i][0], ey = pts[j][1] - pts[i][1], wx = px - pts[i][0], wy = py - pts[i][1];
        const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        const a = py >= pts[i][1], b = py < pts[j][1], c = ex * wy > ey * wx;
        if ((a && b && c) || (!a && !b && !c)) s = -s;
      }
      return s * Math.sqrt(d) - round;
    },
    fn: { [id]: `float ${id}(vec2 p){const vec2 v[${n}]=vec2[${n}](${pts.map((q) => `vec2(${f(q[0])},${f(q[1])})`).join(',')});
      float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=${n - 1};i<${n};j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
      d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d)-${f(round)};}` },
    gl: `${id}(p.${A}${B})`,
  };
}
const merge = (a) => Object.assign({}, ...a.map((m) => m.fn));
const both = (...a) => ({ js: (p) => Math.max(...a.map((m) => m.js(p))), fn: merge(a), gl: a.map((m) => m.gl).reduce((x, y) => `max(${x},${y})`) });
const any = (...a) => ({ js: (p) => Math.min(...a.map((m) => m.js(p))), fn: merge(a), gl: a.map((m) => m.gl).reduce((x, y) => `min(${x},${y})`) });
const not = (m) => ({ js: (p) => -m.js(p), fn: m.fn, gl: `(-${m.gl})` });
const grow = (m, k) => ({ js: (p) => m.js(p) - k, fn: m.fn, gl: `(${m.gl}-(${k.toFixed(4)}))` });
const above = (axis, k) => ({ js: (p) => k - p[axis], fn: {}, gl: `(${k.toFixed(4)}-p.${axis})` });
const below = (axis, k) => ({ js: (p) => p[axis] - k, fn: {}, gl: `(p.${axis}-(${k.toFixed(4)}))` });
const circle = (x, y, r) => ({ js: (p) => Math.hypot(p.x - x, p.y - y) - r, fn: {}, gl: `(length(p.xy-vec2(${x.toFixed(3)},${y.toFixed(3)}))-${r.toFixed(3)})` });

function masked(material, mask, deep) { // deep: paint that darkens as it turns away, like many thin coats
  const m = material.clone();
  m.alphaToCoverage = !m.transparent;
  if (!m.transparent) { // smooth cut edges without punching see-through holes in the canvas
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;\n${Object.values(mask.fn).join('\n')}`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        {vec3 p=vec3(vObj.xy,abs(vObj.z));float dm=${mask.gl};float cut=clamp(.5-dm/max(fwidth(dm),1e-5),0.,1.);if(cut<=0.)discard;diffuseColor.a*=cut;if(!gl_FrontFacing)diffuseColor.rgb*=.06;}`)
      .replace('#include <normal_fragment_maps>', deep ? `#include <normal_fragment_maps>
        {float nv=abs(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=mix(.5,1.,smoothstep(.0,.6,nv))*mix(.45,1.,smoothstep(.14,.5,vObj.y));}` : '#include <normal_fragment_maps>');
  };
  m.userData.mask = mask; m.userData.base = material; m.userData.deep = !!deep;
  m.customProgramCacheKey = () => mask.gl + !!deep;
  return m;
}
function cutGeometry(g, mask, side = 0) { // keep only triangles the mask can touch
  const P = g.attributes.position, I = g.index.array, out = [], p = {};
  const ok = new Uint8Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i);
    p.x = P.getX(i); p.y = P.getY(i); p.z = Math.abs(z);
    ok[i] = (!side || z * side > -.001) && mask.js(p) < .05 ? 1 : 0;
  }
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] || ok[I[i + 1]] || ok[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]);
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', P);
  r.setAttribute('normal', g.attributes.normal);
  r.setIndex(out);
  return r;
}
function offsetGeometry(g, k) {
  const r = g.clone(), P = r.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k);
  return r;
}

/* ---------- where the panels are ---------- */
const WX = [1.36, -1.36], WY = .355;
const arches = any(both(circle(WX[0], WY, .4), above('z', .5)), both(circle(WX[1], WY, .41), above('z', .5)));
const doorCut = both(poly('xy', [[.80, .24], [.86, .62], [.70, .80], [.16, 1.075], [-.42, 1.09], [-.60, .86], [-.62, .60], [-.44, .24]], .015), above('z', .40));
const sideGlass = both(poly('xy', rounded([[.66, .795], [.15, 1.04], [-.37, 1.06], [-.55, .872], [-.1, .828]], .035), .035), above('z', .40));
const quarterGlass = both(poly('xy', rounded([[-.645, .895], [-.50, 1.055], [-.72, 1.03], [-1.10, .925]], .02), .02), above('z', .40));
const windscreen = both(poly('xz', soften([[1.0, -.4], [.99, .3], [.87, .60], [.70, .69], [.19, .51], [.11, .3], [.09, -.4]], 2), .01), above('y', .70));
const deck = both(poly('xz', rounded([[-.60, -.6], [-.61, .455], [-1.05, .49], [-1.80, .43], [-1.90, .2], [-1.92, -.6]], .13), .13), above('y', .75));
const deckGlass = grow(deck, -.055);
const bonnet = both(poly('xz', rounded([[1.05, -.7], [1.07, .63], [1.60, .645], [1.93, .50], [2.06, .16], [2.07, -.7]], .13), .13), above('y', .4));
const lamps = both(poly('xz', soften([[2.14, .43], [2.04, .73], [1.80, .88], [1.55, .89], [1.78, .74], [1.98, .5]]), .008), above('y', .40));
const noseVents = both(any(poly('zy', [[-.1, .175], [.34, .175], [.40, .29], [-.1, .29]], .012), poly('zy', [[.50, .185], [.80, .20], [.84, .40], [.60, .31]], .012)), above('x', 1.7));
const sideVent = both(poly('xy', soften([[-.60, .58], [-.70, .81], [-1.0, .81], [-.80, .60], [-.66, .34], [-.55, .34]]), .012), above('z', .6));
const roof = both(poly('xz', rounded([[.045, -.7], [.055, .28], [.12, .47], [-.45, .44], [-.565, .33], [-.565, -.7]], .04), .04), above('y', .9));
const tailPanel = both(poly('zy', [[-.1, .63], [.86, .67], [.87, .79], [-.1, .785]], .012), below('x', -1.95));
const tailLow = both(poly('zy', [[-.1, .1], [.99, .1], [.90, .42], [.55, .50], [-.1, .50]], .01), below('x', -1.9));
const sill = both(below('y', .215), above('y', -1));
const GAP = .0045;

export function createCar() {
  const car = new THREE.Group();
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xd81e05, metalness: .3, roughness: .42, clearcoat: 1, clearcoatRoughness: .015, side: THREE.DoubleSide }),
    gloss: new THREE.MeshPhysicalMaterial({ color: 0x09090b, roughness: .25, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }),
    matte: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .85, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: .02, metalness: 0, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: .55, envMapIntensity: .5 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: .8 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xd4d6dc, metalness: 1, roughness: .34 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x2b2c31, metalness: .85, roughness: .38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x26262b, metalness: .7, roughness: .4 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 1, roughness: .14 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x1d1a1c, roughness: .62 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xd81e05, roughness: .55 }),
    barrel: new THREE.MeshStandardMaterial({ color: 0x17171a, metalness: .8, roughness: .5, side: THREE.DoubleSide }),
    tan: new THREE.MeshStandardMaterial({ color: 0xb06a3c, roughness: .6 }),
    head: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff1a10, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0xd81e05, toneMapped: false }),
    amber: new THREE.MeshBasicMaterial({ color: 0x3a1c02, toneMapped: false }),
  };
  const paints = [], glasses = [];
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  const body = buildBody(), inner = offsetGeometry(buildBody(100, 44), -.035);
  const skin = (parent, base, mask, mat, side) => {
    const m = new THREE.Mesh(cutGeometry(body === base ? body : base, mask, side), masked(mat, mask, mat === M.paint));
    m.castShadow = mat !== M.glass;
    if (mat === M.paint) paints.push(m.material);
    if (mat === M.glass) { m.renderOrder = 2; glasses.push(m.material); }
    parent.add(m);
    return m;
  };

  // Fixed shell
  const blacks = any(lamps, roof, noseVents, sideVent, tailPanel, tailLow, sill);
  const holes = any(arches, doorCut, windscreen, quarterGlass, deck, bonnet);
  skin(car, body, both(not(holes), not(blacks)), M.paint);
  skin(car, body, both(blacks, not(holes)), M.gloss);
  skin(car, body, grow(windscreen, -GAP), M.glass);
  skin(car, body, grow(quarterGlass, -GAP), M.glass);
  skin(car, inner, both(not(arches), not(grow(doorCut, -.03)), not(grow(windscreen, -.055)), not(grow(quarterGlass, -.012)), not(grow(deck, -.02)), not(grow(bonnet, -.02))), M.matte);

  { // close the tail, where the body surface ends in an open lip
    const pos = [], ix = [], n = 48; for (let i = 0; i <= n; i++) { const p = surface(1, i / n); pos.push(p[0] + .008, p[1], p[2] * .90, p[0] + .008, p[1], -p[2] * .90); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); add(car, g, M.matte).castShadow = false;
  }

  // Dihedral doors
  const doors = [1, -1].map((s) => {
    const pivot = new THREE.Group(), leaf = new THREE.Group();
    pivot.position.set(.78, .78, .84 * s); leaf.position.copy(pivot.position).negate();
    pivot.add(leaf); car.add(pivot);
    const leafMask = grow(doorCut, -GAP);
    skin(leaf, body, both(leafMask, not(sideGlass), not(sill)), M.paint, s);
    skin(leaf, body, both(leafMask, sill), M.gloss, s);
    skin(leaf, body, grow(sideGlass, -.001), M.glass, s);
    skin(leaf, inner, both(grow(doorCut, -.004), not(grow(sideGlass, -.016))), M.leather, s);
    add(leaf, box(.46, .035, .05), M.accent, .12, .60, .845 * s);
    add(leaf, box(.62, .006, .006, .003), M.glow, .08, .632, .868 * s);
    const spk = add(leaf, new THREE.CylinderGeometry(.075, .075, .012, 32).rotateX(Math.PI / 2), M.dark, .42, .42, .838 * s); spk.scale.set(1, 1, 1);
    add(leaf, box(.10, .018, .02, .008), M.gloss, -.41, .735, .945 * s);
    const arm = add(leaf, box(.085, .014, .21, .007), M.gloss, .555, .808, .90 * s); arm.rotation.x = -.22 * s;
    const podGeo = box(.15, .092, .2, .042); { const q = podGeo.attributes.position; for (let i = 0; i < q.count; i++) { const f = sstep(-.075, .075, q.getX(i)); q.setY(i, q.getY(i) * (1 - .5 * f)); q.setZ(i, q.getZ(i) * (1 - .28 * f) - .02 * s * f); } podGeo.computeVertexNormals(); }
    const pod = add(leaf, podGeo, M.paint.clone(), .56, .868, 1.045 * s); paints.push(pod.material); add(leaf, box(.12, .02, .19, .009), M.gloss, .553, .822, 1.045 * s);
    const mir = add(leaf, box(.004, .068, .172, .002), M.chrome, .4835, .868, 1.045 * s);
    return { pivot, s };
  });

  // Bonnet and engine cover
  const lid = (mask, x, y, glassMask) => {
    const pivot = new THREE.Group(), leaf = new THREE.Group();
    pivot.position.set(x, y, 0); leaf.position.set(-x, -y, 0); pivot.add(leaf); car.add(pivot);
    const m = grow(mask, -GAP);
    skin(leaf, body, glassMask ? both(m, not(glassMask)) : m, glassMask ? M.gloss : M.paint);
    if (glassMask) skin(leaf, body, glassMask, M.glass);
    else skin(leaf, inner, grow(mask, -.03), M.matte);
    return { pivot, leaf };
  };
  const front = lid(bonnet, 1.08, .74);
  const rear = lid(deck, -.64, 1.10, deckGlass);
  for (let i = 0; i < 4; i++) { const f = add(rear.leaf, box(.05, .012, .66, .005), M.gloss, -1.0 - i * .19, 1.052 - i * .037, 0); f.rotation.z = .17; }

  // Lights and trim are laid onto the surface
  const hitMesh = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  const onBody = (pts, dir, lift = .004) => pts.map(([x, y, z]) => {
    ray.set(new THREE.Vector3(x, y, z), dir);
    const h = ray.intersectObject(hitMesh)[0];
    return h ? h.point.addScaledVector(dir, -lift) : null;
  }).filter(Boolean);
  // Trim that follows the edge of an opening down into the car, so nothing shows between panel and tub
  const well = (parent, mask, cx, floor, shrink, mat) => {
    const down = new THREE.Vector3(0, -1, 0), pos = [], ix = [], n = 96, rows = 4, rim = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); let lo = 0, hi = 1.4;
      for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; mask.js({ x: cx + c * m, y: 1, z: Math.abs(q * m) }) < .004 ? lo = m : hi = m; }
      const x = cx + c * lo, z = q * lo; ray.set(new THREE.Vector3(x, 3, z), down); const h = ray.intersectObject(hitMesh)[0]; rim.push([x, h ? h.point.y - .005 : .7, z]);
    }
    for (let k = 0; k <= rows; k++) for (const [x, y, z] of rim) { const f = k / rows, g = 1 - (1 - shrink) * Math.min(1, f * 2.5); pos.push(cx + (x - cx) * g, k ? y + (floor - y) * f - .012 : y, z * g); }
    for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const A = k * n + i, B = k * n + (i + 1) % n; ix.push(A, B, A + n, B, B + n, A + n); }
    const o = pos.length / 3; pos.push(cx, floor - .012, 0); for (let i = 0; i < n; i++) ix.push(rows * n + i, rows * n + (i + 1) % n, o);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); add(parent, g, mat).castShadow = false;
  };
  const strip = (pts, mat, r = .008, n = 60) => add(car, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 6), mat);
  const down = new THREE.Vector3(0, -1, 0), fwd = new THREE.Vector3(1, 0, 0);
  const bead = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  const glare = (() => { // a soft bloom around every lamp
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.12, 'rgba(255,255,255,.38)'); g.addColorStop(.4, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c), mk = (color) => new THREE.SpriteMaterial({ map: t, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    return { head: mk(0xfff4e2), tail: mk(0xff2a18) };
  })();
  const flare = (mat, x, y, z, k) => { const q = new THREE.Sprite(mat); q.position.set(x, y, z); q.scale.set(k, k, 1); q.renderOrder = 4; car.add(q); };
  for (const s of [1, -1]) {
    // a blade of light along the lamp's outer edge, and three projectors set into it
    strip(onBody([[2.055, 2, .50 * s], [2.02, 2, .60 * s], [1.96, 2, .69 * s], [1.86, 2, .78 * s], [1.74, 2, .835 * s], [1.61, 2, .872 * s]], down, .006), M.head, .0075, 80);
    for (const [x, z, k] of [[1.945, .615, 1], [1.855, .70, 1], [1.76, .775, .9]]) {
      const [p] = onBody([[x, 2, z * s]], down, 0); if (!p) continue;
      const l = new THREE.Group(); l.position.copy(p); l.lookAt(p.x + 1, p.y + .55, p.z + .18 * s); l.scale.setScalar(k); car.add(l);
      add(l, new THREE.CylinderGeometry(.033, .026, .03, 24).rotateX(Math.PI / 2), M.dark); add(l, new THREE.TorusGeometry(.031, .0045, 8, 28), M.chrome, 0, 0, .015); add(l, new THREE.SphereGeometry(.02, 18, 12), M.head, 0, 0, .008).scale.z = .6;
    }
    flare(glare.head, 1.93, .64, .70 * s, .85);
    strip(onBody([[1.72, 2, .865 * s], [1.64, 2, .885 * s], [1.56, 2, .898 * s]], down), M.amber, .005);
    // tail lamps: one hollow blade each side, joined by a thin line
    const loop = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); loop.push([-4, .712 + Math.sign(q) * Math.abs(q) ** .55 * .036, (.585 + Math.sign(c) * Math.abs(c) ** .3 * .235) * s]); }
    strip(onBody(loop, fwd, .010), M.tail, .0095, 160); strip(onBody([[-4, .712, .40 * s], [-4, .712, .58 * s], [-4, .712, .77 * s]], fwd, .004), M.amber, .006);
    flare(glare.tail, -2.24, .712, .60 * s, .95);
    // slats across the side intake
    const inward = new THREE.Vector3(0, 0, -s);
    for (const [a, b, y] of [[-.62, -.86, .46], [-.66, -.92, .56], [-.72, -.98, .66], [-.76, -1.0, .75]]) strip(onBody([[a - .02, y, 3 * s], [(a + b) / 2, y - .008, 3 * s], [b, y - .02, 3 * s]], inward, .004), M.graphite, .007, 16);
  }
  strip(onBody(Array.from({ length: 13 }, (_, i) => [-4, .712, -.35 + i * .0583]), fwd), M.tail, .006, 40);
  for (const y of [.655, .672, .751, .768]) strip(onBody(Array.from({ length: 21 }, (_, i) => [-4, y, -.30 + i * .03]), fwd, .002), M.dark, .003, 40);
  for (const y of [.20, .228, .256]) strip(onBody(Array.from({ length: 15 }, (_, i) => [4, y, -.35 + i * .05]), new THREE.Vector3(-1, 0, 0), .002), M.dark, .0045, 40);

  // Aero
  const plate = (pts, y, h, mat) => {
    const sh = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
    [...pts].reverse().forEach(([x, z]) => sh.lineTo(x, -z));
    const m = add(car, new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }), mat); m.rotation.x = Math.PI / 2; m.position.y = y; return m;
  };
  plate([...Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI / 2; return [1.76 + .44 * Math.cos(a) ** .82, .915 * Math.sin(a)]; }), [1.76, 0]], .148, .012, M.carbon);
  plate([[.93, 0], [.93, .915], [-.92, .945], [-.92, 0]], .15, .03, M.carbon);
  plate([[-1.75, 0], [-1.75, .8], [-2.12, .76], [-2.16, 0]], .2, .02, M.carbon);
  for (let i = -3; i <= 3; i++) { const f = add(car, box(.36, .13, .014, .004), M.carbon, -1.97, .25, i * .19); f.rotation.z = -.12; }
  const tip = new THREE.MeshStandardMaterial({ color: 0xc9b9a6, metalness: 1, roughness: .22, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const e = add(car, new THREE.LatheGeometry([[.052, -.12], [.060, .07], [.066, .085], [.062, .092], [.055, .08], [.05, -.1]].map(([a, b]) => new THREE.Vector2(a, b)), 36), tip, -2.15, .47, .135 * s); e.rotation.z = Math.PI / 2;
    const k = add(car, new THREE.CircleGeometry(.054, 24), M.matte, -2.14, .47, .135 * s); k.rotation.y = -Math.PI / 2;
    add(car, box(.5, .012, .05, .004), M.carbon, -.62, .155, .955 * s); const fin = add(car, box(.26, .11, .012, .005), M.carbon, -.78, .205, .975 * s); fin.rotation.z = -.2;
  }
  { // ducktail: a lip that grows out of the rear deck
    const pos = [], ix = [], n = 60, sec = 7;
    for (let i = 0; i <= n; i++) {
      const v = i / n * 2 - 1, z = v * .90, fade = 1 - Math.abs(v) ** 5, sweep = .15 * v * v;
      const [a] = onBody([[-1.84 + sweep, 3, z]], down, .002), [m] = onBody([[-2.03 + sweep, 3, z]], down, .002), ay = a ? a.y : .9, my = m ? m.y : ay;
      const te = -2.235 + sweep, h = my + .058 * fade + .004;
      [[-1.84 + sweep, ay], [-2.0 + sweep, my + .012 * fade], [-2.14 + sweep, my + .036 * fade], [te, h], [te - .003, h - .010], [-2.13 + sweep, my - .004], [-1.98 + sweep, my - .012]].forEach(([x, y]) => pos.push(x, y, z));
      if (i < n) for (let q = 0; q < sec; q++) { const A = i * sec + q, B = i * sec + (q + 1) % sec, c = A + sec, d = B + sec; ix.push(A, c, B, B, c, d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = M.paint.clone(); paints.push(m); add(car, g, m);
  }

  { // number plates
    const c = document.createElement('canvas'); c.width = 512; c.height = 116; const x = c.getContext('2d');
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const draw = () => { x.fillStyle = '#f6f4ef'; x.fillRect(0, 0, 512, 116); x.strokeStyle = '#17120f'; x.lineWidth = 6; x.strokeRect(7, 7, 498, 102); x.fillStyle = '#17120f'; x.font = '800 78px "Mona Sans", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('PRAKHAR', 256, 86, 460); tx.needsUpdate = true; };
    draw(); document.fonts?.ready.then(draw);
    const m = new THREE.MeshStandardMaterial({ name: 'plate', map: tx, roughness: .5 });
    const [q] = onBody([[-4, .345, 0]], fwd); if (q) { add(car, box(.014, .1, .43, .004), M.gloss, q.x - .012, .345, 0); const p = add(car, new THREE.PlaneGeometry(.41, .093), m, q.x - .021, .345, 0); p.rotation.y = -Math.PI / 2; }
  }

  // Wheels
  const wheels = [];
  const tyre = (w, r) => { const k = w / 2; return new THREE.LatheGeometry([[.235, -k], [.30, -k - .004], [r - .03, -k + .002], [r - .008, -k + .02], [r, -k + .05], [r, -.032], [r - .007, -.028], [r - .007, -.018], [r, -.014], [r, .014], [r - .007, .018], [r - .007, .028], [r, .032], [r, k - .05], [r - .008, k - .02], [r - .03, k - .002], [r - .034, k + .001], [.316, k + .004], [.312, k + .0065], [.30, k + .0065], [.296, k + .003], [.262, k - .004], [.255, k - .012], [.255, -k]].map(([a, b]) => new THREE.Vector2(a, b)), 72).rotateX(Math.PI / 2); };
  const lathe = (pts, n = 64) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(Math.PI / 2);
  // ten forked spokes, with a bright machined face laid on a dark body
  const fork = (w, r0, r1) => { const q = new THREE.Shape(); q.moveTo(-.017 * w, r0); q.lineTo(-.012 * w, .125); q.lineTo(-.038 * w - .002, r1); q.lineTo(-.020, r1); q.lineTo(0, .152); q.lineTo(.020, r1); q.lineTo(.038 * w + .002, r1); q.lineTo(.012 * w, .125); q.lineTo(.017 * w, r0); return q; };
  const star = (shape, opt, z) => bead(Array.from({ length: 10 }, (_, i) => new THREE.ExtrudeGeometry(shape, opt).rotateX(.075).translate(0, 0, z).rotateZ(i * Math.PI / 5)));
  const spokeDark = star(fork(1, .03, .246), { depth: .024, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 2 }, 0), spokeFace = star(fork(.8, .045, .243), { depth: .002, bevelEnabled: false }, .0305);
  const caliper = (() => { const q = new THREE.Shape(); q.absarc(0, 0, .212, -.62, .62, false); q.absarc(0, 0, .148, .62, -.62, true); return new THREE.ExtrudeGeometry(q, { depth: .05, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 2, curveSegments: 20 }); })();
  const discMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8b8b90'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#5c5c61'; for (let r = 60; r < 128; r += 4) { x.globalAlpha = .25; x.beginPath(); x.arc(128, 128, r, 0, 7); x.arc(128, 128, r - 1.5, 0, 7, true); x.fill('evenodd'); } x.globalAlpha = 1; x.fillStyle = '#141416'; for (let i = 0; i < 36; i++) for (const [r, o] of [[78, 0], [96, .06], [113, .12]]) { x.beginPath(); x.arc(128 + Math.cos(i * .1745 + o) * r, 128 + Math.sin(i * .1745 + o) * r, 2.6, 0, 7); x.fill(); } x.beginPath(); x.arc(128, 128, 50, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ name: 'disc', map: t, metalness: .75, roughness: .42 }); })();
  WX.forEach((x, a) => [1, -1].forEach((s) => {
    const w = a ? .33 : .27, r = a ? .358 : .35, hub = new THREE.Group(), spin = new THREE.Group();
    hub.position.set(x, r, s * (a ? .835 : .825)); hub.rotation.y = s < 0 ? Math.PI : 0; hub.add(spin); car.add(hub);
    add(spin, tyre(w, r), M.rubber);
    add(spin, lathe([[.247, w / 2 - .055], [.247, w / 2 - .014], [.254, w / 2 - .003], [.263, w / 2 - .003], [.263, w / 2 - .02]]), M.rim);
    add(spin, new THREE.CylinderGeometry(.249, .232, w - .02, 48, 1, true).rotateX(Math.PI / 2), M.barrel);
    add(spin, spokeDark, M.graphite, 0, 0, w / 2 - .062); add(spin, spokeFace, M.rim, 0, 0, w / 2 - .062);
    add(spin, lathe([[0, .012], [.026, .012], [.034, .004], [.04, -.03]], 32), M.graphite, 0, 0, w / 2 - .022); add(spin, new THREE.TorusGeometry(.024, .003, 8, 28), M.accent, 0, 0, w / 2 - .010);
    add(spin, new THREE.CircleGeometry(.205, 48), discMat, 0, 0, w / 2 - .125);
    const cal = add(hub, caliper, M.accent, 0, 0, w / 2 - .135); cal.rotation.z = (a ? 0 : Math.PI) + (s < 0 ? Math.PI : 0);
    const liner = add(car, new THREE.CylinderGeometry(a ? .404 : .386, a ? .404 : .386, a ? .32 : .22, 48, 1, true).rotateX(Math.PI / 2), M.matte, x, WY, s * (a ? .78 : .79));
    liner.castShadow = false; for (const g of [liner.geometry]) for (let i = 0, q = g.attributes.position; i < q.count; i++) q.setY(i, Math.max(q.getY(i), -.20));
    const wall = add(car, new THREE.CircleGeometry(a ? .404 : .386, 48), M.matte, x, WY, s * (a ? .63 : .69)); wall.castShadow = false; for (let i = 0, q = wall.geometry.attributes.position; i < q.count; i++) q.setY(i, Math.max(q.getY(i), -.20));
    wheels.push({ hub, spin, s, front: !a, r });
  }));

  /* ---------- cockpit ---------- */
  const cabin = new THREE.Group(); car.add(cabin);
  add(cabin, box(1.7, .04, 1.62), M.leather, .05, .20, 0);
  add(cabin, box(.06, .62, 1.5, .02), M.leather, -.70, .55, 0);
  for (const s of [1, -1]) add(cabin, box(1.3, .16, .1, .03), M.leather, .1, .26, .83 * s);
  // Bucket seats: one closed skin lofted along a spine, with raised bolsters and a quilted middle
  const SP = [[.31, .06, .17, .0, .05], [.30, .125, .20, .02, .06], [.20, .15, .212, .05, .07], [.02, .12, .218, .07, .07], [-.12, .10, .215, .075, .07], [-.19, .17, .215, .085, .065], [-.225, .31, .222, .1, .06], [-.275, .46, .222, .09, .06], [-.32, .58, .17, .04, .055], [-.345, .66, .125, .02, .05], [-.365, .74, .11, .012, .045], [-.375, .775, .08, 0, .03]];
  const spine = new THREE.CatmullRomCurve3(SP.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const ss = THREE.MathUtils.smoothstep, tan3 = new THREE.Vector3(), at3 = new THREE.Vector3();
  const seatPoint = (t, q, front, lift = 0, quilt = false) => {
    const f = t * (SP.length - 1), i = Math.min(SP.length - 2, Math.floor(f)), k = f - i, mixed = (n) => SP[i][n] + (SP[i + 1][n] - SP[i][n]) * (k * k * (3 - 2 * k));
    const w = mixed(2), b = mixed(3), th = mixed(4), e = Math.abs(q);
    spine.getPoint(t, at3); spine.getTangent(t, tan3);
    let h = front ? b * ss(e, .42, .82) - (b + th * .5) * ss(e, .84, 1) ** 2 : -th + th * .5 * ss(e, .7, 1) ** 2;
    if (quilt) h += .009 * Math.abs(Math.sin(t * Math.PI * 17)) ** .5 * (1 - ss(e, .36, .44));
    return [at3.x + tan3.y * (h + lift), at3.y - tan3.x * (h + lift), q * w];
  };
  const loft = (fn, U, V, closed) => {
    const pos = [], ix = [];
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) pos.push(...fn(i / U, j / V));
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, c = a + V + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const twoSided = (m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; };
  M.hide = twoSided(M.leather); M.insert = twoSided(M.accent); M.insert.roughness = .7;
  const shellGeo = loft((t, v) => (v < .5 ? seatPoint(t, v * 4 - 1, true) : seatPoint(t, 3 - v * 4, false)), 48, 56);
  const insertGeo = loft((t, v) => seatPoint(.10 + t * .56, (v - .5) * .84, true, .003, true), 120, 12);
  const beltGeo = [-1, 1].map((k) => loft((t, v) => seatPoint(.36 + t * .37, k * (.27 - t * .06) + (v - .5) * .2, true, .016), 40, 2));
  for (const s of [1, -1]) {
    const seat = new THREE.Group(); seat.position.set(-.12, .26, .37 * s); cabin.add(seat);
    add(seat, shellGeo, M.hide); add(seat, insertGeo, M.insert); beltGeo.forEach((g) => add(seat, g, M.hide));
    add(seat, box(.02, .06, .07, .008), M.chrome, -.165, .185, 0);
    add(seat, box(.42, .05, .05, .01), M.dark, 0, -.02, .13); add(seat, box(.42, .05, .05, .01), M.dark, 0, -.02, -.13);
  }
  // dash
  const dash = new THREE.Shape();
  dash.moveTo(.95, .30); dash.lineTo(.62, .36); dash.quadraticCurveTo(.50, .48, .50, .60); dash.quadraticCurveTo(.50, .70, .60, .715); dash.lineTo(1.08, .705); dash.lineTo(1.08, .60);
  const wrapIn = (z) => .10 * Math.min(1, Math.abs(z) / .75) ** 2.4;
  const dg = new THREE.ExtrudeGeometry(dash, { depth: 1.5, steps: 40, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, curveSegments: 14 }).translate(0, 0, -.75);
  for (let i = 0, p = dg.attributes.position; i < p.count; i++) p.setX(i, p.getX(i) - wrapIn(p.getZ(i)) * (1 - ss(p.getX(i), .6, .95)));
  dg.computeVertexNormals();
  add(cabin, dg, M.leather);
  const across = (y, x = .492) => new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const z = -.73 + i * .0608; return new THREE.Vector3(x - wrapIn(z), y, z); }));
  add(cabin, new THREE.TubeGeometry(across(.592), 60, .011, 8), M.accent); add(cabin, new THREE.TubeGeometry(across(.570, .486), 60, .0035, 6), M.glow);
  { // hood over the instruments
    const arch = (rz, ry, sh, back) => { for (let i = 0; i <= 28; i++) { const a = Math.PI * (back ? 1 - i / 28 : i / 28), c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** .5 * rz, y = Math.abs(s) ** .5 * ry; i || back ? sh.lineTo(x, y) : sh.moveTo(x, y); } };
    const h = new THREE.Shape(); arch(.192, .128, h); arch(.174, .112, h, true);
    add(cabin, new THREE.ExtrudeGeometry(h, { depth: .2, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 3 }).rotateY(Math.PI / 2), M.leather, .425, .70, .37);
  }
  { // rear-view mirror
    add(cabin, box(.02, .055, .22, .012), M.gloss, .30, 1.02, 0); const g = add(cabin, new THREE.PlaneGeometry(.2, .042), M.chrome, .289, 1.02, 0); g.rotation.y = -Math.PI / 2;
    add(cabin, box(.012, .07, .02, .004), M.gloss, .315, 1.06, 0);
  }
  for (const [z, w] of [[.29, .05], [.37, .06], [.46, .05]]) { const p = add(cabin, box(.012, .1, w, .004), M.dark, .72, .33, z); p.rotation.z = -.4; }
  for (const z of [-.62, -.2, .14, .64]) { const v = add(cabin, new THREE.TorusGeometry(.036, .007, 8, 28), M.chrome, .488 - wrapIn(z), .635, z); v.rotation.y = Math.PI / 2; const d = add(cabin, new THREE.CircleGeometry(.034, 24), M.matte, .489 - wrapIn(z), .635, z); d.rotation.y = -Math.PI / 2; }
  const tunnel = add(cabin, box(1.15, .2, .2, .05), M.leather, -.02, .32, 0); tunnel.rotation.z = .06;
  const consoleTop = add(cabin, box(.62, .012, .14, .005), M.gloss, .16, .435, 0); consoleTop.rotation.z = .06;
  const start = add(cabin, new THREE.CylinderGeometry(.027, .029, .02, 32), new THREE.MeshStandardMaterial({ color: 0xe01010, emissive: 0xc00000, emissiveIntensity: .7, roughness: .3 }), .33, .456, 0);
  const ring = add(cabin, new THREE.TorusGeometry(.034, .005, 8, 32), M.chrome, .33, .453, 0); ring.rotation.x = Math.PI / 2;
  add(cabin, box(.1, .035, .035, .015), M.chrome, .06, .455, 0);

  const screen = (w, h, x, y, z, tilt, px) => {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = tilt; cabin.add(g);
    add(g, box(.018, h + .018, w + .018, .008), M.gloss, .011, 0, 0);
    const m = add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.rotation.y = -Math.PI / 2;
    return { c, ctx: c.getContext('2d'), t, group: g };
  };
  const touch = screen(.30, .19, .455, .665, 0, -.12, 768);
  const cluster = screen(.29, .105, .478, .745, .37, -.15, 768);

  const column = new THREE.Group(); column.position.set(.30, .585, .37); column.rotation.z = -.32; cabin.add(column);
  add(column, new THREE.CylinderGeometry(.03, .04, .24, 20).rotateZ(Math.PI / 2), M.dark, .12, 0, 0);
  const steer = new THREE.Group(); column.add(steer);
  const rimShape = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return new THREE.Vector3(0, Math.max(-.118, Math.sin(a) * .155), Math.cos(a) * .172); }), true);
  add(steer, new THREE.TubeGeometry(rimShape, 100, .0145, 10, true), M.leather);
  add(steer, box(.03, .085, .11, .02), M.leather, .004, -.005, 0);
  add(steer, box(.014, .03, .31, .006), M.dark, .01, .005, 0); add(steer, box(.014, .12, .03, .006), M.dark, .01, -.055, 0);
  for (const q of [1, -1]) { add(steer, box(.006, .075, .026, .003), M.dark, .035, .035, .128 * q); for (const y of [.012, -.012]) add(steer, new THREE.CylinderGeometry(.007, .007, .008, 14).rotateZ(Math.PI / 2), q > 0 ? M.accent : M.chrome, -.002, y, .085 * q); }
  add(steer, box(.031, .004, .031, .002), M.accent, 0, .155, 0);

  /* ---------- engine: six cylinders, one per group of skills ---------- */
  const engine = new THREE.Group(); engine.position.set(-1.16, .56, 0); car.add(engine);
  M.bay = new THREE.MeshStandardMaterial({ color: 0x141417, roughness: .6, metalness: .3, side: THREE.DoubleSide });
  well(car, deck, -1.24, .40, .93, M.bay);
  add(engine, box(.84, .2, .34, .04), M.dark, 0, -.02, 0);
  const cylinders = [];
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? -1 : 1, k = Math.floor(i / 2), c = new THREE.Group();
    c.position.set(.27 - k * .27, .10, .17 * s); c.rotation.x = .5 * s; engine.add(c);
    const mat = new THREE.MeshStandardMaterial({ color: 0xd81e05, roughness: .35, metalness: .3, emissive: 0xff5a20, emissiveIntensity: 0 });
    add(c, new THREE.CylinderGeometry(.085, .09, .1, 28), mat);
    for (let q = 0; q < 3; q++) add(c, new THREE.CylinderGeometry(.097, .097, .008, 28), M.rim, 0, -.075 - q * .02, 0);
    const cap = add(c, new THREE.CylinderGeometry(.05, .06, .03, 6), M.chrome, 0, .06, 0);
    const curve = new THREE.CatmullRomCurve3([[c.position.x, .15, .10 * s], [c.position.x, .23, .05 * s], [c.position.x, .20, -.06 * s]].map((p) => new THREE.Vector3(...p)));
    add(engine, new THREE.TubeGeometry(curve, 16, .021, 10), M.chrome);
    const pipe = new THREE.CatmullRomCurve3([[c.position.x, .02, .26 * s], [c.position.x - .02, -.02, .36 * s], [c.position.x - .12, -.07, .38 * s], [-.5, -.07, .3 * s]].map((p) => new THREE.Vector3(...p)));
    add(engine, new THREE.TubeGeometry(pipe, 20, .02, 8), new THREE.MeshStandardMaterial({ color: 0xa3825a, metalness: 1, roughness: .35 }));
    cylinders.push({ group: c, mat, cap, y: c.position.y });
  }
  { // the air box
    add(engine, box(.86, .055, .10, .025), M.carbon, 0, .225, 0); add(engine, box(.80, .008, .012, .003), M.glow, 0, .254, .034); add(engine, box(.80, .008, .012, .003), M.glow, 0, .254, -.034);
    // a strut brace across the bay, and heat shields either side
    const rod = (a, b, r = .012) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = add(engine, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 14), M.rim); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); };
    rod([.43, .27, .42], [.43, .27, -.42]); for (const s of [1, -1]) add(engine, new THREE.CylinderGeometry(.03, .036, .04, 20), M.graphite, .43, .27, .42 * s);
    const shield = new THREE.MeshStandardMaterial({ color: 0xc79a55, metalness: 1, roughness: .38 }); for (const s of [1, -1]) { const p = add(engine, box(.62, .015, .10, .006), shield, -.05, .02, .43 * s); p.rotation.x = .5 * s; }
  }

  /* ---------- front boot ---------- */
  const boot = new THREE.Group(); boot.position.set(1.52, .38, 0); car.add(boot);
  M.lining = new THREE.MeshStandardMaterial({ color: 0x2a2628, roughness: .9, side: THREE.DoubleSide });
  well(car, bonnet, 1.55, .245, .90, M.lining);
  const bag = new THREE.Group(); bag.position.set(-.12, -.04, -.12); bag.rotation.y = .12; boot.add(bag);
  add(bag, box(.42, .15, .5, .035), M.tan); for (const z of [-.14, .14]) add(bag, box(.43, .156, .028, .008), M.leather, 0, 0, z);
  const hd = add(bag, new THREE.TorusGeometry(.05, .009, 8, 20, Math.PI), M.leather, .215, .01, 0); hd.rotation.set(0, Math.PI / 2, 0); hd.rotation.x = Math.PI / 2;
  add(bag, box(.012, .03, .03, .004), M.chrome, .214, .03, -.14); add(bag, box(.012, .03, .03, .004), M.chrome, .214, .03, .14);
  const paper = new THREE.Group(); paper.position.set(-.02, .062, .27); paper.rotation.y = -.25; boot.add(paper);
  const sheet = document.createElement('canvas'); sheet.width = 300; sheet.height = 420;
  { const c = sheet.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 300, 420); c.fillStyle = '#222'; c.font = '700 24px "Mona Sans", sans-serif'; c.fillText('PRAKHAR BHARDWAJ', 26, 50); c.fillStyle = '#999'; for (let i = 0; i < 17; i++) c.fillRect(26, 78 + i * 18, i % 5 ? 248 - (i * 37) % 70 : 110, i % 5 ? 6 : 10); }
  const st = new THREE.CanvasTexture(sheet); st.colorSpace = THREE.SRGBColorSpace;
  add(boot, box(.36, .15, .26, .03), M.dark, -.02, -.045, .27).rotation.y = -.25;
  const pm = add(paper, new THREE.PlaneGeometry(.21, .29), new THREE.MeshStandardMaterial({ name: 'paper', map: st, roughness: .8 })); pm.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - Math.PI);

  let lit = 0;
  const state = { doorR: 0, doorL: 0, bonnet: 0, deck: 0 };
  function pose() {
    for (const { pivot, s } of doors) {
      const o = s > 0 ? state.doorR : state.doorL;
      pivot.rotation.set(.38 * s * o, -.16 * s * o * -1, -1.02 * o, 'YXZ');
    }
    front.pivot.rotation.z = .95 * state.bonnet;
    rear.pivot.rotation.z = -.95 * state.deck;
  }
  pose();
  return {
    doors, front, rear, paints, boot, glare, group: car, M, state, pose, wheels, steer, touch, cluster, cylinders, start, engine, cabin,
    setPaint(hex, accent, flip) { paints.forEach((m) => { m.color.set(hex); m.metalness = flip ? .85 : .3; m.roughness = flip ? .3 : .42; m.iridescence = flip ? 1 : 0; m.iridescenceIOR = 2; m.iridescenceThicknessRange = [180, 520]; }); M.accent.color.set(accent); M.insert.color.set(accent); M.glow.color.set(accent); cylinders.forEach((c) => c.mat.color.set(accent)); },
    setGlare(k) { glare.head.opacity = lit * (.32 + .68 * k); glare.tail.opacity = lit * (.30 + .55 * k); },
    tint(o) { glasses.forEach((m) => { m.opacity = o; }); },
    lights(on) { lit = +on; this.setGlare(0); M.head.color.set(on ? 0xffffff : 0x55585f); M.tail.color.set(on ? 0xff1a10 : 0x5a0a06); },
    blink(on) { M.amber.color.set(on ? 0xffa000 : 0x3a1c02); },
  };
}
