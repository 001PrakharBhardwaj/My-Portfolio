// The car's shape, in code: one smooth body surface, cut into panels by masks.
// Building it takes a couple of seconds, so the site doesn't run this. tools/bake.html runs it once and saves assets/car.bin.
// Axes: +x forward, +y up, +z the car's right side (it is right-hand drive).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- body surface ---------- */
// x, bottom, half width, waist tuck, shoulder y, base z, base y, cant z, cant y, roof y, plan sweep
const ST = [
  [2.27, .385, .82, 0, .395, .57, .395, .36, .395, .395, .40],
  [2.285, .20, .87, 0, .46, .58, .47, .38, .475, .475, .39],
  [2.25, .115, .915, 0, .55, .62, .55, .40, .55, .55, .34],
  [1.98, .11, .95, 0, .69, .66, .65, .40, .60, .60, .20],
  [1.68, .11, .975, 0, .79, .69, .745, .40, .655, .655, .06],
  [1.34, .11, .985, 0, .84, .70, .805, .42, .715, .72, 0],
  [1.0, .11, .975, .01, .825, .72, .80, .50, .785, .80, 0],
  [.66, .11, .955, .04, .785, .765, .795, .60, .90, .945, 0],
  [.26, .11, .945, .06, .765, .785, .81, .60, 1.075, 1.13, 0],
  [-.16, .11, .955, .055, .785, .785, .84, .58, 1.135, 1.19, 0],
  [-.58, .11, .985, .025, .84, .775, .88, .55, 1.10, 1.165, 0],
  [-1.0, .12, 1.01, 0, .905, .74, .905, .50, 1.015, 1.075, 0],
  [-1.4, .13, 1.02, 0, .935, .72, .905, .47, .955, .985, 0],
  [-1.8, .16, 1.005, 0, .925, .70, .90, .46, .915, .925, .03],
  [-2.06, .19, .975, 0, .915, .70, .91, .46, .915, .915, .10],
  [-2.24, .25, .945, 0, .905, .69, .915, .46, .915, .915, .15],
  [-2.27, .30, .93, 0, .84, .68, .85, .46, .85, .85, .15],
  [-2.26, .612, .92, 0, .62, .68, .62, .46, .62, .62, .15],
];
function row(s) {
  const [x, b, w, t, ys, zb, yb, zc, yc, yr, sw] = s;
  const pts = [
    [0, b], [.6 * w, b], [.94 * w, b], [w - t * .3, b + .05],
    [w - t, b + (ys - b) * .36], [w - t * .85, b + (ys - b) * .68], [w, ys - .035], [w * .955, ys + .010],
    [(w * .955 + zb) / 2, (ys + yb) / 2 + .006], [zb, yb], [zc, yc], [zc * .72, yc + (yr - yc) * .78], [zc * .36, yr], [0, yr],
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
// Pressed-in shapes: a hollow along each flank under a sharp crease, two ridges down the bonnet, and flared wheel arches.
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WX = [1.36, -1.36], WY = .355;
function sculpt(p) {
  const [x, y] = p, z = Math.abs(p[2]), sg = Math.sign(p[2]) || 1;
  const along = sstep(-1.0, -.45, x) * sstep(1.05, .2, x), line = .655 - .13 * (x + .5), d = y - line;
  if (z > .6 && along) p[2] -= sg * .032 * along * (d > 0 ? Math.exp(-((d / .022) ** 2)) : Math.exp(-((d / .24) ** 2)));
  if (z > .6) WX.forEach((wx, i) => { const r = Math.hypot(x - wx, y - WY); p[2] += sg * [.014, .017][i] * sstep(.54, .44, r) * sstep(.10, .2, y) * sstep(.80, .62, y); });
  const nose = sstep(.98, 1.2, x) * sstep(2.14, 1.8, x), zc = .50 - .16 * (x - 1.0);
  if (nose && y > .4) p[1] += nose * (.017 * Math.exp(-(((z - zc) / .045) ** 2)) - .010 * Math.exp(-((z / .24) ** 2)));
  return p;
}
function buildBody(U = 160, V = 66) {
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

/* ---------- masks: how far a point is from an outline, negative inside ---------- */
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
const poly = (plane, pts, round = 0) => {
  const [A, B] = plane, n = pts.length;
  return (p) => {
    const px = p[A], py = p[B]; let d = (px - pts[0][0]) ** 2 + (py - pts[0][1]) ** 2, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i, i++) {
      const ex = pts[j][0] - pts[i][0], ey = pts[j][1] - pts[i][1], wx = px - pts[i][0], wy = py - pts[i][1], t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      const a = py >= pts[i][1], b = py < pts[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * Math.sqrt(d) - round;
  };
};
const both = (...a) => (p) => { let d = -9; for (const m of a) d = Math.max(d, m(p)); return d; };
const any = (...a) => (p) => { let d = 9; for (const m of a) d = Math.min(d, m(p)); return d; };
const not = (m) => (p) => -m(p), grow = (m, k) => (p) => m(p) - k;
const above = (axis, k) => (p) => k - p[axis], below = (axis, k) => (p) => p[axis] - k;
const circle = (x, y, r) => (p) => Math.hypot(p.x - x, p.y - y) - r;
const P0 = { x: 0, y: 0, z: 0 }, ask = (mask, x, y, z) => { P0.x = x; P0.y = y; P0.z = Math.abs(z); return mask(P0); };

const mid = (a, b, t = .5) => a.map((x, i) => x + (b[i] - x) * t);
function clip(tri, mask, depth) { // cut one triangle along the mask; it is only split where the outline really passes through
  const d = tri.map((v) => ask(mask, v[0], v[1], v[2]));
  const edge = Math.max(...[0, 1, 2].map((i) => { const a = tri[i], b = tri[(i + 1) % 3]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }));
  const lo = Math.min(...d), hi = Math.max(...d);
  if (lo > edge * .6) return []; if (hi < -edge * .6) return [tri];
  if (depth && edge > .008) {
    const [a, b, c] = tri, ab = mid(a, b), bc = mid(b, c), ca = mid(c, a), four = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]], bits = four.map((t) => clip(t, mask, depth - 1));
    return bits.every((x, i) => x.length === 1 && x[0] === four[i]) ? [tri] : bits.flat(); // untouched after all: keep the one big triangle
  }
  if (hi <= 0) return [tri]; if (lo >= 0) return [];
  const out = [], q = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] <= 0) q.push(tri[i]); if ((d[i] < 0) !== (d[j] < 0) && d[i] !== d[j]) q.push(mid(tri[i], tri[j], d[i] / (d[i] - d[j]))); }
  for (let i = 1; i + 1 < q.length; i++) out.push([q[0], q[i], q[i + 1]]); return out;
}
const soup = (tris) => { const g = new THREE.BufferGeometry(), v = tris.flat(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((a) => a.slice(0, 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.flatMap((a) => a.slice(3, 6)), 3)); return g; };
// The triangles of g inside every one of the masks. Each outline is cut in turn, so even a narrow strip between two of them stays clean.
function cut(g, masks, side = 0) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, v = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)]; let out = [];
  for (let i = 0; i < I.length; i += 3) if (!side || Math.min(P.getZ(I[i]) * side, P.getZ(I[i + 1]) * side, P.getZ(I[i + 2]) * side) > -.001) out.push([v(I[i]), v(I[i + 1]), v(I[i + 2])]);
  for (const m of [masks].flat()) out = out.flatMap((t) => clip(t, m, 1));
  return out;
}
// Real panels are folded over at the edge. This rolls each cut edge round a small radius and turns it down into the car, so it catches the light.
// sink says how far to go at a given point: a plain number, or a direction for openings that lead somewhere.
function hem(tris, mask, sink, R = .003) {
  const key = (v) => `${Math.round(v[0] * 2e4)},${Math.round(v[1] * 2e4)},${Math.round(v[2] * 2e4)}`, edges = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], ka = key(a), kb = key(b); if (ka === kb) continue; const back = `${kb}|${ka}`; if (edges.has(back)) edges.delete(back); else edges.set(`${ka}|${kb}`, [a, b]); }
  const rings = new Map(), lip = [], wall = [], e = .0015;
  const ring = (v) => {
    const k = key(v); if (rings.has(k)) return rings.get(k);
    const [x, y, z, a, b, c] = v, n = new THREE.Vector3(a, b, c).normalize(), m = (i, j, l) => ask(mask, x + i, y + j, z + l);
    const o = new THREE.Vector3(m(e, 0, 0) - m(-e, 0, 0), m(0, e, 0) - m(0, -e, 0), m(0, 0, e) - m(0, 0, -e)); o.addScaledVector(n, -o.dot(n)).normalize();
    const go = sink({ x, y, z: Math.abs(z), s: Math.sign(z) || 1 }), dir = Array.isArray(go) ? new THREE.Vector3(...go) : n.clone().multiplyScalar(-go), p = new THREE.Vector3(x, y, z), at = (q, w) => [q.x, q.y, q.z, w.x, w.y, w.z], rows = [v];
    for (const w of [.79, 1.57]) rows.push(at(p.clone().addScaledVector(o, R * Math.sin(w)).addScaledVector(n, -R * (1 - Math.cos(w))), n.clone().multiplyScalar(Math.cos(w)).addScaledVector(o, Math.sin(w)).normalize()));
    const low = p.clone().addScaledVector(o, R), deep = Array.isArray(go), first = deep ? .012 / dir.length() : 1; rows.push(at(low.clone().addScaledVector(dir, first), o)); if (deep) rows.push(at(low.clone().addScaledVector(dir, 1), o));
    rings.set(k, rows); return rows;
  };
  for (const [a, b] of edges.values()) {
    if (Math.abs(ask(mask, a[0], a[1], a[2])) > .002 || Math.abs(ask(mask, b[0], b[1], b[2])) > .002) continue;
    const A = ring(a), B = ring(b); for (let i = 0; i + 1 < Math.min(A.length, B.length); i++) (i > 0 ? wall : lip).push([B[i], A[i], A[i + 1]], [B[i], A[i + 1], B[i + 1]]);
  }
  return { lip, wall };
}
function offsetGeometry(g, k) {
  const r = g.clone(), P = r.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k);
  return r;
}

