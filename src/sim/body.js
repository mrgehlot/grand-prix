// Ties a car to the circuit: surfaces, slope, barriers, laps, contact between cars.
import { Car, DT, SPEC, SURF } from './car.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** the breeze on the day, blowing from the south-west, the same for everyone */
export const breeze = (weather) => { const v = { dry: 2.6, overcast: 4.2, wet: 5.8 }[weather] ?? 0; return [v * .74, -v * .67]; };
export class Racer {
  constructor(track, o = {}) { this.track = track; this.car = new Car(o); this.loc = { i: undefined }; this.wl = [0, 1, 2, 3].map(() => ({ i: undefined })); this.env = { bump: [0, 0, 0, 0], dust: [0, 0, 0, 0], wind: [0, 0], wake: { drag: 0, df: 0 }, wet: 0, air: 22, grade: 0, bank: 0, kv: 0, cosG: 1, zone: 1, canOver: true }; this.acc = 0; this.hit = 0; this.offT = 0; /** the pit lane, while the car is in it */ this.lane = null; this.lo = {}; this.jack = false; this.clear = 0; this.phase = Math.random() * 9; }
  place(x, z, psi) { this.lane = null; this.jack = false; this.car.reset(x, z, psi); this.loc.i = undefined; for (const w of this.wl) w.i = undefined; this.track.locate(x, z, this.loc); this.acc = 0; }
  /** Several physics steps; input held. Returns steps taken. */
  advance(dt, input) { this.acc = Math.min(.1, this.acc + dt); let k = 0; while (this.acc >= DT) { if (k % 2 === 0) this.ground(); this.car.step(DT, input, this.env); this.acc -= DT; k++; input.up = input.down = false; if (k % 4 === 0 && !this.lane) this.walls(); } return k; }
  /** in the pit lane: flat, clean road, and the place along the lap comes from the lane */
  paved() { const t = this.track, c = this.car, e = this.env, L = t.locate(c.x, c.z, this.loc), o = this.lane.locate(c.x, c.z, this.lo); L.s = this.lane.s(o.u); e.grade = e.bank = e.kv = 0; e.cosG = 1; for (let i = 0; i < 4; i++) { c.surf[i] = 0; e.dust[i] = 0; e.bump[i] *= .75; } this.off = 0; this.slopeAcross = 0; this.heading = 1; }
  ground() {
    if (this.lane) return this.paved();
    const t = this.track, c = this.car, L = t.locate(c.x, c.z, this.loc), s = Math.sin(c.psi), co = Math.cos(c.psi), a = SPEC.wb * (1 - SPEC.front), b = SPEC.wb * SPEC.front, e = this.env; let off = 0;
    const tx = t.at(t.tx, L), tz = t.at(t.tz, L), along = s * tx + co * tz, across = s * tz - co * tx, g = t.at(t.grade, L), sl = L.d > 0 ? t.at(t.sl, L) : -t.at(t.sr, L);
    e.grade = g * along + sl * across; e.bank = -(sl * along - g * across); e.kv = t.at(t.kv, L) * along * along; e.cosG = 1 / Math.sqrt(1 + g * g);
    this.phase += c.speed * DT * 2;
    for (let i = 0; i < 4; i++) { const f = i < 2, lx = f ? a : -b, ly = (i % 2 ? -1 : 1) * (f ? SPEC.tf : SPEC.tr) / 2, x = c.x + s * lx + co * ly, z = c.z + co * lx - s * ly, w = t.locate(x, z, this.wl[i]), sf = t.under(w.i, w.d); c.surf[i] = sf; if (sf < 2) { const o = Math.abs(w.d - t.at(t.line, w)) - Math.abs(ly), k = clamp((o - 1.5) / 3.2, 0, 1); e.dust[i] = e.wet > .3 ? .03 * (1 - k) : .03 * k; } else e.dust[i] = 0; if (sf >= 2) off++;
      const bm = BUMP[sf], tgt = sf === 1 ? bm * (.7 + .3 * Math.sin(w.s * 6.2)) : ROAD(w.s, w.d, (ROUGH[t.d.id] ?? 1) * (sf === 0 ? 1 : 1 + bm * 250)); const fl = c.flat[i]; e.bump[i] += (tgt + (fl > .01 ? fl * .004 * Math.max(0, Math.cos(c.dist / .355 + i) - .6) * 2.5 : 0) - e.bump[i]) * .25; }
    this.off = off; this.slopeAcross = sl; this.heading = along;
  }
  walls() {
    const t = this.track, c = this.car; if (Math.abs(this.loc.d) + 4.5 < t.clear[this.loc.i]) return; const s = Math.sin(c.psi), co = Math.cos(c.psi);
    for (const [lx, ly] of CORNERS) { const x = c.x + s * lx + co * ly, z = c.z + co * lx - s * ly, o = this.probe || (this.probe = {}); o.i = this.loc.i; t.locate(x, z, o); const lim = o.d > 0 ? t.at(t.bl, o) : t.at(t.br, o), pen = Math.abs(o.d) - lim; if (pen <= 0) continue;
      const sd = o.d > 0 ? 1 : -1, tx = t.at(t.tx, o), tz = t.at(t.tz, o), nx = -tz * sd, nz = tx * sd; c.x += nx * pen; c.z += nz * pen; this.bounce(nx, nz, lx, ly, .22, .35); }
  }
  bounce(nx, nz, lx, ly, rest, fric, ovx = 0, ovz = 0, share = 1) {
    const c = this.car, s = Math.sin(c.psi), co = Math.cos(c.psi), rx = s * lx + co * ly, rz = co * lx - s * ly, px = c.vx - c.r * ly, py = c.vy + c.r * lx, vx = px * s + py * co - ovx, vz = px * co - py * s - ovz, vn = vx * nx + vz * nz; if (vn >= 0) return 0;
    const m = SPEC.mass + c.fuel, rn = rz * nx - rx * nz, jn = -(1 + rest) * vn / (1 / m + rn * rn / SPEC.Iz) * share, tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = rz * tx - rx * tz, jt = clamp(-vt / (1 / m + rt * rt / SPEC.Iz), -fric * jn, fric * jn), ix = nx * jn + tx * jt, iz = nz * jn + tz * jt;
    c.kick(ix, iz, rz * ix - rx * iz); const hard = -vn; this.hit = Math.max(this.hit, hard); if (c.assist.damage && hard > 7) c.wing = Math.min(1, c.wing + (lx > 0 ? (hard - 7) * .06 : .02)); return jn;
  }
  /** o: {x,z,psi,vx,vz (world)} of another car. Each side resolves its own half. */
  collide(o) {
    const c = this.car, dx = c.x - o.x, dz = c.z - o.z; if (dx * dx + dz * dz > 34) return false; const A = [Math.sin(c.psi), Math.cos(c.psi)], B = [Math.sin(o.psi), Math.cos(o.psi)], ax = [A, [A[1], -A[0]], B, [B[1], -B[0]]], hl = 2.62, hw = .97; let best = 1e9, bn = null;
    for (const n of ax) { const ra = hl * Math.abs(n[0] * A[0] + n[1] * A[1]) + hw * Math.abs(n[0] * A[1] - n[1] * A[0]), rb = hl * Math.abs(n[0] * B[0] + n[1] * B[1]) + hw * Math.abs(n[0] * B[1] - n[1] * B[0]), d = dx * n[0] + dz * n[1], p = ra + rb - Math.abs(d); if (p <= 0) return false; if (p < best) { best = p; bn = d >= 0 ? n : [-n[0], -n[1]]; } }
    // contact: our deepest corner, or theirs seen from us
    let lx = 0, ly = 0, dp = 1e9, sumx = 0, sumy = 0, k = 0; for (const [x, y] of BOX) { const wx = A[0] * x + A[1] * y, wz = A[1] * x - A[0] * y, d = wx * bn[0] + wz * bn[1]; if (d < dp - .05) { dp = d; sumx = x; sumy = y; k = 1; } else if (d < dp + .05) { sumx += x; sumy += y; k++; } } lx = sumx / k; ly = sumy / k;
    if (k > 1) { const ox = -dx, oz = -dz; lx = clamp(ox * A[0] + oz * A[1], -hl, hl); ly = clamp(ox * A[1] - oz * A[0], -hw, hw); }
    c.x += bn[0] * best * .5; c.z += bn[1] * best * .5; this.bounce(bn[0], bn[1], lx, ly, .15, .25, o.vx, o.vz, .5); return true;
  }
  get vel() { const c = this.car, s = Math.sin(c.psi), co = Math.cos(c.psi); return [c.vx * s + c.vy * co, c.vx * co - c.vy * s]; }
}
/** The shape of the road surface in metres: long swells that lift the whole car, and short ripples that differ from one metre of width to the next.
 * Made once from a fixed seed, so it is the same at the same place for every player and every computer driver. */
