// The road: a closed loop through the countryside. No projects here; they are all in the studio.
import * as THREE from 'three';
import { addScenery } from './scenery.js';
import { trees as TREES, hill, ridge, cloudTexture, parked } from './things.js';

const PTS = [[0, 0], [110, 6], [200, -40], [235, -140], [185, -225], [85, -215], [10, -255], [-95, -285], [-185, -225], [-200, -115], [-135, -55], [-80, 5]];
const N = 1800, HALF = 5.6;
const NIGHT_LOW = new THREE.Color(.10, .10, .34), NIGHT_HIGH = new THREE.Color(.012, .016, .07);
const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);

export function createWorld(touch) {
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
    return { s: bi / N * L + (dx * t.x + dz * t.z), side: -t.z * dx + t.x * dz, i: bi };
  }

  const mats = {
    ground: new THREE.MeshLambertMaterial(), road: new THREE.MeshLambertMaterial(), line: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    hill: new THREE.MeshLambertMaterial({ color: 0xffffff }), tree: new THREE.MeshLambertMaterial({ vertexColors: true }), shoulder: new THREE.MeshLambertMaterial(), far: new THREE.MeshLambertMaterial(), near: new THREE.MeshLambertMaterial(), trunk: new THREE.MeshLambertMaterial(),
    dark: new THREE.MeshLambertMaterial({ color: 0x1a1518 }), light: new THREE.MeshLambertMaterial({ color: 0xf4f0ee }), accent: new THREE.MeshLambertMaterial(), rock: new THREE.MeshLambertMaterial({ flatShading: true }), grass: new THREE.MeshLambertMaterial(),
  };
  const NOISE = `float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`;
  // grassland: green running into dry, some of it ploughed, with detail that fades before it can shimmer
  const dry = { value: new THREE.Color() };
  const land = (m, place, extra) => { m.onBeforeCompile = (sh) => {
    sh.uniforms.dry = dry;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=${place};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG;uniform vec3 dry;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n{${extra}}`);
  }; };
  land(mats.ground, 'position.xz', `float a=gn(vG*.019),b=gn(vG*.085+7.),c=gn(vG*.6),r=dot(vG,vec2(.8,.6))*1.5,w=fwidth(r),near=1.-smoothstep(.04,.5,fwidth(vG.x)+fwidth(vG.y));
      float rows=smoothstep(.66,.70,a)*(.5+.5*sin(r))*(1.-smoothstep(.6,2.2,w));
      diffuseColor.rgb=mix(diffuseColor.rgb,dry,smoothstep(.32,.72,a*.6+b*.5));diffuseColor.rgb*=.90+.16*b-.20*rows+near*(.16*(gn(vG*3.7)-.5)+.12*(c-.5)+.10*(gn(vG*13.)-.5));`);
  const inst = '(instanceMatrix*vec4(position,1.)).xz';
  land(mats.hill, inst, 'float b=gn(vG*.045),c=gn(vG*.22);diffuseColor.rgb=mix(diffuseColor.rgb,dry,smoothstep(.45,.85,b)*.6);diffuseColor.rgb*=.86+.24*c;float t=smoothstep(.58,.70,gn(vG*.13+3.));diffuseColor.rgb*=1.-.13*t;');
  // asphalt: grain, two worn wheel tracks a lane, and the odd repair
  mats.road.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float side;varying float vK;varying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=side;vG=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK;varying vec2 vG;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      {float n=1.-smoothstep(.015,.10,fwidth(vG.x)+fwidth(vG.y)),k=abs(abs(vK)-2.7),tr=exp(-pow((k-.8)/.32,2.));
      diffuseColor.rgb*=1.+.10*(gn(vG*.35)-.5)-.11*tr+n*(.26*(gn(mat2(.8,.6,-.6,.8)*vG*23.)+gn(mat2(.5,-.866,.866,.5)*vG*17.+9.)-1.)+.10*(gn(vG*5.)-.5));diffuseColor.rgb*=1.-.13*smoothstep(.80,.82,gn(floor(vG*.11)+.5));}`);
  };
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = group) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  const ground = mesh(new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2), mats.ground, 0, -.02, -120); ground.receiveShadow = true; ground.castShadow = false;
  const ribbon = (a, b, y, mat) => {
    const pos = [], ix = [], side = [];
    for (let i = 0; i <= N; i++) { const p = P[i % N], t = T[i % N]; side.push(a, b); pos.push(p.x - t.z * a, y, p.z + t.x * a, p.x - t.z * b, y, p.z + t.x * b); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { ix.reverse(); g.setIndex(ix); g.computeVertexNormals(); }
    const m = mesh(g, mat); m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; return m;
  };
  ribbon(-HALF - 1.25, HALF + 1.25, -.008, mats.shoulder); ribbon(-HALF, HALF, .0, mats.road); ribbon(-HALF + .25, -HALF + .42, .012, mats.line); ribbon(HALF - .42, HALF - .25, .012, mats.line);

  const O = new THREE.Object3D();
  const many = (g, m, list, colours) => {
    const im = new THREE.InstancedMesh(g, m, list.length); im.frustumCulled = false;
    list.forEach((f, i) => { O.position.set(f[0], f[1], f[2]); O.rotation.set(0, f[3] || 0, 0); O.scale.set(...(f[4] || [1, 1, 1])); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
    if (colours) list.forEach((_, i) => im.setColorAt(i, new THREE.Color(1, 1, 1)));
    group.add(im); return im;
  };
  // scenery, kept clear of the road
  const clear = (x, z, r) => { const q = locate(x, z); return Math.hypot(x - P[q.i].x, z - P[q.i].z) > r ? q : null; };
  const S = addScenery({ group, mats, mesh, many, at, headingAt, locate, clear, L, N, P, T, HALF, rnd, touch });
  const trees = [], hills = [], foot = [];
  while (trees.length < 330) {
    const s = rnd() * L, k = (rnd() < .5 ? -1 : 1) * (HALF + 5 + rnd() ** 2 * 60), p = at(s, k), q = clear(p.x, p.z, HALF + 4);
    if (!q || !S.free(p.x, p.z)) continue;
    trees.push([p.x, p.z, 4.6 + rnd() ** 1.6 * 6, rnd() * 6.28]);
  }
  for (let i = 0; i < 400 && foot.length < 34; i++) { // foothills, and never across the road
    const a = rnd() * 6.283, d = 250 + rnd() * 230, w = 46 + rnd() * 62, x = Math.cos(a) * d + 10, z = Math.sin(a) * d * .9 - 130;
    if (clear(x, z, w + HALF + 16)) foot.push([x, -1.5, z, rnd() * 6, [w, 13 + rnd() * 30, w * (.8 + rnd() * .4)]]);
  }
  for (let i = 0; i < 90 && hills.length < 16; i++) { const x = -160 + rnd() * 350, z = -240 + rnd() * 220, w = 26 + rnd() * 10; if (clear(x, z, w + HALF + 12) && S.free(x, z, w * .7)) hills.push([x, -.8, z, rnd() * 6, [w, 5 + rnd() * 8, w]]); }
  const treeMesh = [];
  { // poplars, firs and broad trees
    const kind = [[], [], []]; trees.forEach((t) => kind[rnd() < .16 ? 0 : rnd() < .36 ? 1 : 2].push(t)); const trunk = [];
    [['poplar', 1.35], ['fir', 1.15], ['broad', 1]].forEach(([name, k], i) => {
      const im = many(TREES[name](), mats.tree, kind[i].map(([x, z, h, a]) => [x, -.05, z, a, [h * k * (i ? 1 : .8), h * k, h * k * (i ? 1 : .8)]]), true); im.castShadow = !touch; treeMesh.push(im);
      kind[i].forEach(([x, z, h]) => trunk.push([x, h * .2, z, 0, [h * .16, h * .42, h * .16]]));
    });
    many(new THREE.CylinderGeometry(.16, .26, 1, 7), mats.trunk, trunk).castShadow = !touch;
  }
  hills.push(...foot); const hillMesh = [0, 1, 2].map((q) => { const l = hills.filter((_, i) => i % 3 === q), m = many(hill(q * 2.4 + 1), mats.hill, l, true); m.receiveShadow = !touch; return m; });
  { const a = mesh(ridge(560, 34, 120, 1.3), mats.near, 10, 0, -130), b = mesh(ridge(760, 80, 235, 4.1), mats.far, 10, 0, -130); for (const m of [a, b]) { m.castShadow = false; m.frustumCulled = false; } }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false })); group.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, g: { value: new THREE.Color() }, d: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 a,b,g,d;void main(){vec3 n=normalize(v);float s=max(dot(n,d),0.);vec3 c=mix(a,b,1.-pow(1.-smoothstep(-.02,.62,n.y),1.7));c+=g*(pow(s,7.)*.20+pow(s,70.)*.35);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;}`,
  })); sky.renderOrder = -5; group.add(sky);
  const clouds = new THREE.Group(), cloudMats = [0, 1, 2].map(() => new THREE.SpriteMaterial({ map: cloudTexture(rnd), transparent: true, depthWrite: false, fog: false, toneMapped: false })); group.add(clouds);
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + rnd() * .2, w = 190 + rnd() * 230, c = new THREE.Sprite(cloudMats[i % 3]); c.position.set(Math.cos(a) * 830, 150 + rnd() ** 1.5 * 330, Math.sin(a) * 830); c.scale.set(w, w * (.36 + rnd() * .12), 1); c.renderOrder = -3; clouds.add(c); }

  const dashes = [], posts = [];
  for (let s = 0; s < L; s += 9) { const p = at(s); dashes.push([p.x, .012, p.z, headingAt(s)]); }
  for (let s = 0; s < L; s += 14) for (const k of [-1, 1]) { if (S.inTunnel(s) || S.inTown(s)) continue; const p = at(s, k * (HALF + 1)); posts.push([p.x, .4, p.z, headingAt(s)]); }
  many(new THREE.BoxGeometry(3.4, .006, .16), mats.line, dashes);
  many(new THREE.BoxGeometry(.1, .8, .1), mats.light, posts);
  many(new THREE.BoxGeometry(.11, .16, .11), mats.accent, posts.map(([x, , z, r]) => [x, .62, z, r]));

  const lot = S.bays.slice(); // every parked car: x, y, z, heading

  { // everyone else's cars
    const paint = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .25 }), glass = new THREE.MeshStandardMaterial({ color: 0x0c0f13, roughness: .08, metalness: .2 }), tyre = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: .8 }), silver = new THREE.MeshStandardMaterial({ color: 0xd5d8dc, roughness: .3, metalness: .6 }), red = new THREE.MeshStandardMaterial({ color: 0xa01208, roughness: .3 });
    const colours = ['#e9e7e2', '#23262b', '#8e979f', '#27466e', '#8f2a22', '#4d6b57', '#c9b48c', '#5d8fa8'];
    [0, 1, 2].forEach((k) => {
      const l = lot.filter((_, i) => (i * 7 + (i >> 2)) % 3 === k); if (!l.length) return; const g = parked(k);
      const body = many(g.paint, paint, l, true); l.forEach((_, i) => body.setColorAt(i, new THREE.Color(colours[(i * 3 + k * 2) % 8]))); body.castShadow = true; many(g.glass, glass, l).castShadow = true; many(g.dark, tyre, l); many(g.light, silver, l); many(g.red, red, l);
    });
  }

  const c1 = new THREE.Color(), c2 = new THREE.Color(); let day, night = 0;
  const horizon = new THREE.Color();
  const skies = () => { // unlit colours for the time of day; everything else just gets less light
    const w = day.w, u = sky.material.uniforms; u.a.value.copy(c1.set(w.haze)).lerp(c2.set(w.haze).lerp(new THREE.Color(w.sky), .5).multiply(NIGHT_LOW), night); horizon.copy(u.a.value); u.b.value.set(w.sky).lerp(c2.set(w.sky).multiply(NIGHT_HIGH), night); u.g.value.set(w.sun).multiplyScalar(1 - night * .85); u.d.value.set(-330, 100 + night * 90, -560).normalize();
    sun.material.color.set(w.sun).lerp(c2.set('#dfe6ff'), night); sun.scale.setScalar(1 - .35 * night); S.setNight(night, u.b.value.clone().lerp(horizon, .5));
    cloudMats.forEach((m) => { m.color.set('#ffffff').lerp(c2.set(w.haze), .30).lerp(c2.set('#39406a'), night); m.opacity = .92 - .5 * night; }); mats.far.emissive.set(w.haze).multiplyScalar(.20 * (1 - night));
  };
  return {
    group, L, S, horizon, mats, mesh, at, headingAt, locate, half: HALF, points: P,
    setNight(k) { night = k; skies(); },
    setPalette(p) {
      day = p; S.setPalette(p); skies();
      const w = p.w; mats.ground.color.set(w.ground); dry.value.set(w.dry); mats.shoulder.color.set(w.dry).lerp(c1.set('#8d8272'), .55); mats.road.color.set('#4b4c52'); mats.trunk.color.set('#5a4636'); mats.accent.color.set(p.accent); mats.near.color.set(w.hill).lerp(c1.set(w.far), .55); mats.far.color.set(w.far);
      let n = 0; for (const m of treeMesh) { for (let i = 0; i < m.count; i++) m.setColorAt(i, c1.set(w.trees[(n++ * 7 + (i >> 3)) % 10 < 5 ? 0 : (n % 10 < 7 ? 1 : 2)]).multiplyScalar(.95 + (n * 13 % 10) / 28)); m.instanceColor.needsUpdate = true; }
      hillMesh.forEach((m, q) => { for (let i = 0; i < m.count; i++) m.setColorAt(i, c1.set(w.hill).lerp(new THREE.Color(w.ground), ((i * 5 + q * 3) % 10) / 12)); m.instanceColor.needsUpdate = true; });
    },
    update(dt, car) { // car: {pos}
      S.update(dt, car.pos); sun.position.set(car.pos.x - 330, 100 + night * 90, car.pos.z - 560); sun.lookAt(car.pos.x, 0, car.pos.z); clouds.position.set(car.pos.x, 0, car.pos.z); clouds.rotation.y += dt * .0012; sky.position.set(car.pos.x, 0, car.pos.z);
    },
  };
}
