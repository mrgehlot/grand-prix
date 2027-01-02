// Pictures at a quarter of their size in memory. The graphics chip itself turns a drawn picture into ASTC blocks, the packed form that it can read directly, so it also fetches less each frame.
// One block is 4 x 4 points: two colours, found along the line on which the colours of the block differ most, and for each point one of eight steps between them.
import * as THREE from 'three';
const VS = '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t; uniform int lod; out uvec4 o;
vec3 dark(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, .0031308), vec3(1. / 2.4)) - .055, step(.0031308, c)); } // the chip reads the picture as light; the blocks hold it as sRGB
void main(){ ivec2 b = ivec2(gl_FragCoord.xy) * 4, m = textureSize(t, lod) - 1; vec3 p[16], mid = vec3(0.), lo = vec3(1.), hi = vec3(0.);
 for (int i = 0; i < 16; i++) { p[i] = dark(texelFetch(t, min(b + ivec2(i & 3, i >> 2), m), lod).rgb); mid += p[i]; lo = min(lo, p[i]); hi = max(hi, p[i]); } mid /= 16.;
 vec3 x = vec3(0.), y = vec3(0.); for (int i = 0; i < 16; i++) { vec3 d = p[i] - mid; x += d * d; y += d.xyz * d.yzx; } // xx yy zz, xy yz zx
 mat3 C = mat3(x.x, y.x, y.z, y.x, x.y, y.y, y.z, y.y, x.z); vec3 a = hi - lo + 1e-4; if (y.x + y.z < 0. && x.x > x.y) a = vec3(a.x, -a.y, a.z); for (int k = 0; k < 6; k++) { vec3 n = C * a; float l = length(n); if (l > 1e-9) a = n / l; } a = normalize(a);
 float u = 1e9, v = -1e9; for (int i = 0; i < 16; i++) { float s = dot(p[i] - mid, a); u = min(u, s); v = max(v, s); }
 vec3 e = clamp(mid + a * u, 0., 1.), f = clamp(mid + a * v, 0., 1.);
 // once more, with the steps known, the two colours that fit them best
 { float aa = 0., ab = 0., bb = 0.; vec3 pa = vec3(0.), pb = vec3(0.), d = f - e; float l = max(dot(d, d), 1e-9); for (int i = 0; i < 16; i++) { float w = floor(clamp(dot(p[i] - e, d) / l, 0., 1.) * 7. + .5) / 7.; aa += (1. - w) * (1. - w); ab += w * (1. - w); bb += w * w; pa += p[i] * (1. - w); pb += p[i] * w; } float q = aa * bb - ab * ab; if (q > 1e-4 && dot(d, d) > 1e-4) { e = clamp((pa * bb - pb * ab) / q, 0., 1.); f = clamp((pb * aa - pa * ab) / q, 0., 1.); } }
 uvec3 E = uvec3(e * 255. + .5), F = uvec3(f * 255. + .5); if (F.x + F.y + F.z < E.x + E.y + E.z) { uvec3 s = E; E = F; F = s; } // the darker one comes first
 vec3 g = vec3(E) / 255., d = vec3(F) / 255. - g; float l = max(dot(d, d), 1e-9); uvec2 W = uvec2(0u);
 for (int i = 0; i < 16; i++) { uint w = uint(clamp(dot(p[i] - g, d) / l, 0., 1.) * 7. + .5); for (int k = 0; k < 3; k++) { int at = 63 - (3 * i + k); uint q = (w >> uint(k)) & 1u; if (at > 31) W.y |= q << uint(at - 32); else W.x |= q << uint(at); } }
 o = uvec4(83u | 8u << 13 | E.x << 17 | F.x << 25, F.x >> 7 | E.y << 1 | F.y << 9 | E.z << 17 | F.z << 25, F.z >> 7 | W.x, W.y); }`;
/** r: the renderer, set by Stage. touch: a phone or tablet, where memory is short. */
export const squeeze = { r: null, touch: false };
const kit = new WeakMap();
function tools(gl) { let k = kit.get(gl); if (k !== undefined) return k; k = null; if (gl.getExtension('WEBGL_compressed_texture_astc')) { const sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (gl.getProgramParameter(p, gl.LINK_STATUS)) k = { p, t: gl.getUniformLocation(p, 't'), lod: gl.getUniformLocation(p, 'lod'), va: gl.createVertexArray() }; } kit.set(gl, k); return k; }
/** canvas in, texture out. The canvas is emptied, because its memory counts too. Where the chip has no ASTC, an ordinary texture comes back. */
export function pack(c, aniso = 8) {
  const r = squeeze.r, gl = r?.getContext(), k = squeeze.touch && gl && !gl.isContextLost() && tools(gl); let t;
  if (!k) { t = new THREE.CanvasTexture(c); if (squeeze.touch) t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; }; } else {
    const w = c.width, h = c.height, src = gl.createTexture(), out = gl.createTexture(), fb = gl.createFramebuffer(), n = Math.floor(Math.log2(Math.max(w, h))) + 1, mips = [];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); c.width = c.height = 1;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, out); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, w + 3 >> 2, h + 3 >> 2); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0);
    gl.useProgram(k.p); gl.uniform1i(k.t, 0); gl.bindVertexArray(k.va); for (const q of [gl.BLEND, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(q); gl.colorMask(true, true, true, true); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    for (let i = 0; i < n; i++) { const a = Math.max(1, w >> i), b = Math.max(1, h >> i), x = a + 3 >> 2, y = b + 3 >> 2, d = new Uint32Array(x * y * 4); gl.viewport(0, 0, x, y); gl.uniform1i(k.lod, i); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, x, y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d); mips.push({ data: new Uint8Array(d.buffer), width: a, height: b }); }
    gl.deleteFramebuffer(fb); gl.deleteTexture(src); gl.deleteTexture(out); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); r.resetState();
    t = new THREE.CompressedTexture(mips, w, h, THREE.RGBA_ASTC_4x4_Format, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.onUpdate = () => { for (const m of mips) m.data = null; t.onUpdate = null; };
  } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
