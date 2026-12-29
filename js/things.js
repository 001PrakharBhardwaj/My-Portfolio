// Shapes used many times along the road: trees, hills, clouds and other people's cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; };
const join = (list) => mergeGeometries(list.map(flat));
const wob = (x, y, z) => Math.sin(x * 5.1 + y * 3.3) * .5 + Math.sin(y * 6.7 - z * 4.1) * .3 + Math.sin(z * 7.9 + x * 2.7) * .2;

/* ---------- trees: one unit tall, lit from above, dark underneath ---------- */
function leafy(list, bottom, top, round) {
  const g = join(list), P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3), v = new THREE.Vector3(), mid = (bottom + top) / 2;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const t = Math.min(1, Math.max(0, (v.y - bottom) / (top - bottom))), k = .50 + .62 * t + .08 * wob(v.x * 3, v.y * 3, v.z * 3); C.set([k * 1.02, k, k * .94], i * 3);
    if (round) { v.set(v.x, (v.y - mid) * .8 + .05, v.z).normalize().lerp(new THREE.Vector3().fromBufferAttribute(N, i), .45).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g;
}
const puffy = (x, y, z, r, sy = 1, detail = 2) => { const g = new THREE.IcosahedronGeometry(r, detail), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 + .10 * wob(a / r + x * 9, b / r + y * 5, c / r + z * 7); P.setXYZ(i, a * k + x, b * k * sy + y, c * k + z); } return g; };
export const trees = {
  broad: () => leafy([puffy(0, .66, 0, .30, .95), puffy(.22, .56, .08, .20, 1, 1), puffy(-.21, .58, .10, .21, 1, 1), puffy(.02, .54, -.22, .20, 1, 1), puffy(-.05, .83, -.02, .19, 1, 1), puffy(.12, .76, .12, .17, 1, 1)], .34, 1, true),
  poplar: () => leafy([puffy(0, .54, 0, .17, 2.6), puffy(.05, .34, .04, .14, 1.5, 1), puffy(-.04, .72, -.03, .11, 2, 1)], .1, 1, true),
  fir: () => leafy(Array.from({ length: 5 }, (_, i) => { const r = .30 - i * .052, g = new THREE.ConeGeometry(r, .32 - i * .022, 11, 1, true).translate(0, .28 + i * .162, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) < .13 + i * .173) { const a = Math.atan2(P.getZ(k), P.getX(k)), f = 1 + .13 * Math.sin(a * 5 + i * 2); P.setXYZ(k, P.getX(k) * f, P.getY(k) - .03 * f, P.getZ(k) * f); } return g; }), .1, 1, false),
};

