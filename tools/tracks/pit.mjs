// The pit lane every circuit file carries. side and box: 1 is left of travel, -1 is right.
//   path   [[x, z, y], ...] every 5 m, from leaving the road to rejoining it
//   hw     half the width of the lane, metres    limit  km/h
//   sIn, sOut  metres along the centreline where the lane leaves and rejoins the road
//   line   [from, to] metres along the path where the speed limit holds
//   boxes  [metres along the path of the first team's box, metres between teams]; the box of team k is at boxes[0] + k * boxes[1]
//   box    which side of the lane the garages are on
const r2 = v => Math.round(v * 100) / 100;
export function resample(p, st = 5) { const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = S.at(-1), m = Math.round(L / st), o = []; let k = 0; for (let i = 0; i <= m; i++) { const s = L * i / m; while (k < p.length - 2 && S[k + 1] < s) k++; const f = (s - S[k]) / ((S[k + 1] - S[k]) || 1); o.push([0, 1].map(c => p[k][c] + (p[k + 1][c] - p[k][c]) * f)); } return o; }
/** t: Track; pts: the lane as [x, z] points. from, to: the stretch beside the garages, metres along the path; found by itself when left out */
export function lane(t, pts, { side, box = side, limit = 80, teams = 11, hw = 3.6, gap, from, to }) {
  let p = resample(pts); for (let k = 0; k < 3; k++) p = p.map((q, i) => i && i < p.length - 1 ? [0, 1].map(c => (p[i - 1][c] + 2 * q[c] + p[i + 1][c]) / 4) : q); p = resample(p);
  // the height of the lane: the road's, where it is beside the road, or the ground's further off
  const at = p.map(([x, z]) => { const o = t.locate(x, z, {}); return { s: o.s, d: o.d, i: o.i, y: t.height(o) }; }), raw = at.map(a => a.y), y = raw.map((_, i) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const v = raw[Math.min(raw.length - 1, Math.max(0, i + k))], g = Math.exp(-k * k / 8); s += v * g; w += g; } return s / w; });
  // the longest straight part is where the garages are
  const dir = p.map((_, i) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }), bend = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (from === undefined) { let best = [0, 0]; for (let a = 0; a < p.length; a++) { let b = a; while (b + 1 < p.length && bend(dir[b + 1], dir[a]) < .11) b++; if (b - a > best[1] - best[0]) best = [a, b]; } from = best[0] * 5; to = best[1] * 5; }
  gap ||= Math.min(16, (to - from - 40) / teams); const first = (from + to) / 2 - gap * (teams - 1) / 2; return { side, path: p.map((q, i) => [r2(q[0]), r2(q[1]), r2(y[i])]), hw, limit, sIn: r2(at[0].s), sOut: r2(at.at(-1).s), line: [Math.max(10, r2(first - 40)), Math.min(p.length * 5 - 15, r2(first + gap * (teams - 1) + 40))], boxes: [r2(first), r2(gap)], box };
}
