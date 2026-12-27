// A small photo studio, only ever seen as reflections in the paint.
import * as THREE from 'three';

export function studioEnv(renderer, colour) {
  const s = new THREE.Scene(), tint = new THREE.Color(colour).lerp(new THREE.Color(.45, .45, .5), .45);
  const wall = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { c: { value: tint } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v;uniform vec3 c;void main(){float h=v.y;vec3 k=mix(c*.32,c*.75,smoothstep(-.05,.12,h));k=mix(k,c*.28,smoothstep(.15,.8,h));gl_FragColor=vec4(k,1.);}',
  }));
  s.add(wall);
  const soft = (w, h, power, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  soft(15, 2.2, 9, 0, 9, 1.5);
  soft(16, .9, 9, 0, 3.6, 10); soft(16, .9, 9, 0, 3.6, -10);
  soft(5, 1.4, 4, 11, 4, 2); soft(5, 1.4, 3, -11, 4.5, -2);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, .015).texture;
  gen.dispose();
  return t;
}
