// From the light in the scene to the light on the screen: the method of Gran Turismo 7, worked out once into a small cube of colours,
// so that a phone does one look-up where it did a page of sums. Brightness and colour are handled apart, so a red car stays red in the sun.
//
// The operator follows "Driving Toward Reality" (Yasutomi, Suzuki, Uchimura, SIGGRAPH 2025) and its sample code:
// MIT License. Copyright (c) 2025 Polyphony Digital Inc. Permission is hereby granted, free of charge, to any person obtaining a copy of this software
// and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
// modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
// subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of
// the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
// MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
// DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE.
import * as THREE from 'three';
const mul = (m, v) => [0, 1, 2].map(i => m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2]), ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WIDE = [[.6274039, .3292830, .0433131], [.0690973, .9195404, .0113623], [.0163914, .0880133, .8955953]], BACK = [[1.6604910, -.5876411, -.0728499], [-.1245505, 1.1328999, -.0083494], [-.0181508, -.1005789, 1.1187297]];
const inv = m => { const [[a, b, c], [d, e, f], [g, h, i]] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map(r => r.map(v => v / D)); };
const LMS = [[1688, 2146, 262], [683, 2951, 462], [99, 309, 3688]].map(r => r.map(v => v / 4096)), ICT = [[2048, 2048, 0], [6610, -13613, 7003], [17933, -17390, -543]].map(r => r.map(v => v / 4096)), LMSi = inv(LMS), ICTi = inv(ICT);
// 1 in the scene is 100 candela a square metre; the curve below is the eye's own (SMPTE ST 2084)
const m1 = .1593017578125, m2 = 78.84375, c1 = .8359375, c2 = 18.8515625, c3 = 18.6875, pq = v => { const y = Math.max(0, v / 100) ** m1; return ((c1 + c2 * y) / (1 + c3 * y)) ** m2; }, unpq = v => { const p = Math.max(0, v) ** (1 / m2); return 100 * (Math.max(0, p - c1) / (c2 - c3 * p)) ** (1 / m1); };
const split = c => mul(ICT, mul(LMS, c).map(pq)), whole = u => mul(LMSi, mul(ICTi, u).map(unpq));
const P = 2.5, AL = .25, MID = .538, LIN = .444, TOE = 1.28, k = (LIN - 1) / (AL - 1), kA = P * LIN + P * k, kB = -P * k * Math.exp(LIN / k), kC = -1 / (k * P);
export const curve = x => { if (x <= 0) return 0; if (x >= LIN * P) return kA + kB * Math.exp(x * kC); const w = ss(x, 0, MID); return (1 - w) * MID * (x / MID) ** TOE + w * x; };
const TOP = split([P, P, P])[0], srgb = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
/** scene light in, screen value 0 to 1 out */
export function film(rgb) { const c = mul(WIDE, rgb).map(v => Math.max(0, v)), u = split(c), sk = c.map(curve), s = 1 - ss(u[0] / TOP, .98, 1.16), w = whole([split(sk)[0], u[1] * s * RICH, u[2] * s * RICH]); let o = mul(BACK, sk.map((v, i) => Math.min(P, .4 * v + .6 * w[i]))).map(v => srgb(Math.min(1, Math.max(0, v / P))));
  const l = .2126 * o[0] + .7152 * o[1] + .0722 * o[2], g = ss(l, .1, .8); /* a little of the film look the game already had: cool in the shade, warm in the light */ o = o.map((v, i) => { v = v + (v * v * (3 - 2 * v) - v) * .22; const t = [.985, .998, 1.022][i] * (1 - g) + [1.014, 1, .978][i] * g, e = ss(l, .82, 1); return v * (t + (1 - t) * e); }); return o.map(v => Math.min(1, Math.max(0, v))); }
/** stronger colour than the original, for small screens outdoors */
const RICH = 1.28;
export const N = 32, LO = -9, HI = 6.5, GAIN = 1.52;
let cube; /** the cube of colours: each side runs over the logarithm of the light */
export function filmCube() { if (cube) return cube; const a = new Uint8Array(N ** 3 * 4), at = i => 2 ** (LO + (HI - LO) * i / (N - 1)) - 2 ** LO; let j = 0; for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { const c = film([at(r) * GAIN, at(g) * GAIN, at(b) * GAIN]); a[j++] = c[0] * 255 + .5; a[j++] = c[1] * 255 + .5; a[j++] = c[2] * 255 + .5; a[j++] = 255; } cube = new THREE.Data3DTexture(a, N, N, N); cube.format = THREE.RGBAFormat; cube.type = THREE.UnsignedByteType; cube.minFilter = cube.magFilter = THREE.LinearFilter; cube.unpackAlignment = 1; cube.needsUpdate = true; return cube; }
export const FILM = `uniform mediump sampler3D tFilm; vec3 film(vec3 x){ return texture(tFilm, (log2(max(x, 0.) + ${(2 ** LO).toFixed(8)}) - (${LO.toFixed(1)})) * ${((N - 1) / N / (HI - LO)).toFixed(8)} + ${(.5 / N).toFixed(8)}).rgb; }`;