const SWELL = new Float32Array(4096), RIPPLE = new Float32Array(4096), ROUGH = { monaco: 1.55, interlagos: 1.5, silverstone: 1.1, suzuka: 1.15, monza: .95, spa: 1 };
{ let q = 20270102; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647, lay = (T, waves, rms) => { for (const L of waves) { const k = Math.round(2048 / L * (.9 + rnd() * .2)) * 2 * Math.PI / 4096, p = rnd() * 6.3, a = Math.sqrt(L); for (let i = 0; i < 4096; i++) T[i] += a * Math.sin(k * i + p); } let e = 0; for (const v of T) e += v * v; const g = rms / Math.sqrt(e / 4096); for (let i = 0; i < 4096; i++) T[i] *= g; }; lay(SWELL, [9, 11, 14, 17, 21, 26, 33, 41, 52], .0016); lay(RIPPLE, [1.6, 1.9, 2.3, 2.8, 3.3, 4, 4.9, 6, 7.3], .00055); }
const ROAD = (s, d, k) => { const u = s * 2, i = u | 0, f = u - i, a = i & 4095, b = (i + 1) & 4095, m = d + 64, l = m | 0, g = m - l, p = l * 977, c = (a + p) & 4095, e = (a + p + 977) & 4095; return k * (SWELL[a] + (SWELL[b] - SWELL[a]) * f + RIPPLE[c] * (1 - g) + RIPPLE[e] * g); };
const BUMP = [.0005, .011, .001, .012, .016], CORNERS = [[2.7, .95], [2.7, -.95], [-2.5, .95], [-2.5, -.95]], BOX = [[2.62, .97], [2.62, -.97], [-2.62, .97], [-2.62, -.97]]; void SURF;
/** Tow and dirty air from the cars ahead. cars: [{x,z,psi,v}] */
export function wake(x, z, psi, v, cars, out) { let drag = 0, df = 0; if (v > 25) for (const o of cars) { const s = Math.sin(o.psi), c = Math.cos(o.psi), dx = x - o.x, dz = z - o.z, back = -(dx * s + dz * c); if (back < 3 || back > 75) continue; const side = Math.abs(dx * c - dz * s), w = 1.3 + back * .035, k = Math.exp(-((side / w) ** 2)) * Math.min(1, o.v / 50); drag = Math.max(drag, .34 * k * Math.exp(-back / 38)); df = Math.max(df, .30 * k * Math.exp(-back / 24)); } out.drag = drag; out.df = df; return out; }
