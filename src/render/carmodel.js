// The car, built from measured sections: 3.4 m wheelbase, 1.9 m wide, 18 inch wheels, moving front and rear flaps (2026-27 rules shape).
// Model axes: +z forward, +y up, +x left. Origin on the road under the centre of mass.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const ZF = 1.846, ZR = -1.554, RF = .353, RR = .36, TF = .80, TR = .76;
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;
const cr = (p0, p1, p2, p3, t) => .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
/** sections: [z, cx, cy, halfWidth, up, down, exponent, undercut] */
function loft(sec, { ring = 40, per = 6, caps = true, dip = null } = {}) {
  const pos = [], idx = [], rows = []; for (let k = 0; k < sec.length - 1; k++) for (let j = 0; j < per; j++) { const t = j / per, g = i => sec[Math.min(sec.length - 1, Math.max(0, i))]; rows.push(sec[0].map((_, c) => cr(g(k - 1)[c], g(k)[c], g(k + 1)[c], g(k + 2)[c], t))); } rows.push(sec.at(-1).slice());
  for (const [z, cx, cy, hw, up, dn, n, uc = 0] of rows) for (let i = 0; i < ring; i++) { const a = i / ring * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n; let x = Math.sign(c) * Math.abs(c) ** e * hw, y = Math.sign(s) * Math.abs(s) ** e; if (y < 0 && uc) x -= Math.sign(x) * uc * Math.min(1, -y * 1.1) * (Math.sign(x) === Math.sign(cx) || !cx ? 1 : 0); y *= y > 0 ? up : dn; if (dip) y = dip(z, x, y + cy) - cy; pos.push(cx + x, cy + y, z); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < ring; i++) { const a = r * ring + i, b = r * ring + (i + 1) % ring, c = a + ring, d = b + ring; idx.push(a, c, b, b, c, d); }
  if (caps) for (const [r, flip] of [[0, 1], [rows.length - 1, 0]]) { const c0 = pos.length / 3; pos.push(rows[r][1], rows[r][2], rows[r][0]); for (let i = 0; i < ring; i++) { const a = r * ring + i, b = r * ring + (i + 1) % ring; flip ? idx.push(c0, a, b) : idx.push(c0, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); fixWinding(g); g.computeVertexNormals(); return g;
}
/** Make sure faces look outward (volume positive). */
function fixWinding(g) { const p = g.attributes.position, ix = g.index.array; let vol = 0; const a = V(), b = V(), c = V(); for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]); vol += a.dot(b.cross(c)); } if (vol < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
/** Wing element along stations [x, y, z(leading edge), chord, angle up, thickness]. */
function wing(st, per = 6, camber = .09, cn = 9) {
  const prof = []; for (let i = 0; i <= cn; i++) { const t = (1 - Math.cos(i / cn * Math.PI)) / 2; prof.push([t, 1]); } for (let i = cn - 1; i > 0; i--) { const t = (1 - Math.cos(i / cn * Math.PI)) / 2; prof.push([t, -1]); }
  const th = t => 5 * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1015 * t ** 4), rows = []; for (let k = 0; k < st.length - 1; k++) for (let j = 0; j < per; j++) { const g = i => st[Math.min(st.length - 1, Math.max(0, i))], t = j / per; rows.push(st[0].map((_, c) => cr(g(k - 1)[c], g(k)[c], g(k + 1)[c], g(k + 2)[c], t))); } rows.push(st.at(-1));
  const pos = [], idx = [], m = prof.length; for (const [x, y, z, c, a, tk] of rows) for (const [t, s] of prof) { const yy = (-camber * 4 * t * (1 - t) + s * th(t) * tk) * c, zz = -t * c, ca = Math.cos(a), sa = Math.sin(a); pos.push(x, y + yy * ca - zz * sa, z + zz * ca + yy * sa); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); } for (const r of [0, rows.length - 1]) for (let i = 1; i < m - 1; i++) r ? idx.push(r * m, r * m + i, r * m + i + 1) : idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); fixWinding(g); g.computeVertexNormals(); return g;
}
const mirror = st => [...st.map(s => [-s[0], ...s.slice(1)]).reverse().filter(s => s[0] !== 0), ...st];
function plate(pts, x, t, bevel = .004) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }); g.rotateY(-Math.PI / 2); g.translate(x + t / 2, 0, 0); return g; } // pts: [z, y]
function flat(pts, y, t) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }); g.rotateX(Math.PI / 2); g.scale(1, 1, 1); g.translate(0, y + t / 2, 0); return g; } // pts: [x, z]
function tube(pts, r, seg = 24, rad = 10, sx = 1, sy = 1) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), g = new THREE.TubeGeometry(c, seg, r, rad); void sx; void sy; return g; }
/** Streamlined rod between two points. */
function arm(a, b, w = .034, t = .011) { const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(1, 1, L, 10, 1); g.scale(t, 1, w); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; }
function clean(g, col) { let o = g.index ? g : mergeVertices(g); for (const k of Object.keys(o.attributes)) if (!['position', 'normal'].includes(k)) o.deleteAttribute(k); if (!o.attributes.normal) o.computeVertexNormals(); o = o.toNonIndexed(); if (col !== undefined) { const c = new THREE.Color(col), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } o.setAttribute('color', new THREE.BufferAttribute(a, 3)); } return o; }
const join = (list, col) => { const a = list.map(g => Array.isArray(g) ? clean(g[0], g[1]) : clean(g, col)); return mergeGeometries(a); };
const both = f => [f(1), f(-1)];
const flipX = g => { const o = g.clone(); o.scale(-1, 1, 1); if (o.index) { const ix = o.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } o.computeVertexNormals(); return o; };
/** Livery atlas: three rows (left side, right side, top), 5.8 m long by 1.45 m. */
export const ATLAS = { z0: -2.75, len: 5.8, h: 1.45 };
function livery(g) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3, nx = (n.getX(i) + n.getX(i + 1) + n.getX(i + 2)) / 3, top = Math.abs(ny) > .8 || Math.abs(ny) > Math.abs(nx) * 1.9; for (let k = i; k < i + 3; k++) { const z = (p.getZ(k) - ATLAS.z0) / ATLAS.len; if (top) { uv[k * 2] = z; uv[k * 2 + 1] = (p.getX(k) / ATLAS.h + .5) / 3; } else { uv[k * 2] = nx > 0 ? 1 - z : z; uv[k * 2 + 1] = (nx > 0 ? 2 : 1) / 3 + Math.min(.999, p.getY(k) / ATLAS.h) / 3; } } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }

