// OSM ways -> ordered closed centreline in local metres (x east, z south), resampled.
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync(new URL('./osm.json', import.meta.url)));
export const O = { lat: 50.4365, lon: 5.968 };
const mLat = 111229, mLon = 111320 * Math.cos(O.lat * Math.PI / 180) * 1.0024;
export const toXZ = g => [(g.lon - O.lon) * mLon, -(g.lat - O.lat) * mLat];
export const toLL = (x, z) => [O.lat - z / mLat, O.lon + x / mLon];
const skip = /Pit Lane|Moto|Kart/;
const ways = d.elements.filter(e => e.tags?.highway === 'raceway' && e.tags.sport === 'motor' && !skip.test(e.tags.name || ''))
  .map(e => ({ id: e.id, name: e.tags.name || '', p: e.geometry.map(toXZ) }));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
let cur = ways.find(w => w.name === 'La Source'); const first = cur, order = [cur];
const left = new Set(ways); left.delete(cur);
for (;;) {
  const end = cur.p.at(-1); const next = [...left].find(w => dist(w.p[0], end) < 0.5);
  if (!next) break; order.push(next); left.delete(next); cur = next;
}
export const closed = dist(cur.p.at(-1), first.p[0]);
export const unused = [...left].map(w => w.id + w.name);
const raw = []; export const marks = [];
for (const w of order) { if (w.name) marks.push({ name: w.name, at: raw.length }); raw.push(...w.p.slice(0, -1)); }
export const rawPts = raw;
// Centripetal Catmull-Rom through nodes, then even resample
export function spline(pts, step) {
  const n = pts.length, fine = [], src = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t0 = 0, t1 = t0 + Math.sqrt(dist(p0, p1)), t2 = t1 + Math.sqrt(dist(p1, p2)), t3 = t2 + Math.sqrt(dist(p2, p3));
    const k = Math.max(2, Math.ceil(dist(p1, p2) / 0.5));
    for (let j = 0; j < k; j++) {
      const t = t1 + (t2 - t1) * j / k, L = (a, b, ta, tb) => [0, 1].map(c => (tb - t) / (tb - ta) * a[c] + (t - ta) / (tb - ta) * b[c]);
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      fine.push(L(L(A1, A2, t0, t2), L(A2, A3, t1, t3), t1, t2)); src.push(i + j / k);
    }
  }
  const S = [0]; for (let i = 1; i <= fine.length; i++) S.push(S[i - 1] + dist(fine[i - 1], fine[i % fine.length]));
  const len = S.at(-1), m = Math.round(len / step), out = [], os = []; let k = 0;
  for (let i = 0; i < m; i++) { const s = len * i / m; while (S[k + 1] < s) k++; const f = (s - S[k]) / (S[k + 1] - S[k]), a = fine[k], b = fine[(k + 1) % fine.length]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); os.push(src[k]); }
  return { pts: out, len, src: os };
}
if (process.argv[1]?.endsWith('centerline.mjs')) { const s = spline(raw, 10); console.log('ways', order.length, 'gap', closed, 'unused', unused, 'nodes', raw.length, 'len', s.len); console.log(order.map(w=>w.name||w.id).join(' > ')); }
