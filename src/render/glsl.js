// Shared shader pieces: air between you and the hills, shade from the forest beyond the live shadows, wet roads.
import * as THREE from 'three';
export const U = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uHaze: { value: new THREE.Color(.6, .7, .8) }, uHazeSun: { value: new THREE.Color(1, .8, .6) }, uDens: { value: .00035 }, uNear: { value: new THREE.Vector4(0, 0, 0, 60) }, uCloudT: { value: null }, uCloudO: { value: new THREE.Vector3() }, uProbe: { value: null }, uProbeOn: { value: 0 }, uSSR: { value: 0 }, uCut: { value: 1 } };
/** Soft patches of cloud, tiling, that drift over the circuit as shade. */
export function cloudMap() { if (U.uCloudT.value) return; const N = 256, a = new Uint8Array(N * N * 4), g = (s, P) => { const r = Array.from({ length: P * P }, (_, i) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }); return (x, y) => { const u = x * P, v = y * P, i = Math.floor(u), j = Math.floor(v), f = (t => t * t * (3 - 2 * t))(u - i), h = (t => t * t * (3 - 2 * t))(v - j), q = (a, b) => r[((b + P) % P) * P + ((a + P) % P)]; return (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - h) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * h; }; }, L = [g(1, 4), g(2, 9), g(3, 19), g(4, 41)]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, k = (L[0](u, v) * .5 + L[1](u, v) * .28 + L[2](u, v) * .15 + L[3](u, v) * .07) * 255, i = (y * N + x) * 4; a[i] = a[i + 1] = a[i + 2] = k; a[i + 3] = 255; } const t = new THREE.DataTexture(a, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uCloudT.value = t; }
export const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ return vn(p) * .5 + vn(p * 2.03 + 7.1) * .25 + vn(p * 4.1 + 3.3) * .15 + vn(p * 8.2 + 1.7) * .1; }`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogView;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vFogView = mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogView; uniform float fogDensity; uniform vec3 uSun, uHaze, uHazeSun; uniform float uDens;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
 float fl = length(vFogView); vec3 fd = (vec4(vFogView / fl, 0.) * viewMatrix).xyz; float fs = pow(max(dot(fd, uSun), 0.), 5.); float fa = 1. - exp(-pow(fl * uDens, 1.15)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uHaze, uHazeSun, fs * .75), fa);
#endif`;
/** Adds the shared uniforms, and any code, to a stock material. */
export function patch(m, { uniforms = {}, vp = '', v = '', fp = '', color = '', normal = '', rough = '', shade = '', emis = '', key = '', probe = 0, coat = 0, out = '', spec = '' } = {}) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vp).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet, uRain, uTime, uSSR, uProbeOn; uniform vec4 uNear; uniform sampler2D uCloudT; uniform vec3 uCloudO; uniform samplerCube uProbe;\n' + fp).replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emis);
    { const L = C.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\(([^;]*);/g, 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow($1; directLight.color *= 1. - uCloudO.z * smoothstep(.44, .60, texture2D(uCloudT, (cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz).xz * .00048 + uCloudO.xy).r);' + (shade ? 'directLight.color *= ' + shade + ';' : '')); f = f.replace('#include <lights_fragment_begin>', L); }
    if (coat) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoatF0 = vec3(' + coat.toFixed(3) + ' + .05 * uWet);'); if (probe || spec) f = f.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + spec + (probe ? `{ vec3 pr = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance = mix(radiance, textureLod(uProbe, pr, 1. + 6.5 * pow(material.roughness, .65)).rgb, uProbeOn);
 #ifdef USE_CLEARCOAT
 pr = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); clearcoatRadiance = mix(clearcoatRadiance, textureLod(uProbe, pr, 6.5 * pow(material.clearcoatRoughness, .65) - .6).rgb, uProbeOn);
 #endif
 }` : ''));
    if (out) f = f.replace('#include <fog_fragment>', '#include <fog_fragment>\n' + out); s.fragmentShader = f; m.userData.shader = s; };
  m.customProgramCacheKey = () => key + color.length + normal.length + rough.length + v.length + shade.length + emis.length + fp.length + probe + coat + out.length + spec.length; return m;
}
