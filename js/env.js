// Two small scenes, only ever seen as reflections in the paint: a photo studio and an open sky.
import * as THREE from 'three';

const bake = (renderer, s, blur) => { const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, blur).texture; gen.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t; };
const dome = (uniforms, body) => new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 v;uniform vec3 a,b,c;uniform vec3 d;void main(){vec3 n=normalize(v);float h=n.y;vec3 k;${body}gl_FragColor=vec4(k,1.);}` }));
const V = (value) => ({ value });

export function studioEnv(renderer, colour) {
  const s = new THREE.Scene(), tint = new THREE.Color(.17, .18, .20).lerp(new THREE.Color(colour).multiplyScalar(4), .3);
  // a dark floor and a bright wall that falls away: the hard line between them is what shapes the flanks
  s.add(dome({ a: V(tint), b: V(tint), c: V(tint), d: V(new THREE.Vector3()) }, 'k=h<0.?a*mix(.16,.30,smoothstep(-.5,-.02,h)):mix(a*.62,a*.10,smoothstep(.0,.55,h));k=mix(a*.24,k,smoothstep(-.015,.02,h));'));
  const soft = (w, h, power, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power * .985, power * .96), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  soft(13, 2.2, 5, 0, 9.5, 2.2); soft(13, .5, 9, 0, 9.5, -2.6); // overhead: one wide, one narrow
  soft(17, .7, 12, 0, 4.6, 10); soft(17, .7, 12, 0, 4.6, -10); // long tubes either side
  soft(1.3, 5, 6, 12, 3.4, 5); soft(1.3, 5, 6, 12, 3.4, -5); soft(1.3, 5, 5, -12, 3.6, 4.5); soft(1.3, 5, 5, -12, 3.6, -4.5);
  return bake(renderer, s, .008);
}

export function skyEnv(renderer, w) {
  const s = new THREE.Scene(), C = (x) => new THREE.Color(x), sun = new THREE.Vector3(-22, 34, -30).normalize();
  const m = dome({ a: V(C(w.haze)), b: V(C(w.sky).lerp(C('#c9d3da'), .45)), c: V(C(w.ground).lerp(C('#5d5852'), .8).multiplyScalar(.7)), d: V(sun) }, 'k=mix(a*1.05,b*.95,smoothstep(.0,.6,h));k+=vec3(1.,.93,.8)*(pow(max(dot(n,d),0.),60.)*3.+smoothstep(.9965,.998,dot(n,d))*40.);k=mix(c,k,smoothstep(-.03,.03,h));');
  s.add(m);
  return bake(renderer, s, .006);
}
