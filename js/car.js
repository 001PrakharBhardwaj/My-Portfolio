// The car. Its shape is made ahead of time by tools/bake.html and loaded from assets/car.bin; this file adds the materials and the moving parts.
// Axes: +x forward, +y up, +z the car's right side (it is right-hand drive).
import * as THREE from 'three';

const file = fetch(new URL('../assets/car.bin', import.meta.url)); // starts straight away, while the rest of the page gets ready
file.catch(() => {});

async function unpack() {
  const res = await file; if (!res.ok) throw new Error('car.bin: ' + res.status);
  const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const len = new DataView(raw.buffer).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + len))); let at = 4 + len;
  const take = (n) => { const a = raw.subarray(at, at + n), b = raw.subarray(at + n, at + 2 * n), c = raw.subarray(at + 2 * n, at += 3 * n), out = new Int32Array(n); let last = 0; for (let i = 0; i < n; i++) { const z = a[i] | b[i] << 8 | c[i] << 16; out[i] = last += (z >>> 1) ^ -(z & 1); } return out; };
  const sum = (k, on = () => true) => info.parts.reduce((a, p) => a + (on(p) ? p[k] : 0), 0), nv = sum('nv'), nu = sum('nv', (p) => p.uv);
  const X = take(nv), Y = take(nv), Z = take(nv), A = take(nv), B = take(nv), U = take(nu), V = take(nu), I = take(sum('ni')); let v0 = 0, u0 = 0, i0 = 0;
  for (const p of info.parts) {
    const pos = new Float32Array(p.nv * 3), nor = new Int16Array(p.nv * 4), g = p.geometry = new THREE.BufferGeometry(), k = 3 / 24000;
    for (let i = 0, v = v0; i < p.nv; i++, v++) {
      pos[i * 3] = X[v] * k; pos[i * 3 + 1] = Y[v] * k; pos[i * 3 + 2] = Z[v] * k;
      let x = A[v] / 4095, y = B[v] / 4095; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
      const l = 32767 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
    if (p.uv) { const uv = new Float32Array(p.nv * 2); for (let i = 0; i < p.nv; i++) { uv[i * 2] = U[u0 + i] / 32767; uv[i * 2 + 1] = V[u0 + i] / 32767; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); u0 += p.nv; }
    g.setIndex(new THREE.BufferAttribute(p.nv < 65536 ? Uint16Array.from(I.subarray(i0, i0 + p.ni)) : Uint32Array.from(I.subarray(i0, i0 + p.ni)), 1)); v0 += p.nv; i0 += p.ni;
  }
  return info;
}

const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const ctx = c.getContext('2d'); if (draw) { const go = () => { draw(ctx, w, h); t.needsUpdate = true; }; go(); document.fonts?.ready.then(go); } return { c, ctx, t }; };