/* ---------- where the panels are ---------- */
const arches = any(both(circle(WX[0], WY, .388), above('z', .5)), both(circle(WX[1], WY, .398), above('z', .5)));
const doorCut = both(poly('xy', soften([[.80, .235], [.855, .60], [.725, .81], [.18, 1.095], [-.45, 1.11], [-.60, .90], [-.62, .62], [-.45, .235]], 3, .14), .015), above('z', .40));
const sideGlass = both(poly('xy', soften(rounded([[.70, .825], [.16, 1.055], [-.38, 1.07], [-.55, .905], [-.1, .855]], .02), 2, .10), .02), above('z', .40));
const quarterGlass = both(poly('xy', soften(rounded([[-.655, .925], [-.525, 1.062], [-.74, 1.042], [-1.13, .955]], .014), 2, .14), .014), above('z', .40));
const screenLine = poly('xz', soften([[1.0, -.4], [.99, .3], [.87, .60], [.70, .69], [.19, .51], [.11, .3], [.09, -.4]], 2), .01);
const windscreen = both(screenLine, above('y', .70), not(grow(doorCut, .024))), windscreenClear = both(grow(screenLine, -.034), above('y', .70), not(grow(doorCut, .033)));
const deck = both(poly('xz', rounded([[-.60, -.6], [-.61, .455], [-1.05, .49], [-1.80, .43], [-1.90, .2], [-1.92, -.6]], .13), .13), above('y', .75));
const deckGlass = grow(deck, -.055);
const bonnet = both(poly('xz', soften(rounded([[1.05, -.7], [1.065, .64], [1.62, .655], [1.92, .53], [2.03, .18], [2.04, -.7]], .09), 3, .22), .09), above('y', .4));
const lamps = both(poly('xz', soften(rounded([[2.06, .545], [2.0, .71], [1.84, .845], [1.55, .905], [1.60, .855], [1.79, .735], [1.93, .575]], .010), 2, .16), .012), above('y', .45));
const nostril = both(poly('xz', rounded([[1.86, .12], [1.84, .36], [1.66, .44], [1.72, .12]], .03), .03), above('y', .4));
const grille = both(poly('zy', rounded([[-.6, .160], [.44, .160], [.52, .33], [-.6, .355]], .02), .02), above('x', 1.6));
const sideDuct = both(poly('zy', rounded([[.56, .165], [.84, .185], [.875, .41], [.67, .35]], .02), .02), above('x', 1.5));
const sideVent = both(poly('xy', soften(rounded([[-.67, .60], [-.75, .81], [-1.0, .845], [-.90, .62], [-.71, .35], [-.61, .35]], .02), 2, .12), .02), above('z', .6));
const roof = both(poly('xz', rounded([[.045, -.7], [.055, .28], [.12, .47], [-.45, .44], [-.565, .33], [-.565, -.7]], .04), .04), above('y', .9));
const tailPanel = both(poly('zy', rounded([[-.6, .665], [.80, .69], [.845, .80], [-.6, .805]], .018), .018), below('x', -1.9));
const tailLow = both(poly('zy', rounded([[-.9, .0], [.99, .0], [.93, .40], [.62, .45], [.46, .50], [-.9, .50]], .02), .02), below('x', -1.85));
const sill = both(below('y', .20), above('y', -1));
const recess = any(lamps, grille, sideDuct, sideVent, tailPanel);
// how far, and which way, each opening goes in
const INTO = [[lamps, (s) => [-.03, -.040, -.015 * s]], [grille, () => [-.13, 0, 0]], [sideDuct, (s) => [-.14, .01, -.03 * s]], [sideVent, (s) => [-.07, 0, -.085 * s]], [tailPanel, () => [.05, 0, 0]], [nostril, () => [-.05, -.045, 0]]];
const sink = (p) => { for (const [m, go] of INTO) if (Math.abs(m(p)) < .004) return go(p.s); return Math.abs(arches(p)) < .01 ? [0, 0, -.06 * p.s] : .018; };
const GAP = .006;