/* ---------- a hill: a round-shouldered bump, never quite symmetrical ---------- */
export function hill(seed) {
  const pos = [], ix = [], R = 14, A = 40;
  for (let r = 0; r <= R; r++) for (let a = 0; a < A; a++) {
    const q = r / R, t = a / A * Math.PI * 2, x = Math.cos(t) * q, z = Math.sin(t) * q;
    pos.push(x, (Math.cos(q * Math.PI) * .5 + .5) * (1 + .20 * Math.sin(x * 4 + seed) + .16 * Math.sin(z * 5 - seed * 2) + .07 * Math.sin((x - z) * 11 + seed)), z);
    if (r < R) { const p = r * A + a, n = r * A + (a + 1) % A; ix.push(p, n, p + A, n, n + A, p + A); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/* ---------- a ring of mountains on the horizon ---------- */
export function ridge(radius, low, high, seed) {
  const pos = [], ix = [], n = 220, rows = 5;
  const h = (t) => { let v = 0, a = 1, f = 3; for (let o = 0; o < 5; o++) { v += a * (1 - Math.abs(Math.sin(t * f + seed * (o + 1)))); a *= .5; f = f * 2 + 1; } return low + (high - low) * Math.min(1, Math.max(0, (v - .55) / 1.1)); };
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, top = h(t); for (let r = 0; r <= rows; r++) { const q = r / rows, k = radius + (r % 2 ? 9 : -9) * (1 - q) * Math.sin(i * 1.7 + r) - (1 - q) * 70; pos.push(Math.cos(t) * k, top * q ** 1.25 - 3, Math.sin(t) * k); if (i < n && r < rows) { const a = i * (rows + 1) + r, b = a + rows + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
export function cloudTexture(rnd) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const blob = (X, Y, r, col, a) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.55, `rgba(${col},${a * .55})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); };
  for (let i = 0; i < 46; i++) { const t = rnd() * 2 - 1, X = 256 + t * 170, r = (30 + rnd() * 34) * (1 - Math.abs(t) * .5); blob(X, 168 - rnd() * 74 * (1 - t * t), r, '255,255,255', .5); }
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 22; i++) blob(256 + (rnd() * 2 - 1) * 180, 205 + rnd() * 16, 46, '150,160,185', .18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- parked cars: a hatchback, a saloon and an SUV ---------- */
const KINDS = [
  { len: 3.9, w: 1.72, belt: .92, roof: 1.48, r: .33, wx: [1.20, -1.22], nose: .68, tail: .98, a: [.92, .28, -1.25, -1.78] },
  { len: 4.6, w: 1.80, belt: .90, roof: 1.42, r: .34, wx: [1.40, -1.34], nose: .66, tail: .92, a: [.98, .30, -.95, -1.62] },
  { len: 4.5, w: 1.88, belt: 1.08, roof: 1.76, r: .39, wx: [1.36, -1.34], nose: .90, tail: 1.10, a: [1.02, .46, -1.62, -2.0] },
];
export function parked(k) { // geometry split by material; +x is forward
  const { len, w, belt, roof, r, wx, nose, tail, a } = KINDS[k], F = len / 2, b = .24, arch = r + .07, s = new THREE.Shape();
  s.moveTo(-F + .12, b); s.lineTo(wx[1] - arch, b); s.absarc(wx[1], r, arch, Math.PI + .1, -.1, true); s.lineTo(wx[0] - arch, b); s.absarc(wx[0], r, arch, Math.PI + .1, -.1, true); s.lineTo(F - .14, b);
  s.quadraticCurveTo(F, b + .04, F, b + .22); s.quadraticCurveTo(F - .02, nose, F - .30, nose + .06); s.quadraticCurveTo(a[0] + .3, belt - .06, a[0], belt); s.lineTo(a[3], belt + .02); s.quadraticCurveTo(-F + .02, tail, -F, tail - .20); s.quadraticCurveTo(-F - .02, b + .1, -F + .12, b);
  const shell = new THREE.ExtrudeGeometry(s, { depth: w - .28, bevelEnabled: true, bevelSize: .055, bevelThickness: .14, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -(w - .28) / 2);
  const lean = (g, y0, y1, k1) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * (1 - k1 * Math.max(0, (P.getY(i) - y0) / (y1 - y0)))); g.computeVertexNormals(); return g; };
  const cab = new THREE.Shape(); cab.moveTo(a[0], belt - .04); cab.quadraticCurveTo((a[0] + a[1]) / 2 - .05, roof - .16, a[1], roof - .03); cab.quadraticCurveTo((a[1] + a[2]) / 2, roof + .03, a[2], roof - .06); cab.quadraticCurveTo(a[3] + .14, roof - .22, a[3], belt - .02);
  const glass = lean(new THREE.ExtrudeGeometry(cab, { depth: w - .30, bevelEnabled: true, bevelSize: .02, bevelThickness: .05, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -(w - .30) / 2), belt, roof, .20);
  const top = new THREE.Shape(); top.moveTo(a[1] + .06, roof - .05); top.quadraticCurveTo((a[1] + a[2]) / 2, roof + .065, a[2] - .04, roof - .075); top.quadraticCurveTo((a[1] + a[2]) / 2, roof - .02, a[1] + .06, roof - .05);
  const lid = lean(new THREE.ExtrudeGeometry(top, { depth: w - .40, bevelEnabled: true, bevelSize: .022, bevelThickness: .06, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -(w - .40) / 2), belt, roof, .16);
  const box = (W, H, D, x, y, z) => new THREE.BoxGeometry(W, H, D).translate(x, y, z), wheels = [], rims = [], lights = [], reds = [], pillars = [];
  for (const z of [1, -1]) {
    for (const x of wx) { wheels.push(new THREE.CylinderGeometry(r, r, .22, 22).rotateX(Math.PI / 2).translate(x, r, z * (w / 2 - .13))); for (let i = 0; i < 5; i++) rims.push(new THREE.BoxGeometry(r * .24, r * .62, .02).translate(0, r * .33, 0).rotateZ(i * 1.2566).translate(x, r, z * (w / 2 - .016))); rims.push(new THREE.TorusGeometry(r * .66, r * .05, 5, 20).translate(x, r, z * (w / 2 - .016))); }
    lights.push(box(.12, .11, .36, F + .0, nose - .10, z * (w / 2 - .28))); reds.push(box(.08, .13, .36, -F - .045, tail - .20, z * (w / 2 - .26)));
    pillars.push(box(.07, roof - belt - .02, .02, (a[1] + a[2]) / 2 + .12, (belt + roof) / 2 - .02, z * (w / 2 * .90)).rotateX(0)); pillars.push(box(.14, .10, .14, a[0] - .12, belt + .08, z * (w / 2 + .05)));
  }
  wheels.push(box(.05, .14, w * .5, F + .01, b + .14, 0), box(.02, .11, .5, -F - .058, tail - .36, 0), box(len - .3, .1, w - .3, 0, b, 0));
  return { paint: join([shell, lid, ...pillars]), glass: join([glass]), dark: join(wheels), light: join([...rims, ...lights]), red: join(reds) };
}