export async function createCar() {
  const { tree, mats, flares, parts } = await unpack();
  const touch = picture(768, Math.round(768 * .19 / .30)), cluster = picture(768, Math.round(768 * .105 / .29));
  const maps = {
    touch: touch.t, cluster: cluster.t,
    plate: picture(512, 116, (x) => { x.fillStyle = '#f6f4ef'; x.fillRect(0, 0, 512, 116); x.strokeStyle = '#17120f'; x.lineWidth = 6; x.strokeRect(7, 7, 498, 102); x.fillStyle = '#17120f'; x.font = '800 78px "Mona Sans", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('PRAKHAR', 256, 86, 460); }).t,
    paper: picture(300, 420, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 300, 420); c.fillStyle = '#222'; c.font = '700 24px "Mona Sans", sans-serif'; c.fillText('PRAKHAR BHARDWAJ', 26, 50); c.fillStyle = '#999'; for (let i = 0; i < 17; i++) c.fillRect(26, 78 + i * 18, i % 5 ? 248 - (i * 37) % 70 : 110, i % 5 ? 6 : 10); }).t,
    mesh: (() => { const { t } = picture(128, 111, (x, w, h) => { x.fillStyle = '#020203'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4b4e54'; x.lineWidth = 7; for (const [a, b] of [[32, 0], [96, 55.5], [32, 111], [96, -55.5], [96, 166.5], [-32, 55.5], [160, 0], [160, 111]]) { x.beginPath(); for (let i = 0; i < 7; i++) x.lineTo(a + 37 * Math.cos(i * Math.PI / 3), b + 32 * Math.sin(i * Math.PI / 3)); x.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 8; return t; })(),
    disc: picture(512, 512, (x) => { const ring = (r, q, c) => { x.fillStyle = c; x.beginPath(); x.arc(256, 256, r, 0, 7); x.arc(256, 256, q, 0, 7, true); x.fill('evenodd'); }; ring(256, 0, '#4a4b4f'); for (let r = 150; r < 250; r += 3) ring(r + 1.2, r, r % 2 ? '#5b5c61' : '#414246'); ring(256, 249, '#26272a'); ring(146, 138, '#0c0c0d'); ring(138, 0, '#1b1b1e'); ring(112, 60, '#242428'); x.fillStyle = '#0b0b0c'; for (let i = 0; i < 48; i++) for (const [r, o] of [[172, 0], [200, .05], [228, .1]]) { x.beginPath(); x.arc(256 + Math.cos(i * .1309 + o) * r, 256 + Math.sin(i * .1309 + o) * r, 3, 0, 7); x.fill(); } for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(256 + Math.cos(i * .6283) * 126, 256 + Math.sin(i * .6283) * 126, 5, 0, 7); x.fillStyle = '#6a6b70'; x.fill(); } }).t,
  };

  /* ---------- materials ---------- */
  const M = {};
  for (const [name, { type, skin, deep, ...o }] of Object.entries(mats)) {
    const m = M[name] = new THREE[type](o); { const map = maps[name.replace('skin-', '')]; if (map) m.map = map; }
    if (type === 'MeshBasicMaterial') continue;
    // The graphics card prepares a program for every different kind of material, which is slow. These are all one kind, told apart by a few numbers:
    // back darkens the inside of body panels (or hides it, below zero), deep darkens paint as it turns away, like many thin coats, and thin calms the reflections in the windows.
    const inside = m.side !== THREE.DoubleSide ? -1 : skin ? .06 : 1, thin = { value: name === 'skin-glass' ? .32 : 1 }; m.side = THREE.DoubleSide; m.forceSinglePass = true;
    if (m.transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } // clear glass still reflects at full strength
    const clear = { value: m.transparent ? 1 : 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.clear = clear;
      sh.uniforms.back = { value: inside }; sh.uniforms.thin = thin; sh.uniforms.deep = { value: deep ? 1 : 0 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp=(modelMatrix*vec4(position,1.)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;uniform float back,deep,thin,clear;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nif(!gl_FrontFacing){if(back<0.)discard;diffuseColor.rgb*=back;}').replace('#include <opaque_fragment>', 'outgoingLight-=totalDiffuse*(1.-diffuseColor.a)*clear;outgoingLight*=thin;\n#include <opaque_fragment>')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float nv=abs(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=mix(1.,mix(.5,1.,smoothstep(.0,.6,nv))*mix(.45,1.,smoothstep(.14,.5,vUp)),deep);}');
    };
    m.customProgramCacheKey = () => 'car';
  }

  M.tan.color.set('#4a2512'); M.tan.roughness = .5; M.x1.color.set('#5c0b08'); M.x1.emissiveIntensity = .12; // cognac leather, and a start button that doesn't glow

  /* ---------- parts ---------- */
  const N = {}; for (const t of tree) { N[t.name] = new THREE.Group(); }
  for (const t of tree) if (t.parent) { const g = N[t.name]; g.position.fromArray(t.p); g.quaternion.fromArray(t.q); N[t.parent].add(g); }
  const car = N.car;
  for (const p of parts) { const m = new THREE.Mesh(p.geometry, M[p.mat]); m.castShadow = !!p.cast && /^(skin-(paint|gloss|matte)|carbon|rubber|barrel)$/.test(p.mat); // small trim adds nothing you could see in the shadow
    if (M[p.mat].transparent) m.renderOrder = 2 + ({ doorL: .1, deck: .2 }[p.root] || 0) /* the far window last, which keeps the glass dark */; N[p.root].add(m); }
  const glare = (() => { // a soft bloom around every lamp
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.12, 'rgba(255,255,255,.38)'); g.addColorStop(.4, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c), mk = (color) => new THREE.SpriteMaterial({ map: t, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    return { head: mk(0xfff4e2), tail: mk(0xff2a18) };
  })();
  for (const f of flares) { const q = new THREE.Sprite(glare[f.kind]); q.position.fromArray(f.p); q.scale.set(f.k, f.k, 1); q.renderOrder = 4; car.add(q); }
  N.steer.rotation.reorder('ZYX'); // turns about its own tilted column
  const wheels = [0, 1, 2, 3].map((i) => ({ hub: N['hub' + i], spin: N['spin' + i], s: i % 2 ? -1 : 1, front: i < 2, r: i < 2 ? .35 : .358 })); wheels.forEach((w) => w.hub.rotation.set(0, w.s < 0 ? Math.PI : 0, 0));
  const cylinders = [0, 1, 2, 3, 4, 5].map((i) => ({ mat: M['cyl' + i] })), paints = [M['skin-paint'], M.paint].filter(Boolean), tints = [M['skin-glass']];

  let lit = 0;
  const state = { doorR: 0, doorL: 0, bonnet: 0, deck: 0 };
  function pose() {
    for (const [pivot, s, o] of [[N.doorR, 1, state.doorR], [N.doorL, -1, state.doorL]]) pivot.rotation.set(.38 * s * o, .16 * s * o, -1.02 * o, 'YXZ');
    N.bonnet.rotation.z = .95 * state.bonnet; N.deck.rotation.z = -.95 * state.deck;
  }
  pose();
  return {
    group: car, M, state, pose, wheels, steer: N.steer, touch, cluster, cylinders, engine: N.engine, cabin: N.cabin, boot: N.boot, parts: N,
    setPaint(hex, accent, flip) { paints.forEach((m) => { m.color.set(hex); m.metalness = flip ? .85 : .58; m.roughness = flip ? .3 : .33; if (!!m.iridescence !== !!flip) m.needsUpdate = true; m.iridescence = flip ? 1 : 0; m.iridescenceIOR = 2; m.iridescenceThicknessRange = [180, 520]; }); M.accent.color.set(accent); M.insert.color.set(accent); M.glow.color.set(accent); cylinders.forEach((c) => c.mat.color.set(accent)); },
    setGlare(k) { glare.head.opacity = lit * (.32 + .68 * k); glare.tail.opacity = lit * (.30 + .55 * k); },
    tint(o) { tints.forEach((m) => { m.opacity = o; }); },
    lights(on) { lit = +on; this.setGlare(0); M.head.color.set(on ? 0xffffff : 0x55585f); M.tail.color.set(on ? 0xff1a10 : 0x7a0d08); },
  };
}