/** The body comes from Blender (tools/car.py): 2 is every part in full, 1 is lighter for phones, 0 is for cars far away. */
const parts = {};
export async function loadCar(url = 'car.bin') {
  const b = await (globalThis.__car || fetch(url).then(r => r.arrayBuffer())), n = new DataView(b).getUint32(0, true), o = 4 + n, lin = Uint16Array.from({ length: 256 }, (_, i) => Math.round((i / 255) ** 2.2 * 65535));
  for (const m of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { const [at, c] = m.v, [ia, k, w] = m.i, s = new Int16Array(b, o + at, c * 12), u = new Uint8Array(b, o + at, c * 24), p = new Float32Array(c * 3), nr = new Int16Array(c * 4), col = new Uint16Array(c * 4), uv = new Uint16Array(c * 2), vis = new Int8Array(c * 4), by = new Int8Array(b, o + at, c * 24), su = new Uint16Array(b, o + at, c * 12);
    for (let i = 0; i < c; i++) { for (let a = 0; a < 3; a++) { p[i * 3 + a] = s[i * 12 + a] / 32767 * 3; nr[i * 4 + a] = s[i * 12 + 4 + a]; col[i * 4 + a] = lin[u[i * 24 + 16 + a]]; } col[i * 4 + 3] = u[i * 24 + 19] * 257; vis[i * 4] = by[i * 24 + 6]; vis[i * 4 + 1] = by[i * 24 + 7]; vis[i * 4 + 2] = by[i * 24 + 14]; vis[i * 4 + 3] = by[i * 24 + 15]; if (!vis[i * 4 + 3] && !vis[i * 4] && !vis[i * 4 + 1] && !vis[i * 4 + 2]) { for (let a = 0; a < 3; a++) vis[i * 4 + a] = nr[i * 4 + a] >> 8; vis[i * 4 + 3] = 127; } /* a file without tools/car-shade.mjs: all open */ uv[i * 2] = su[i * 12 + 10]; uv[i * 2 + 1] = su[i * 12 + 11]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('vis', new THREE.BufferAttribute(vis, 4, true)); g.setIndex(new THREE.BufferAttribute(w === 4 ? new Uint32Array(b, o + ia, k) : new Uint16Array(b, o + ia, k), 1)); g.computeBoundingSphere(); parts[m.name] = g; }
}
export const carGeometry = q => Object.fromEntries(['body', 'carbon', 'flapsF', 'flapR', 'halo', 'glass', 'light'].map(k => [k, parts[k + (q === 2 ? '' : q)] || parts[k]]));
// pivots for the moving flaps
export const PIV_F = [0, .13, 2.60], PIV_R = [0, .84, -2.12];

export function helmetGeometry(q = 1) { const s = new THREE.SphereGeometry(.137, q ? 40 : 14, q ? 30 : 10), p = s.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); x *= .92; z *= 1.1; if (y < -.05) { z += .018; y *= .92; } if (z > 0 && y < 0) z *= 1.06; p.setXYZ(i, x, y, z); } s.computeVertexNormals(); return s; }
/** Cockpit interior: shoulders, arms, gloves. Steering wheel is separate because it turns. */
export function driverGeometry() { const suit = '#1a1b20'; return join([[loft([[-.12, 0, .46, .2, .12, .2, 2.6], [.02, 0, .45, .21, .1, .2, 2.6], [.2, 0, .38, .17, .08, .15, 2.4]], { ring: 24, per: 3 }), suit], ...[1, -1].flatMap(s => [[tube([[s * .19, .49, .02], [s * .215, .44, .2], [s * .165, .485, .41]], .042, 14, 10), suit]])]); }
export function steeringWheel() {
  const s = new THREE.Shape(); s.moveTo(-.12, .055); s.quadraticCurveTo(0, .075, .12, .055); s.quadraticCurveTo(.152, .03, .145, -.03); s.quadraticCurveTo(.135, -.078, .1, -.075); s.quadraticCurveTo(.05, -.06, 0, -.062); s.quadraticCurveTo(-.05, -.06, -.1, -.075); s.quadraticCurveTo(-.135, -.078, -.145, -.03); s.quadraticCurveTo(-.152, .03, -.12, .055);
  const b = new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 12 }), L = [[b, '#121316']]; for (const k of [1, -1]) { const g = new THREE.CapsuleGeometry(.019, .07, 6, 12); g.rotateZ(k * -.12); g.translate(k * .139, -.008, .012); L.push([g, '#1f2024']); const h = new THREE.SphereGeometry(.036, 14, 10); h.scale(.85, 1.25, 1.1); h.translate(k * .145, -.01, .006); L.push([h, '#25262b']); }
  const cols = ['#d9202c', '#1fa35a', '#f2c21a', '#2b6fe0', '#e8e8e8', '#e8721a']; cols.forEach((c, i) => { const g = new THREE.CylinderGeometry(.0072, .0072, .008, 14); g.rotateX(Math.PI / 2); g.translate((i % 2 ? 1 : -1) * (.088 + .004 * (i >> 1)), .036 - (i >> 1) * .024, -.01); L.push([g, c]); }); for (const k of [-.045, 0, .045]) { const g = new THREE.CylinderGeometry(.0105, .0115, .014, 18); g.rotateX(Math.PI / 2); g.translate(k, -.043, -.012); L.push([g, '#2d2f35']); }
  return join(L);
}
/** Tyre, coloured sidewall band, and covered 18 inch rim. Axis along x, outer face +x. */
export function wheelGeometry(R, w, q = 1) {
  const h = w / 2, rim = .235, prof = [[rim, -h * .9], [rim + .02, -h * .97], [R * .83, -h * 1.02], [R * .93, -h * .98], [R * .975, -h * .9], [R * .995, -h * .76], [R, -h * .4], [R, 0], [R, h * .4], [R * .995, h * .76], [R * .975, h * .9], [R * .93, h * .98], [R * .83, h * 1.02], [rim + .02, h * .97], [rim, h * .9]], seg = q ? 56 : 20, mk = (p, s = seg) => { const g = new THREE.LatheGeometry(p.map(a => new THREE.Vector2(a[0], a[1])), s); g.rotateZ(-Math.PI / 2); return g; };
  const tyre = clean(mk(prof), '#ffffff'), band = clean(mk([[R * .775, h * 1.03], [R * .82, h * 1.04], [R * .845, h * 1.035]]), '#ffffff'), cover = mk([[0, h * .78], [.05, h * .8], [.06, h * .74], [.14, h * .7], [.2, h * .78], [.226, h * .9], [rim, h * .9]]), inner = mk([[rim, -h * .9], [.2, -h * .6], [.1, -h * .5], [0, -h * .5]]), nut = mk([[0, h * .98], [.02, h * .98], [.026, h * .8]], 6), L = [[cover, '#17181b'], [inner, '#0e0f11'], [nut, '#8d9094']];
  for (let k = 0; k < 10; k++) { const g = new THREE.BoxGeometry(.012, .15, .018); g.translate(h * .76, .135, 0); g.rotateX(k / 10 * Math.PI * 2); L.push([g, '#33363b']); } return { tyre, band, rim: join(L) };
}
