// Pictures in between. When the chip can draw only 30 pictures a second, the game still knows where the camera and every car are 60 times a second.
// So each second picture is made from the last one: every point of the screen asks which point of that picture has moved here.
// First guess: the thing seen here is as far away as what was seen here before. On a road, and on a car you follow, that is exactly right at once,
// because both look the same from one moment to the next. Each guess is checked by moving it forward again; what misses is stepped back by the miss.
// What was hidden behind a car has no answer; there the last picture is shown as it was, which beside a car on a road is the same road.
// A car's shadow and the dark under it travel with the car, not with the road, or they would shake 30 times a second.
// The idea of moving finished pictures with depth and motion follows Mob-FGSR (Zhejiang University and OPPO, SIGGRAPH 2024); this is our own way of doing it, without their code.
import * as THREE from 'three'; import { U } from './glsl.js'; const v = x => ({ value: x }), M = () => new THREE.Matrix4(), list = (n, f) => v(Array.from({ length: n }, f));
export const betweenUniforms = n => ({ tL: v(null), bnf: v(new THREE.Vector2()), nowVP: v(M()), nowInv: v(M()), lastVP: v(M()), cNow: list(n, M), nInv: list(n, M), cOld: list(n, M), nAt: list(n, () => new THREE.Vector3()), uSunB: U.uSun });
// tL.a holds the distance of every point
export const between = n => `uniform sampler2D tL; uniform mat4 nowVP, nowInv, lastVP, cNow[${n}], nInv[${n}], cOld[${n}]; uniform vec3 nAt[${n}], uSunB; uniform vec2 bnf;
      float dep(float z){ return bnf.y / (bnf.y - bnf.x) * (1. - bnf.x / z); } vec2 scr(mat4 m, vec3 w){ vec4 p = m * vec4(w, 1.); return p.w < .05 ? vec2(-9.) : p.xy / p.w * .5 + .5; }
      // is this point, in the car's own space, part of the car or of its shadow? For the ground: does the way to the sun go through the car?
      bool way(vec3 l, vec3 q, vec3 lo, vec3 hi){ vec3 a = (lo - l) * q, b = (hi - l) * q, n = min(a, b), f = max(a, b); return min(f.x, min(f.y, f.z)) > max(max(n.x, max(n.y, n.z)), 0.); }
      bool on(vec3 l, vec3 s){ if (l.y < .035 && l.y > -.25) { vec3 q = 1. / (s + vec3(1e-4)); return way(l, q, vec3(-1.08, -.1, -2.1), vec3(1.08, .72, 2.95)) || way(l, q, vec3(-.62, -.1, -2.95), vec3(.62, .98, -2.)); } return abs(l.x) < 1.08 && l.y >= .035 && l.y < 1.25 && abs(l.z - .05) < 3.3; }
      // where a point of the last picture is now
      bool car, by; float far(vec2 u){ ivec2 s = textureSize(tL, 0); return texelFetch(tL, clamp(ivec2(u * vec2(s)), ivec2(0), s - 1), 0).a; }
      vec3 gone(vec2 u){ car = by = false; vec4 w = invVP * vec4(vec3(u, dep(far(u))) * 2. - 1., 1.); w /= w.w; for (int i = 0; i < ${n}; i++) { if (i >= nCar) break; vec3 e = w.xyz - cAt[i]; if (dot(e, e) > 30.) continue; by = true; vec3 l = (cInv[i] * w).xyz; if (on(l, mat3(cInv[i]) * uSunB)) { car = true; w.xyz = (cNow[i] * vec4(l, 1.)).xyz; break; } } vec4 p = nowVP * w; return vec3(p.xy / p.w * .5 + .5, p.w); }
      // where a point seen here now, z metres away, was in the last picture
      vec2 was(vec2 u, float z){ vec4 w = nowInv * vec4(vec3(u, dep(z)) * 2. - 1., 1.); w /= w.w; for (int i = 0; i < ${n}; i++) { if (i >= nCar) break; vec3 e = w.xyz - nAt[i]; if (dot(e, e) > 30.) continue; vec3 l = (nInv[i] * w).xyz; if (on(l, mat3(nInv[i]) * uSunB)) { w.xyz = (cOld[i] * vec4(l, 1.)).xyz; break; } } return scr(lastVP, w.xyz); }
      const vec2 LO = vec2(.0005), HI = vec2(.9995);
      vec2 moved(vec2 uv){ vec2 u = clamp(was(uv, far(uv)), LO, HI), at = u; float best = 9.; bool c = false, b = false; for (int i = 0; i < 3; i++) { vec3 g = gone(u); vec2 e = uv - g.xy; float m = dot(e, e); if (m < best) { best = m; at = u; c = car; b = by; } if (m < 4e-7) break; u = clamp(i == 0 ? was(uv, g.z) : u + e * .7, LO, HI); }
        if (b && best > 1.2e-5) return uv; /* right beside a car the colours hold a little of the car: look around, and if it is there, take the last picture as it was */
        if (!c) { float z = far(at) * .85; for (int i = 0; i < 4; i++) { vec2 q = clamp(at + px * 4. * vec2(i < 2 ? -1. : 1., i == 0 || i == 3 ? -1. : 1.), LO, HI); if (far(q) < z || b) { gone(q); if (car) return uv; } } } return at; }`;
export function aimBetween(B, S, cam, cars, last) { cam.updateMatrixWorld(); B.nowVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); B.nowInv.value.copy(B.nowVP.value).invert(); B.lastVP.value.copy(S.invVP.value).invert(); B.tL.value = last; B.bnf.value.set(cam.near, cam.far);
  cars.forEach((c, i) => { B.cNow.value[i].copy(c.now); B.nInv.value[i].copy(c.now).invert(); B.cOld.value[i].copy(S.cInv.value[i]).invert(); B.nAt.value[i].setFromMatrixPosition(c.now); }); }