export function createCar() {
  const car = new THREE.Group();
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xd81e05, metalness: .3, roughness: .42, clearcoat: 1, clearcoatRoughness: .015, side: THREE.DoubleSide }),
    gloss: new THREE.MeshPhysicalMaterial({ color: 0x09090b, roughness: .25, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }),
    matte: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .85, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ color: 0x060607, roughness: .45, side: THREE.DoubleSide }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x20242a, roughness: .02, metalness: 0, transparent: true, opacity: .10, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    mesh: new THREE.MeshStandardMaterial({ name: 'mesh', color: 0xffffff, map: new THREE.Texture(), metalness: .4, roughness: .5, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: .02, metalness: 0, transparent: true, opacity: .42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: .55, envMapIntensity: .5 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: .8 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xd4d6dc, metalness: 1, roughness: .34 }),
    forged: new THREE.MeshStandardMaterial({ color: 0xb4b7bd, metalness: 1, roughness: .27 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x3a3c41, metalness: .9, roughness: .34 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x26262b, metalness: .7, roughness: .4 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 1, roughness: .14 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x1d1a1c, roughness: .62 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xd81e05, roughness: .55 }),
    barrel: new THREE.MeshStandardMaterial({ color: 0x17171a, metalness: .8, roughness: .5, side: THREE.DoubleSide }),
    tan: new THREE.MeshStandardMaterial({ color: 0xb06a3c, roughness: .6 }),
    ball: new THREE.MeshPhysicalMaterial({ color: 0x4a5058, metalness: .6, roughness: .06, clearcoat: 1 }),
    head: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff1a10, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ color: 0xd81e05, toneMapped: false }),
    amber: new THREE.MeshBasicMaterial({ color: 0x3a1c02, toneMapped: false }),
  };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  const body = buildBody(), inner = offsetGeometry(buildBody(80, 32), -.035);
  const lay = (parent, tris, mat, shadow = true) => { if (!tris.length) return; const m = add(parent, soup(tris), mat); m.castShadow = shadow; m.userData.skin = true; return m; };
  const skin = (parent, base, mask, mat, side) => {
    const tris = cut(base, mask, side), m = lay(parent, tris, mat, mat !== M.glass && mat !== M.lens); if (mat === M.glass || mat === M.lens) m.renderOrder = 2;
    if (base === body && (mat === M.paint || mat === M.gloss)) { const { lip, wall } = hem(tris, both(...[mask].flat()), sink); lay(parent, lip, mat, false); lay(parent, wall, M.gloss, false); }
    return m;
  };
  // The back of an opening: the same piece of bodywork, moved inwards.
  const floor = (parent, mask, mat) => { const go = INTO.find(([m]) => m === mask)[1]; for (const s of [1, -1]) { const [x, y, z] = go(s), t = cut(body, grow(mask, .004), s).map((q) => q.map((v) => [v[0] + x, v[1] + y, v[2] + z, v[3], v[4], v[5]])), m = lay(parent, t, mat, false);
    if (mat === M.mesh) { const P = m.geometry.attributes.position, uv = []; for (let i = 0; i < P.count; i++) uv.push((mask === sideVent ? P.getX(i) : P.getZ(i)) / .042, P.getY(i) / .0364); m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); } } };
  const glaze = (parent, mask, edge, side, rim, clear = grow(mask, -edge - rim)) => { skin(parent, body, clear, M.glass, side); lay(parent, cut(body, [grow(mask, -edge), not(clear)], side), M.trim); }; // windows have a printed black border

  // Fixed shell
  const blacks = [roof, tailLow, sill];
  const holes = [arches, doorCut, windscreen, quarterGlass, deck, bonnet, lamps, grille, sideDuct, sideVent, tailPanel];
  skin(car, body, [...holes, ...blacks].map(not), M.paint);
  skin(car, body, [any(...blacks), ...holes.map(not)], M.gloss);
  glaze(car, windscreen, .004, 0, 0, windscreenClear); glaze(car, quarterGlass, .004, 0, .012);
  skin(car, inner, [arches, grow(recess, .015), grow(doorCut, -.03), grow(windscreen, -.055), grow(quarterGlass, -.02), grow(deck, -.02), grow(bonnet, -.02)].map(not), M.matte);
  floor(car, lamps, M.gloss); floor(car, grille, M.mesh); floor(car, sideDuct, M.mesh); floor(car, sideVent, M.mesh); floor(car, tailPanel, M.mesh);
  skin(car, body, grow(lamps, -.003), M.lens);

  // Dihedral doors
  const doors = [1, -1].map((s) => {
    const pivot = new THREE.Group(), leaf = new THREE.Group();
    pivot.position.set(.78, .78, .84 * s); leaf.position.copy(pivot.position).negate();
    pivot.add(leaf); car.add(pivot);
    const leafMask = grow(doorCut, -GAP);
    skin(leaf, body, [leafMask, not(sideGlass), not(sill)], M.paint, s);
    skin(leaf, body, [leafMask, sill], M.gloss, s);
    glaze(leaf, sideGlass, .001, s, .014);
    skin(leaf, inner, [grow(doorCut, -.004), not(grow(sideGlass, -.016))], M.leather, s);
    add(leaf, box(.46, .035, .05), M.accent, .12, .60, .845 * s);
    add(leaf, box(.62, .006, .006, .003), M.glow, .08, .632, .868 * s);
    const spk = add(leaf, new THREE.CylinderGeometry(.075, .075, .012, 32).rotateX(Math.PI / 2), M.dark, .42, .42, .838 * s); spk.scale.set(1, 1, 1);
    add(leaf, box(.11, .012, .012, .005), M.gloss, -.41, .80, .955 * s);
    // mirror: a smooth pod on a slim arm, cut flat where the glass sits
    const pod = new THREE.SphereGeometry(1, 40, 28), q = pod.attributes.position; for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], sq = (k) => Math.sign(k) * Math.abs(k) ** .72; q.setXYZ(i, x < 0 ? Math.max(-.028, x * .09) : x * .085, sq(y) * .045 * (1 - .12 * z * s), sq(z) * .105 - (x > 0 ? .03 * x * s : 0)); } pod.computeVertexNormals();
    const P = [.585, .895, 1.045 * s], put = (g, m, x = 0, y = 0, z = 0) => { const o = add(leaf, g, m, P[0] + x, P[1] + y, P[2] + z); o.rotation.y = .10 * s; return o; };
    put(pod, M.paint); put(box(.09, .012, .17, .006), M.gloss, .004, -.040, 0); const mir = put(new THREE.CircleGeometry(1, 40).rotateY(-Math.PI / 2), M.chrome, -.0292, 0, -.003 * s); mir.scale.set(1, .036, .088);
    const arm = [[.60, .815, .865 * s], [.60, .838, .92 * s], [.592, .852, .985 * s], [.587, .858, 1.03 * s]].map((v) => new THREE.Vector3(...v)), ag = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 20, .011, 10); add(leaf, ag, M.gloss);
    return { pivot, s };
  });

  // Bonnet and engine cover
  const lid = (mask, x, y, glassMask) => {
    const pivot = new THREE.Group(), leaf = new THREE.Group();
    pivot.position.set(x, y, 0); leaf.position.set(-x, -y, 0); pivot.add(leaf); car.add(pivot);
    const m = grow(mask, -GAP);
    if (glassMask) { skin(leaf, body, [m, not(glassMask)], M.gloss); skin(leaf, body, glassMask, M.glass); }
    else { skin(leaf, body, [m, not(nostril)], M.paint); floor(leaf, nostril, M.mesh); skin(leaf, inner, [grow(mask, -.03), not(grow(nostril, .015))], M.matte); }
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
      for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; mask({ x: cx + c * m, y: 1, z: Math.abs(q * m) }) < .004 ? lo = m : hi = m; }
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
    // inside each headlamp: a blade of light along the outer edge, and two lenses in dark housings
    strip(onBody([[2.035, 2, .575 * s], [1.985, 2, .678 * s], [1.91, 2, .752 * s], [1.82, 2, .815 * s], [1.72, 2, .850 * s], [1.61, 2, .876 * s]], down, -.010), M.head, .0085, 90);
    for (const [x, z, k] of [[1.955, .632, 1], [1.865, .728, .95]]) {
      const [p] = onBody([[x, 2, z * s]], down, -.034); if (!p) continue;
      const l = new THREE.Group(); l.position.copy(p); l.lookAt(p.x + 1, p.y + .22, p.z + .16 * s); l.scale.setScalar(k); car.add(l);
      add(l, new THREE.CylinderGeometry(.034, .030, .05, 32, 1, true).rotateX(Math.PI / 2), M.barrel); add(l, new THREE.TorusGeometry(.0335, .0028, 10, 40), M.chrome, 0, 0, .025); add(l, new THREE.SphereGeometry(.029, 28, 16), M.ball, 0, 0, .004).scale.z = .6; add(l, new THREE.SphereGeometry(.013, 18, 12), M.head, 0, 0, .016).scale.z = .5;
    }
    flare(glare.head, 2.10, .605, .65 * s, .9); flare(glare.head, 2.03, .645, .76 * s, .7);
    strip(onBody([[1.79, 2, .775 * s], [1.70, 2, .822 * s], [1.62, 2, .857 * s]], down, -.03), M.amber, .004);
    // tail lamps: a thin blade across the car that turns down at each end, and a brighter block inside the turn
    const end = []; for (let i = 0; i <= 10; i++) end.push([-4, .772, (.40 + i * .034) * s]); for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; end.push([-4, .772 - .028 * (1 - Math.cos(a)), (.74 + .045 * Math.sin(a)) * s]); } end.push([-4, .715, .775 * s]);
    strip(onBody(end, fwd, -.012), M.tail, .0065, 120);
    for (const y of [.738, .716]) strip(onBody([.52, .58, .64, .70, .745].map((z) => [-4, y, z * s]), fwd, -.026), M.tail, .0045, 30);
    flare(glare.tail, -2.33, .755, .64 * s, .95);
    // one blade dividing the side intake
    strip(onBody([[-.64, .47, 3 * s], [-.75, .485, 3 * s], [-.86, .51, 3 * s]], new THREE.Vector3(0, 0, -s), -.02), M.gloss, .010, 24);
    // wiper
    strip(onBody([[.93, 3, (s > 0 ? .50 : -.10)], [.90, 3, (s > 0 ? .30 : -.28)], [.865, 3, (s > 0 ? .08 : -.48)]], down, .008), M.rubber, .0055, 40);
  }
  strip(onBody(Array.from({ length: 15 }, (_, i) => [-4, .772, -.42 + i * .06]), fwd, -.012), M.tail, .0045, 60);
  { // fuel flap: a fine round line on the haunch
    const pts = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2; return [-1.13 + Math.cos(a) * .062, .86 + Math.sin(a) * .05, 3]; }); strip(onBody(pts, new THREE.Vector3(0, 0, -1), .0002), M.matte, .0022, 80);
  }

  // Aero
  const plate = (pts, y, h, mat) => {
    const sh = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
    [...pts].reverse().forEach(([x, z]) => sh.lineTo(x, -z));
    const m = add(car, new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }), mat); m.rotation.x = Math.PI / 2; m.position.y = y; return m;
  };
  plate([...Array.from({ length: 21 }, (_, i) => { const z = i / 20 * .90; return [2.285 - .40 * (z / .86) ** 2, z]; }), [1.72, .93], [1.72, 0]], .122, .012, M.carbon); // splitter
  plate([[.93, 0], [.93, .962], [-.90, .985], [-.90, 0]], .128, .022, M.carbon);
  const blade = (pts, t, z) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); add(car, new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), M.carbon, 0, 0, z - t / 2); };
  for (const z of [-.66, -.42, -.2, .2, .42, .66]) blade([[-1.72, .12], [-2.17 + .1 * z * z, .165], [-2.215 + .12 * z * z, .275], [-1.72, .18]], .012, z); // diffuser
  const tip = new THREE.MeshStandardMaterial({ color: 0xc9b9a6, metalness: 1, roughness: .22, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const e = add(car, new THREE.LatheGeometry([[.050, -.12], [.058, .05], [.0615, .066], [.0605, .072], [.057, .073], [.053, .066], [.048, -.1]].map(([a, b]) => new THREE.Vector2(a, b)), 48), tip, -2.19, .385, .15 * s); e.rotation.z = Math.PI / 2; e.scale.z = 1.25;
    const k = add(car, new THREE.CircleGeometry(.051, 32), M.matte, -2.17, .385, .15 * s); k.rotation.y = -Math.PI / 2; k.scale.x = 1.25;
  }
  { // ducktail: a lip that grows out of the rear deck
    const pos = [], ix = [], n = 60, sec = 7;
    for (let i = 0; i <= n; i++) {
      const v = i / n * 2 - 1, z = v * .87, fade = 1 - Math.abs(v) ** 5, sweep = .15 * v * v;
      const [a] = onBody([[-1.84 + sweep, 3, z]], down, .002), [m] = onBody([[-2.03 + sweep, 3, z]], down, .002), ay = a ? a.y : .9, my = m ? m.y : ay;
      const te = -2.235 + sweep, h = my + .066 * fade - .008;
      [[-1.84 + sweep, ay - .006], [-2.0 + sweep, my + .018 * fade - .007], [-2.14 + sweep, my + .043 * fade - .008], [te, h], [te - .003, h - .010], [-2.13 + sweep, my - .004], [-1.98 + sweep, my - .012]].forEach(([x, y]) => pos.push(x, y, z));
      if (i < n) for (let q = 0; q < sec; q++) { const A = i * sec + q, B = i * sec + (q + 1) % sec, c = A + sec, d = B + sec; ix.push(A, c, B, B, c, d); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    add(car, g, M.paint);
  }

  { // number plates
    const c = document.createElement('canvas'); c.width = 512; c.height = 116; const x = c.getContext('2d');
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const draw = () => { x.fillStyle = '#f6f4ef'; x.fillRect(0, 0, 512, 116); x.strokeStyle = '#17120f'; x.lineWidth = 6; x.strokeRect(7, 7, 498, 102); x.fillStyle = '#17120f'; x.font = '800 78px "Mona Sans", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('PRAKHAR', 256, 86, 460); tx.needsUpdate = true; };
    draw(); document.fonts?.ready.then(draw);
    const m = new THREE.MeshStandardMaterial({ name: 'plate', map: tx, roughness: .5 });
    const [q] = onBody([[-4, .585, 0]], fwd); if (q) { add(car, box(.014, .1, .43, .004), M.gloss, q.x - .006, .585, 0); const p = add(car, new THREE.PlaneGeometry(.41, .093), m, q.x - .0145, .585, 0); p.rotation.y = -Math.PI / 2; }
  }

  // Wheels
  const wheels = [];
  const tyre = (w, r) => { const k = w / 2; return new THREE.LatheGeometry([[.235, -k], [.30, -k - .004], [r - .03, -k + .002], [r - .008, -k + .02], [r, -k + .05], [r, -.032], [r - .007, -.028], [r - .007, -.018], [r, -.014], [r, .014], [r - .007, .018], [r - .007, .028], [r, .032], [r, k - .05], [r - .008, k - .02], [r - .03, k - .002], [r - .034, k + .001], [.316, k + .004], [.312, k + .0065], [.30, k + .0065], [.296, k + .003], [.262, k - .004], [.255, k - .012], [.255, -k]].map(([a, b]) => new THREE.Vector2(a, b)), 72).rotateX(Math.PI / 2); };
  const lathe = (pts, n = 64) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(Math.PI / 2);
  // Five pairs of spokes that dish inwards to the hub. The faces are flat and the edges bevelled, like a forged and machined wheel.
  const arm = (path, side) => { // path: across, out, depth, half width, thickness
    const face = [], rest = [], sec = path.map(([t, r, z, w, h]) => [[-w, z - h], [-w, z - .007], [-w + .0045, z], [w - .0045, z], [w, z - .007], [w, z - h]].map(([a, b]) => [t * side + a, r, b]));
    for (let i = 0; i + 1 < sec.length; i++) for (let k = 0; k < 6; k++) { const a = sec[i][k], b = sec[i][(k + 1) % 6], c = sec[i + 1][k], d = sec[i + 1][(k + 1) % 6]; (k === 2 ? face : rest).push(a, b, d, a, d, c); }
    return [face, rest].map((v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); return g; });
  };
  const curve = Array.from({ length: 10 }, (_, i) => { const u = i / 9; return [.022 + .046 * u ** 1.4, .040 + .210 * u, -.034 + .036 * Math.sin(u * 1.45) + .004 * u, .0165 - .003 * u + .007 * u ** 5, .036 - .012 * u]; });
  const pairs = [1, -1].map((k) => arm(curve, k)), around = (k) => bead(Array.from({ length: 5 }, (_, i) => pairs.map((p) => p[k].clone().rotateZ(i * Math.PI * .4))).flat());
  const spokeFace = around(0), spokeDark = around(1);
  const caliper = (() => { const q = new THREE.Shape(); q.absarc(0, 0, .212, -.62, .62, false); q.absarc(0, 0, .148, .62, -.62, true); return new THREE.ExtrudeGeometry(q, { depth: .05, bevelEnabled: true, bevelSize: .006, bevelThickness: .008, bevelSegments: 2, curveSegments: 20 }); })();
  const discMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8b8b90'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#5c5c61'; for (let r = 60; r < 128; r += 4) { x.globalAlpha = .25; x.beginPath(); x.arc(128, 128, r, 0, 7); x.arc(128, 128, r - 1.5, 0, 7, true); x.fill('evenodd'); } x.globalAlpha = 1; x.fillStyle = '#141416'; for (let i = 0; i < 36; i++) for (const [r, o] of [[78, 0], [96, .06], [113, .12]]) { x.beginPath(); x.arc(128 + Math.cos(i * .1745 + o) * r, 128 + Math.sin(i * .1745 + o) * r, 2.6, 0, 7); x.fill(); } x.beginPath(); x.arc(128, 128, 50, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ name: 'disc', map: t, metalness: .75, roughness: .42 }); })();
  WX.forEach((x, a) => [1, -1].forEach((s) => {
    const w = a ? .33 : .27, r = a ? .358 : .35, hub = new THREE.Group(), spin = new THREE.Group();
    hub.position.set(x, r, s * (a ? .835 : .825)); hub.rotation.y = s < 0 ? Math.PI : 0; hub.add(spin); car.add(hub);
    add(spin, tyre(w, r), M.rubber);
    add(spin, lathe([[.244, w / 2 - .075], [.245, w / 2 - .016], [.248, w / 2 - .010]]), M.graphite); add(spin, lathe([[.248, w / 2 - .010], [.2515, w / 2 - .005], [.259, w / 2 - .003], [.263, w / 2 - .006], [.263, w / 2 - .02]]), M.rim); // only the outer lip is bright
    add(spin, new THREE.CylinderGeometry(.249, .232, w - .02, 48, 1, true).rotateX(Math.PI / 2), M.barrel);
    add(spin, spokeDark, M.graphite, 0, 0, w / 2 - .020); add(spin, spokeFace, M.forged, 0, 0, w / 2 - .020);
    add(spin, lathe([[0, -.030], [.050, -.032], [.058, -.040], [.060, -.07]], 40), M.graphite, 0, 0, w / 2 - .020); add(spin, lathe([[0, .0135], [.020, .0135], [.026, .009], [.030, -.004]], 40), M.forged, 0, 0, w / 2 - .038); add(spin, lathe([[0, .0150], [.011, .0150], [.014, .0140], [.0145, .004]], 32), M.accent, 0, 0, w / 2 - .038);
    add(spin, new THREE.CircleGeometry(.212, 64), discMat, 0, 0, w / 2 - .125);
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
  const V = (a) => new THREE.Vector3(...a), hose = (pts, r, mat, n = 24, k = 12) => add(engine, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, k), mat);
  const rod = (a, b, r = .012, mat = M.forged) => { const A = V(a), B = V(b), m = add(engine, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 16), mat); m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); };
  const bolt = (parent, x, y, z) => add(parent, new THREE.CylinderGeometry(.0075, .0075, .007, 6), M.chrome, x, y, z);
  const cast = M.cast = new THREE.MeshStandardMaterial({ color: 0x6f7277, metalness: .8, roughness: .52 });
  add(engine, box(.86, .22, .34, .03), cast, 0, -.05, 0); add(engine, box(.94, .05, .78, .02), M.matte, 0, -.145, 0);
  const cylinders = [];
  for (const s of [1, -1]) { // one bank each side: cast head, wrinkle-red cover in three parts, a coil over each cylinder
    const bank = new THREE.Group(); bank.position.set(0, .105, .205 * s); bank.rotation.x = .52 * s; engine.add(bank);
    add(bank, box(.84, .09, .20, .015), cast, 0, -.055, 0); add(bank, box(.85, .012, .195, .004), M.matte, 0, -.006, 0);
    for (let k = 0; k < 3; k++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xd81e05, roughness: .62, metalness: .15, emissive: 0xff5a20, emissiveIntensity: 0 }), x = .272 - k * .272;
      const sh = new THREE.Shape(); sh.moveTo(-.088, 0); sh.lineTo(-.084, .030); sh.quadraticCurveTo(-.080, .046, -.062, .048); sh.lineTo(.062, .048); sh.quadraticCurveTo(.080, .046, .084, .030); sh.lineTo(.088, 0);
      add(bank, new THREE.ExtrudeGeometry(sh, { depth: .258, bevelEnabled: true, bevelSize: .003, bevelThickness: .004, bevelSegments: 2, curveSegments: 6 }).rotateY(Math.PI / 2).translate(-.129, 0, 0), mat, x, 0, 0);
      for (const z of [-.052, -.040, .040, .052]) add(bank, box(.215, .005, .005, .002), mat, x, .050, z); // cast ribs
      add(bank, box(.085, .020, .050, .006), M.matte, x, .058, 0); add(bank, box(.030, .016, .022, .004), M.matte, x + .052, .057, 0); for (const q of [-.034, .034]) bolt(bank, x + q, .070, .015);
      for (const q of [-.118, .118]) for (const z of [-.071, .071]) bolt(bank, x + q, .046, z);
      cylinders[k * 2 + (s < 0 ? 1 : 0)] = { mat };
      const X = x; hose([[X, .245, .070 * s], [X, .232, .115 * s], [X, .175, .135 * s], [X, .125, .118 * s]], .024, cast, 18, 14); add(engine, new THREE.TorusGeometry(.026, .004, 8, 24), M.chrome, X, .226, .118 * s).rotation.x = Math.PI / 2 - .7 * s; // intake runner and its clamp
      hose([[X, .03, .30 * s], [X - .02, .00, .365 * s], [X - .12, -.05, .385 * s], [-.52, -.06, .33 * s]], .021, M.header = M.header || new THREE.MeshStandardMaterial({ color: 0x8f7355, metalness: 1, roughness: .38 }), 20, 12);
    }
    hose([[.40, .175, .245 * s], [.20, .180, .252 * s], [-.10, .178, .250 * s], [-.38, .172, .240 * s], [-.47, .10, .22 * s]], .007, M.rubber, 40, 8); // wiring
    hose([[.42, .23, .05 * s], [.50, .24, .12 * s], [.50, .22, .26 * s], [.42, .18, .38 * s], [.30, .14, .43 * s]], .034, M.rubber, 30, 16); add(engine, new THREE.CylinderGeometry(.052, .052, .15, 28).rotateZ(Math.PI / 2), M.carbon, .22, .13, .43 * s); // air filters
    const shield = new THREE.MeshStandardMaterial({ color: 0x9a8f80, metalness: 1, roughness: .42 }), p = add(engine, box(.46, .008, .10, .003), shield, -.22, .03, .425 * s); p.rotation.x = .55 * s;
    rod([.47, .30, .44 * s], [-.46, .285, .07 * s], .011); add(engine, new THREE.CylinderGeometry(.028, .034, .03, 24), M.graphite, .47, .29, .44 * s); bolt(engine, .47, .309, .44 * s);
  }
  // the intake plenum between the banks, in carbon with a machined rail each side
  const pl = new THREE.Shape(); pl.moveTo(-.078, 0); pl.quadraticCurveTo(-.082, .062, -.045, .066); pl.lineTo(.045, .066); pl.quadraticCurveTo(.082, .062, .078, 0); pl.lineTo(-.078, 0);
  add(engine, new THREE.ExtrudeGeometry(pl, { depth: .80, bevelEnabled: true, bevelSize: .006, bevelThickness: .010, bevelSegments: 3, curveSegments: 12 }).rotateY(Math.PI / 2).translate(-.40, 0, 0), M.carbon, 0, .205, 0);
  for (let i = 0; i < 7; i++) add(engine, box(.66, .005, .006, .002), M.graphite, 0, .272, -.033 + i * .011);
  for (const s of [1, -1]) { add(engine, box(.80, .010, .012, .003), M.forged, 0, .215, .081 * s); for (let i = 0; i < 6; i++) bolt(engine, -.35 + i * .14, .224, .081 * s); }
  rod([.47, .30, .44], [.47, .30, -.44], .013); rod([-.46, .285, .09], [-.46, .285, -.09], .013);
  { const tank = add(engine, box(.13, .11, .12, .025), new THREE.MeshStandardMaterial({ color: 0xb9bab2, roughness: .45 }), -.50, .11, -.35); add(engine, new THREE.CylinderGeometry(.024, .024, .022, 20), M.matte, -.50, .175, -.35); tank.rotation.y = .1; }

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
    doors, front, rear, boot, glare, group: car, M, state, pose, wheels, steer, touch, cluster, cylinders, start, engine, cabin,
  };
}
