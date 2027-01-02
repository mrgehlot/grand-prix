// What makes a car look solid and painted: shade where its own parts hide the sky, reflections that stop where the car itself is in the way,
// metal flakes under the clear coat, and carbon cloth. The openness of every corner is worked out beforehand by tools/car-shade.mjs.
import * as THREE from 'three';
/** shared by all cars: the flakes, and where the live surroundings were photographed from (w: height of the road there) */
export const PU = { uFlake: { value: null }, uEye: { value: new THREE.Vector4(0, -1e6, 0, 0) } };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** tiny mirrors, each leaning its own way */
export function flakes(N = 256) { if (PU.uFlake.value) return; const a = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const u = rnd() * 6.2832, r = Math.pow(rnd(), 1.6) * 127; a[i * 4] = 128 + Math.cos(u) * r; a[i * 4 + 1] = 128 + Math.sin(u) * r; a[i * 4 + 2] = rnd() * 255; a[i * 4 + 3] = 255; } const t = new THREE.DataTexture(a, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; PU.uFlake.value = t; }
export const VIS = {
  vp: 'attribute vec4 vis; varying vec4 vVis;',
  v: `{ vec3 q = vis.xyz;
 #ifdef USE_INSTANCING
  q = mat3(instanceMatrix) * q;
 #endif
  vVis = vec4(normalMatrix * q, vis.w); }`,
  fp: `varying vec4 vVis; uniform vec4 uEye;
 // the road is a mirror image only from where the picture was taken: aim at the spot on the road that the ray really meets
 vec3 aim(vec3 R, vec3 w){ vec3 d = w - uEye.xyz; float k = smoothstep(9., 5., length(d)); if (R.y > -.02 || k <= 0.) return R; vec3 h = d + R * min((w.y - uEye.w) / -R.y, 40.); return normalize(mix(R, normalize(h), k)); }`,
  // how open is it straight ahead, and along the mirror ray? Light that bounces between coloured panels keeps their colour (Jimenez 2016).
  ao: `{ vec3 gN = normalize(geometryNormal); float vO = clamp(dot(vVis.xyz, gN), 0., 1.), vA = clamp(vVis.w, .04, 1.); vec3 vT = vVis.xyz - gN * vO, al = clamp(diffuseColor.rgb, 0., 1.);
  vec3 many = max(vec3(vA), ((vA * (2.0404 * al - .3324) + (-4.7951 * al + .6417)) * vA + (2.7552 * al + .6903)) * vA); reflectedLight.indirectDiffuse *= many;
  float sO = smoothstep(.02, .85, vO + dot(vT, reflect(-geometryViewDir, gN))); reflectedLight.indirectSpecular *= mix(max(sO, .05), vA, material.roughness * .6);
 #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= max(.05, smoothstep(.02, .85, vO + dot(vT, reflect(-geometryViewDir, geometryClearcoatNormal))));
 #endif
 }` };
/** k: how much metal is in the paint, 0 to 1 */
export const flake = k => ({ uniforms: PU, fp: 'uniform sampler2D uFlake;',
  color: `{ float nv = abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= 1.06 - ${(.16 + .34 * k).toFixed(3)} * clamp(vColor.a, 0., 1.) * pow(max(0., 1. - nv), 1.6); }`,
  normal: `{ vec3 fl = texture2D(uFlake, vMapUv * vec2(26., 19.5), -.6).rgb * 2. - 1.; normal = normalize(normal + vec3(fl.xy, 0.) * ${(.05 + .17 * k).toFixed(3)} * vColor.a); }` });
/** carbon cloth: threads two over, two under, seen only from close by */
export const cloth = { vp: 'varying vec3 vPm, vNm;', v: 'vPm = position; vNm = abs(normal);', fp: 'varying vec3 vPm, vNm; float gCl;',
  color: `{ vec2 c = (vNm.y > max(vNm.x, vNm.z) ? vPm.xz : vNm.x > vNm.z ? vPm.zy : vPm.xy) * 190.; float aa = max(fwidth(c.x), fwidth(c.y)); gCl = 0.; if (aa < .9) { vec2 f = fract(c) - .5; float up = step(2., mod(floor(c.x) + floor(c.y), 4.)); float th = up > .5 ? f.x : f.y; gCl = (up * 2. - 1.) * (1. - 2.4 * th * th) * smoothstep(.9, .25, aa); } diffuseColor.rgb *= 1. + .45 * gCl; }`,
  rough: 'roughnessFactor = clamp(roughnessFactor + .13 * gCl, .05, 1.);' };
