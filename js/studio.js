// The showroom: a seamless backdrop, and a turntable.
import * as THREE from 'three';

export function createStudio() {
  const group = new THREE.Group();
  const U = { bg: { value: new THREE.Color() }, lit: { value: 0 } };
  // floor and wall share one colour where they meet, so there is no visible corner
  const shade = 'uniform vec3 bg;uniform float lit;vec3 room(float d,float h){vec3 k=mix(bg*1.06,bg*.8,smoothstep(1.5,13.,d));k=mix(k,bg*.98,smoothstep(.5,7.,h));return mix(vec3(.004,.006,.007),k,lit);}';
  const dither = 'gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;';
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(25.7, 25.7, 32, 64, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying float h;void main(){h=(modelMatrix*vec4(position,1.)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying float h;${shade}void main(){gl_FragColor=vec4(room(25.,max(h,0.)),1.);\n#include <colorspace_fragment>\n${dither}}` }));
  wall.position.y = 14; wall.renderOrder = -5; group.add(wall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;${shade}void main(){gl_FragColor=vec4(room(length(p),0.),1.);\n#include <colorspace_fragment>\n${dither}}` }));
  floor.position.y = -.004; floor.renderOrder = -4; group.add(floor);

  // the same floor again, laid thinly over the mirrored car so that it shows through as a reflection
  const gloss = new THREE.Mesh(new THREE.CircleGeometry(7.6, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, k: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float k;${shade}void main(){float d=length(p);gl_FragColor=vec4(room(d,0.),1.-.34*k*(1.-smoothstep(2.,7.6,d)));\n#include <colorspace_fragment>\n}` }));
  gloss.renderOrder = -3; group.add(gloss);
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.ShadowMaterial({ opacity: .3 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = .004; catcher.receiveShadow = true; group.add(catcher);

  const twin = new THREE.PerspectiveCamera(), FLIP = new THREE.Matrix4().makeScale(1, -1, 1); twin.matrixWorldAutoUpdate = false;

  // turntable
  const line = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const ring = (a, b) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 160), line); m.rotation.x = -Math.PI / 2; m.position.y = .01; group.add(m); }; ring(3.10, 3.135); ring(3.36, 3.368);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .010).rotateX(-Math.PI / 2), line, 120), O = new THREE.Object3D();
  for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2; O.position.set(Math.cos(a) * 3.24, .01, Math.sin(a) * 3.24); O.rotation.y = -a; O.scale.x = i % 10 ? .6 : 1.4; O.updateMatrix(); ticks.setMatrixAt(i, O.matrix); } group.add(ticks);

  return {
    group,
    // Draws the room, then the car upside down as seen in the floor, then the car itself. The reflection uses the very same materials, so it needs nothing extra from the graphics card.
    render(renderer, scene, camera, car, k, hide) {
      const gl = renderer.getContext(); gloss.visible = k > .01; if (!gloss.visible) { renderer.autoClear = true; renderer.render(scene, camera); return; }
      if (!this.turn) { const set = gl.frontFace.bind(gl); let now = gl.CCW, over = false; const other = (m) => (m === gl.CW ? gl.CCW : gl.CW); gl.frontFace = (m) => { now = m; set(over ? other(m) : m); }; this.turn = (on) => { over = on; gl.frontFace(now); }; } // a mirror swaps inside and outside
      const rest = group.children.filter((o) => o !== wall && o !== floor && o.visible); gloss.material.uniforms.k.value = k; renderer.autoClear = true;
      car.visible = false; rest.forEach((o) => { o.visible = false; }); renderer.render(scene, camera);
      renderer.autoClear = false; group.visible = false; car.visible = true; const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
      camera.updateMatrixWorld(); twin.projectionMatrix.copy(camera.projectionMatrix); twin.projectionMatrixInverse.copy(camera.projectionMatrixInverse); twin.matrixWorld.multiplyMatrices(FLIP, camera.matrixWorld); twin.matrixWorldInverse.copy(twin.matrixWorld).invert();
      this.turn(true); renderer.render(scene, twin); this.turn(false);
      hide.forEach((o, i) => { o.visible = was[i]; }); group.visible = true; rest.forEach((o) => { o.visible = true; }); wall.visible = floor.visible = false; renderer.clearDepth(); renderer.render(scene, camera); wall.visible = floor.visible = true; renderer.autoClear = true;
    },
    setPalette(bg) { U.bg.value.set(bg); },
    setLight(k) { U.lit.value = k; line.opacity = k * .85; catcher.material.opacity = .34 * k; },
  };
}
