// Tyre marks and smoke, always. Ramps, cones, drifts and lap times only in free drive, which opens after the project tour.
import * as THREE from 'three';

export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('car.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('car.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
export const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function createPlay(world, hooks) { // hooks: say(text, seconds), sound
  const { group, L, S, at, headingAt, mats, mesh, half } = world;
  const wrap = (d) => ((d % L) + L * 1.5) % L - L / 2, O = new THREE.Object3D(); let free = false; const toys = new THREE.Group(); toys.visible = false; group.add(toys);
  const straight = (f) => { let best = 9, bs = f * L; for (let s = (f - .02) * L; s < (f + .02) * L; s += 3) { const d = Math.abs(headingAt(s + 24) - headingAt(s - 4)), e = Math.min(d, 6.283 - d); if (e < best) { best = e; bs = s; } } return bs; };

  /* ---------- ramps ---------- */
  const RL = 8, RH = 1.35, RW = 3.6;
  const ramps = [.195, .365, .955].map((f) => {
    const s = straight(f), side = 2.7, g = new THREE.Group(); g.position.copy(at(s, side)); g.rotation.y = headingAt(s + RL / 2); toys.add(g);
    const w = new THREE.Shape(); w.moveTo(0, 0); w.lineTo(RL, 0); w.lineTo(RL, RH);
    mesh(new THREE.ExtrudeGeometry(w, { depth: RW, bevelEnabled: false }).translate(0, 0, -RW / 2), mats.dark, 0, 0, 0, g);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const m = mesh(new THREE.BoxGeometry(.5, .03, RW / 2 + .2), i % 2 ? mats.light : mats.accent, 1.2 + i * 1.4, (1.2 + i * 1.4) * RH / RL + .02, k * RW / 4, g); m.rotation.set(0, k * .5, 0); m.rotation.order = 'ZYX'; m.rotation.z = Math.atan(RH / RL); m.castShadow = false; }
    return { s, side };
  });
  const groundAt = (s, side) => { if (!free) return 0; for (const r of ramps) { const d = wrap(s - r.s); if (d >= 0 && d <= RL && Math.abs(side - r.side) < RW / 2 + .5) return d / RL * RH; } return 0; };

  /* ---------- cones ---------- */
  const cones = [], addCone = (s, side, set) => { const p = at(s, side); cones.push({ x0: p.x, z0: p.z, s, x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, r: 0, a: 0, spin: 0, hit: 0, set }); };
  for (let i = 0; i < 11; i++) addCone(.628 * L + i * 9.5, i % 2 ? 3.9 : .9, 'slalom');
  const rack = straight(.425) + 4; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) addCone(rack + r * 1.15, 2.6 + (k - r / 2) * 1.05, 'pins');
  const coneGeo = new THREE.LatheGeometry([[0, .82], [.05, .82], [.24, .07], [.36, .07], [.36, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 18), bandGeo = new THREE.CylinderGeometry(.115, .165, .2, 18, 1, true).translate(0, .46, 0);
  const coneMat = new THREE.MeshLambertMaterial({ color: 0xff5a14, side: THREE.DoubleSide });
  const cm = [new THREE.InstancedMesh(coneGeo, coneMat, cones.length), new THREE.InstancedMesh(bandGeo, mats.light, cones.length)]; cm.forEach((m) => { m.frustumCulled = false; m.castShadow = true; toys.add(m); });
  let coneDirty = true, strike = 0;
  const placeCones = () => { cones.forEach((c, i) => { O.position.set(c.x, c.y, c.z); O.rotation.set(c.r * Math.cos(c.a), 0, c.r * Math.sin(c.a)); O.scale.setScalar(1); O.updateMatrix(); cm.forEach((m) => m.setMatrixAt(i, O.matrix)); }); cm.forEach((m) => { m.instanceMatrix.needsUpdate = true; }); };

  /* ---------- skid marks and smoke ---------- */
  const SK = 700, skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050304, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SK);
  skids.frustumCulled = false; O.scale.setScalar(0); O.updateMatrix(); for (let i = 0; i < SK; i++) skids.setMatrixAt(i, O.matrix); group.add(skids);
  let sk = 0; const lastWheel = [null, null];
  const PN = 140, pp = new Float32Array(PN * 3), pa = new Float32Array(PN), pz = new Float32Array(PN), pv = Array.from({ length: PN }, () => ({ x: 0, y: 0, z: 0, life: 0 })); let pi = 0;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('al', new THREE.BufferAttribute(pa, 1)); pg.setAttribute('sz', new THREE.BufferAttribute(pz, 1));
  const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(1, 1, 1) }, h: { value: 800 } }, vertexShader: 'attribute float al,sz;varying float v;uniform float h;void main(){v=al;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*h/max(.5,-p.z);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float v;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,v*(1.-smoothstep(.1,1.,d)));\n#include <colorspace_fragment>\n}' });
  const smoke = new THREE.Points(pg, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 3; group.add(smoke);
  const puff = (x, y, z, size, a) => { const i = pi++ % PN; pp.set([x, y, z], i * 3); pz[i] = size; Object.assign(pv[i], { x: (Math.random() - .5) * 1.4, y: .5 + Math.random() * .7, z: (Math.random() - .5) * 1.4, life: a }); };
  let puffT = 0;

  /* ---------- laps and drifts ---------- */
  const lap = { on: false, t: 0, dist: 0, best: store.get('best', 0) }; let prev = null, drift = 0, driftHold = 0, air = 0, bestDrift = store.get('drift', 0);
  const best = document.querySelector('#lap');
  let shown = '';
  const showLap = (extra) => { const s = extra || (lap.on ? `Lap <b>${clockText(lap.t)}</b>` + (lap.best ? ` Best ${clockText(lap.best)}` : '') : ''); if (s !== shown) best.innerHTML = shown = s; }; showLap();

  return {
    groundAt, lap, ramps, cones,
    setFree(on) { free = toys.visible = on; prev = null; lap.on = false; drift = 0; showLap(); },
    setPalette(p) { smokeMat.uniforms.c.value.set('#ffffff').lerp(new THREE.Color(p.w.haze), .35); },
    jumped() { prev = null; lap.on = false; drift = 0; lastWheel[0] = lastWheel[1] = null; showLap(); },
    landed(t) { if (free && t > .45) hooks.say(`${t.toFixed(1)} seconds in the air`, 2.2); },
    update(dt, D, H) {
      smokeMat.uniforms.h.value = H * 1.2;
      // lap: only counts when you drove all of it yourself
      const rel = wrap(D.s - S.START); if (free && prev != null) {
        const ds = wrap(rel - prev); if (Math.abs(ds) > 25) lap.on = false; else {
          if (lap.on) { lap.t += dt; lap.dist += ds; }
          if (prev < 0 && rel >= 0 && prev > -25) {
            if (lap.on && lap.dist > L * .93) { const t = lap.t, rec = !lap.best || t < lap.best; if (rec) { lap.best = t; store.set('best', t); } hooks.say(rec ? `Lap ${clockText(t)}. That’s your best.` : `Lap ${clockText(t)}. Best is ${clockText(lap.best)}.`, 5); hooks.sound.ding(rec ? 9 : 4); }
            if (!D.auto) Object.assign(lap, { on: true, t: 0, dist: 0 });
          }
        }
      }
      prev = rel; if (D.auto) lap.on = false;

      const cs = Math.cos(D.h), sn = Math.sin(D.h);
      if (free) for (const c of cones) {
        const dx = c.x - D.x, dz = c.z - D.z, f = dx * cs - dz * sn, r = dx * sn + dz * cs;
        if (Math.abs(f) < 2.35 && Math.abs(r) < 1.15 && D.y < .8 && c.y < 1 && Math.abs(D.v) > 1.5 && c.hit < 20) {
          const v = Math.abs(D.v); if (!c.hit) { hooks.sound.knock(); if (c.set === 'pins' && ++strike === 10) hooks.say('Strike! All ten cones.', 3); }
          c.hit = .01; const k = .75 + Math.random() * .5; c.vx = (cs * v + sn * r * 3) * k; c.vz = (-sn * v + cs * r * 3) * k; c.vy = 2.5 + Math.random() * 3 + v * .1; c.a = Math.random() * 6.28; c.spin = 6 + Math.random() * 9; coneDirty = true;
        }
        if (c.hit) {
          c.hit += dt; coneDirty = true;
          if (c.y > 0 || c.vy > 0) { c.vy -= 18 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.spin * dt; if (c.y <= 0) { c.y = 0; if (c.vy < -3) { c.vy *= -.35; c.vx *= .55; c.vz *= .55; c.spin *= .5; } else { c.vy = 0; c.r = Math.PI / 2; c.y = .18; c.hit = 21; } } } // rolls to rest on its side
          if (c.hit > 9 && Math.abs(wrap(D.s - c.s)) > 90) { Object.assign(c, { x: c.x0, y: 0, z: c.z0, vx: 0, vy: 0, vz: 0, r: 0, hit: 0 }); if (c.set === 'pins') strike = 0; }
        }
      }
      if (coneDirty) { placeCones(); coneDirty = false; }

      // rear tyres: marks, smoke, points
      const sliding = !D.y && D.slide > .13 && Math.abs(D.v) > 6, lock = !D.y && D.locked && Math.abs(D.v) > 5, dusty = D.rough && Math.abs(D.v) > 6 && !D.y;
      [-1, 1].forEach((k, i) => {
        const x = D.x - cs * 1.36 + sn * .83 * k, z = D.z + sn * 1.36 + cs * .83 * k, was = lastWheel[i];
        if (sliding || lock) { if (was) { const d = Math.hypot(x - was[0], z - was[1]); if (d > .25) { if (d < 4) { O.position.set((x + was[0]) / 2, .022, (z + was[1]) / 2); O.rotation.set(0, Math.atan2(-(z - was[1]), x - was[0]), 0); O.scale.set(d * 1.04, 1, 1); O.updateMatrix(); skids.setMatrixAt(sk++ % SK, O.matrix); skids.instanceMatrix.needsUpdate = true; } lastWheel[i] = [x, z]; } } else lastWheel[i] = [x, z]; } else lastWheel[i] = null;
        if ((sliding || lock || dusty) && (puffT -= dt) < 0) { puffT = .02; puff(x, .25, z, dusty ? .9 : .7, dusty ? .3 : .42); }
      });
      if (pi) { for (let i = 0; i < PN; i++) { const p = pv[i]; if (p.life <= 0) { pa[i] = 0; continue; } p.life -= dt * .42; pa[i] = Math.max(0, p.life); pz[i] += dt * 2.6; pp[i * 3] += p.x * dt; pp[i * 3 + 1] += p.y * dt; pp[i * 3 + 2] += p.z * dt; } pg.attributes.position.needsUpdate = pg.attributes.al.needsUpdate = pg.attributes.sz.needsUpdate = true; }
      hooks.sound.slide(sliding ? Math.min(1, D.slide * 1.8) : lock ? .4 : 0);
      if (free && sliding && !D.rough) { drift += D.slide * Math.abs(D.v) * dt * 14; driftHold = .7; } else if (driftHold > 0 && (driftHold -= dt) <= 0) {
        const p = Math.round(drift / 10) * 10; if (p >= 60) { const rec = p > bestDrift; if (rec) { bestDrift = p; store.set('drift', p); } hooks.say(rec && p > 100 ? `Drift ${p}. Your longest yet.` : `Drift ${p}`, 2.4); } drift = 0;
      }
      showLap(drift > 30 ? `Drift <b>${Math.round(drift / 10) * 10}</b>` : '');
    },
  };
}
