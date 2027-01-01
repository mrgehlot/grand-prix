// The game's own car, in plain three.js materials: shared by the lap and the garage.
import * as THREE from 'three';
import { loadCar, carGeometry, helmetGeometry, driverGeometry, wheelGeometry, PIV_F, PIV_R, ZF, ZR, RF, RR, TF, TR } from '../../src/render/carmodel.js';
import { liveryTexture, helmetTexture } from '../../src/render/livery.js';
export { loadCar };
const bands = { soft: '#e4002b', wet: '#39b54a' };
let M; const mats = () => M ||= {
  carbon: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .2, side: THREE.DoubleSide }),
  tyre: new THREE.MeshStandardMaterial({ color: '#19191b', roughness: .82 }), rim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .6, side: THREE.DoubleSide }),
  soft: new THREE.MeshStandardMaterial({ color: bands.soft, roughness: .6, side: THREE.DoubleSide }), wet: new THREE.MeshStandardMaterial({ color: bands.wet, roughness: .6, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: .05, metalness: 1 }), suit: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), light: new THREE.MeshBasicMaterial({ color: '#7a0a0a' }),
};
/** painted where the model says paint (alpha 1), bare carbon elsewhere */
export function paint(entry, k = 1, aniso = 8) {
  const t = entry.team, m = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: liveryTexture(entry, k, aniso), roughness: .36, metalness: ['mercedes', 'audi'].includes(t.id) ? .45 : .08, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'vec3 mapped = diffuseColor.rgb; diffuseColor.rgb = mix(vColor.rgb, mapped * mix(vec3(.3), vec3(1.), vColor.rgb), vColor.a);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.6, roughnessFactor, vColor.a);'); };
  m.customProgramCacheKey = () => 'site-paint'; return m;
}
export function buildCar(entry, { level = 2, tex = 1, fine = true, tyre = 'soft', aniso = 8 } = {}) {
  const g = carGeometry(level), m = mats(), root = new THREE.Group(), add = (geo, mat, p = root) => { const o = new THREE.Mesh(geo, mat); p.add(o); return o; }, skin = paint(entry, tex, aniso), halo = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: entry.team.halo, roughness: .4, clearcoat: .8, clearcoatRoughness: .1 }), painted = [add(g.body, skin)];
  add(g.carbon, m.carbon); for (const [geo, P] of [[g.flapsF, PIV_F], [g.flapR, PIV_R]]) { void P; painted.push(add(geo, skin)); }
  const H = add(g.halo, halo); add(g.light, m.light); let head;
  if (fine) { add(g.glass, m.glass); add(driverGeometry(), m.suit); head = add(helmetGeometry(1), new THREE.MeshPhysicalMaterial({ map: helmetTexture(entry), roughness: .25, clearcoat: 1, clearcoatRoughness: .05 })); head.position.set(0, .715, .12); }
  const wheels = [], q = fine ? 1 : 0, F = wheelGeometry(RF, .28, q), R = wheelGeometry(RR, .365, q);
  for (let i = 0; i < 4; i++) { const f = i < 2, l = i % 2 ? -1 : 1, w = new THREE.Group(), spin = new THREE.Group(), G = f ? F : R; w.position.set(l * (f ? TF : TR), f ? RF : RR, f ? ZF : ZR); if (l < 0) w.rotation.y = Math.PI; spin.add(new THREE.Mesh(G.tyre, m.tyre), new THREE.Mesh(G.rim, m.rim)); const b = new THREE.Mesh(G.band, m[tyre]); spin.add(b); w.add(spin); root.add(w); wheels.push({ w, spin, l, f, b }); }
  root.userData = { wheels, setTyre: k => wheels.forEach(w => { w.b.material = m[k]; }), dress: e => { const n = paint(e, tex, aniso), old = painted[0].material; painted.forEach(o => { o.material = n; }); old.dispose(); H.material.color.set(e.team.halo); if (head) { head.material.map = helmetTexture(e); head.material.needsUpdate = true; } } };
  return root;
}
