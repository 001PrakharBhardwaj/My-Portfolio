// The showroom: a seamless backdrop, a turntable, and my projects hung around the car.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { posterTexture } from './posters.js';

export function createStudio(touch, hide = []) { // hide: parts of the car too deep inside to show in the floor
  const group = new THREE.Group(), screens = [], tubes = [];
  const U = { bg: { value: new THREE.Color() }, lit: { value: 0 } };
  // floor and wall share one colour where they meet, so there is no visible corner
  const shade = 'uniform vec3 bg;uniform float lit;vec3 room(float d,float h){vec3 k=mix(bg*.92,bg*.58,smoothstep(1.5,11.,d));k=mix(k,bg*.16,smoothstep(1.,12.,h));return mix(vec3(.0125,.0035,.0018),k,lit);}';
  const dither = 'gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;';
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(25.7, 25.7, 32, 64, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying float h;void main(){h=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying float h;${shade}void main(){gl_FragColor=vec4(room(25.,max(h,0.)),1.);\n#include <colorspace_fragment>\n${dither}}` }));
  wall.position.y = 14; wall.renderOrder = -5; group.add(wall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;${shade}void main(){gl_FragColor=vec4(room(length(p),0.),1.);\n#include <colorspace_fragment>\n${dither}}` }));
  floor.position.y = -.004; floor.renderOrder = -4; group.add(floor);

  const fade = { ...Reflector.ReflectorShader, name: 'FadingReflector',
    vertexShader: Reflector.ReflectorShader.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv;varying vec2 vP;').replace('vUv = textureMatrix', 'vP=position.xy;vUv = textureMatrix'),
    // several taps, further apart the higher the thing reflected: polished, not wet
    fragmentShader: `uniform vec3 color;uniform sampler2D tDiffuse;varying vec4 vUv;varying vec2 vP;
      void main(){vec2 u=vUv.xy/vUv.w;vec3 c=vec3(0.);float r=.0022;for(int i=-1;i<=1;i++)c+=texture2D(tDiffuse,u+vec2(float(i)*r,float(i*i)*r)).rgb;c*=.3333;
      float d=length(vP);float a=.34*(1.-smoothstep(2.,7.6,d));gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}` };
  const mirror = new Reflector(new THREE.CircleGeometry(7.6, 64), { textureWidth: touch ? 448 : 704, textureHeight: touch ? 448 : 704, shader: fade, multisample: touch ? 0 : 2 });
  mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.rotation.x = -Math.PI / 2; mirror.position.y = .002; group.add(mirror);
  const draw = mirror.onBeforeRender; mirror.onBeforeRender = (...a) => { const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); draw.apply(mirror, a); hide.forEach((o, i) => { o.visible = was[i]; }); };
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.ShadowMaterial({ opacity: .3 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = .004; catcher.receiveShadow = true; group.add(catcher);

  // turntable
  const line = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const ring = (a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 160), line); m.rotation.x = -Math.PI / 2; m.position.y = .01; group.add(m); }; ring(3.10, 3.135); ring(3.36, 3.368);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .010).rotateX(-Math.PI / 2), line, 120), O = new THREE.Object3D();
  for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2; O.position.set(Math.cos(a) * 3.24, .01, Math.sin(a) * 3.24); O.rotation.y = -a; O.scale.x = i % 10 ? .6 : 1.4; O.updateMatrix(); ticks.setMatrixAt(i, O.matrix); } group.add(ticks);

  // the project wall
  const W = 4.3, H = W * .625, R = 11.5, frame = new THREE.MeshStandardMaterial({ color: 0x0c0b0d, roughness: .35, metalness: .4 }), tube = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const GAP = .70; // radians between two screens
  ['cineva', 'phishguard', 'cird', 'proctoring', 'more', 'contact'].forEach((id, i) => {
    const a = .74 + Math.PI - .66 + i * GAP, g = new THREE.Group(); g.position.set(Math.cos(a) * R, 2.02, Math.sin(a) * R); g.lookAt(0, 1.8, 0); group.add(g);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: posterTexture(id, 1024, 640, true), toneMapped: false })); pic.userData.id = id; pic.position.z = .07; g.add(pic);
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + .14, H + .14, .1), frame); g.add(back);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(.1, .75, .1), frame); legs.position.set(0, -H / 2 - .32, -.02); g.add(legs);
    g.updateMatrixWorld(); screens.push({ id, pic, angle: a, at: g.localToWorld(new THREE.Vector3(W / 2 - .30, -H / 2 + .26, .1)) });
    for (const o of [-.03, .03]) { const b = a + GAP / 2 + o, t = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 4.6, 10), tube); t.position.set(Math.cos(b) * (R + .4), 2.4, Math.sin(b) * (R + .4)); tubes.push(t); group.add(t); }
  });
  return {
    group, mirror, screens,
    // nothing on the near side of the wall may stand between the camera and the car
    clear(cam, on) { for (const o of [...screens.map((s) => s.pic.parent), ...tubes]) o.visible = on && cam.x * o.position.x + cam.z * o.position.z < (R - .5) * R; },
    setPalette(bg) { U.bg.value.set(bg); },
    setLight(k) { U.lit.value = k; line.opacity = k * .85; catcher.material.opacity = .34 * k; tube.color.setScalar(k); screens.forEach((s) => s.pic.material.color.setScalar(k * .92)); frame.color.setScalar(.012); },
  };
}
