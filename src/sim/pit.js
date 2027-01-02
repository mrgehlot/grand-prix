// The pit lane: where it runs, how a car drives through it and has its tyres changed, and when stopping is worth it.
// Players and computer drivers use the same code. From the entry to the exit the car drives itself.
import { COMPOUNDS } from './data.js';
import { aiSteer } from './ai.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lanes = new WeakMap();
/** what a race time grows by for a driver who never made the stop the rules asked for */
export const PENALTY = 30;
const BOX = 3.9, FAST = .9, BRAKE = 13;
export class Lane {
  constructor(track) {
    const d = track.d.pitlane, p = d.path, n = p.length, F = () => new Float64Array(n); Object.assign(this, { t: track, d, n, X: F(), Z: F(), Y: F(), S: F(), tx: F(), tz: F(), v: F(), hw: d.hw, side: d.side, box: d.box, from: d.line[0], to: d.line[1], limit: d.limit });
    for (let i = 0; i < n; i++) { this.X[i] = p[i][0]; this.Z[i] = p[i][1]; this.Y[i] = p[i][2]; if (i) this.S[i] = this.S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); } this.len = this.S[n - 1];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = this.X[b] - this.X[a], z = this.Z[b] - this.Z[a], L = Math.hypot(x, z); this.tx[i] = x / L; this.tz[i] = z / L; }
    const cap = d.limit / 3.6 - .25; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), k = Math.abs(this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b]) / Math.max(1, this.S[b] - this.S[a]); this.v[i] = Math.min(78, Math.sqrt(13 / Math.max(k, 1e-4))); if (this.S[i] >= this.from - 9 && this.S[i] <= this.to + 7) this.v[i] = Math.min(this.v[i], cap); }
    // the lane gives the car back at a speed that leaves time to see the next corner and brake for it
    for (let m = 0; m < 420; m += 4) { const k = Math.abs(track.k[track.pos(d.sOut + m, 0).i]), c2 = 16 / Math.max(k - .003, 1e-3); this.v[n - 1] = Math.min(this.v[n - 1], Math.sqrt(324 + c2 + 24 * m) - 18); }
    for (let i = n - 2; i >= 0; i--) this.v[i] = Math.min(this.v[i], Math.sqrt(this.v[i + 1] ** 2 + 2 * 9 * (this.S[i + 1] - this.S[i])));
    // the road that leads to the entry, every two metres back from it: how fast, with time to brake
    this.road = new Float64Array(240); let u = this.v[0]; for (let m = 0; m < 240; m++) { const o = track.pos(d.sIn - m * 2, 0), k = Math.abs(track.k[o.i]); this.road[m] = u = Math.min(Math.sqrt(u * u + 2 * BRAKE * 2), Math.sqrt(15 / Math.max(k, 1e-4)), 95); }
    this.span = (d.sOut - d.sIn + track.len) % track.len; let time = 6; for (let i = 1; i < n; i++) time += (this.S[i] - this.S[i - 1]) / Math.min(this.v[i], 45); /** seconds a stop costs against staying on the road */ this.loss = Math.max(8, time - this.span / 62);
  }
  /** o.u: metres along the lane, o.e: metres to the left of its middle */
  locate(x, z, o) { let i = o.k ?? -1; const D = k => (this.X[k] - x) ** 2 + (this.Z[k] - z) ** 2; if (i < 0) { let b = 1e18; for (let k = 0; k < this.n; k++) { const q = D(k); if (q < b) { b = q; i = k; } } } else { while (i + 1 < this.n && D(i + 1) < D(i)) i++; while (i > 0 && D(i - 1) < D(i)) i--; } o.k = i; const ax = x - this.X[i], az = z - this.Z[i]; o.u = this.S[i] + ax * this.tx[i] + az * this.tz[i]; o.e = ax * this.tz[i] - az * this.tx[i]; return o; }
  at(u, e = 0) { let i = clamp(u / this.len * (this.n - 1) | 0, 0, this.n - 2); while (i > 0 && this.S[i] > u) i--; while (i < this.n - 2 && this.S[i + 1] < u) i++; const f = (u - this.S[i]) / (this.S[i + 1] - this.S[i]), g = clamp(f, 0, 1), L = (a, t) => a[i] + (a[i + 1] - a[i]) * t, tx = L(this.tx, g), tz = L(this.tz, g); return { x: L(this.X, f) + tz * e, z: L(this.Z, f) - tx * e, y: L(this.Y, g), psi: Math.atan2(tx, tz), v: L(this.v, g) }; }
  /** the same place measured along the lap, so that laps and gaps carry on through the pit lane */
  s(u) { return (this.d.sIn + clamp(u / this.len, 0, 1) * this.span) % this.t.len; }
  /** metres along the lane where a team stops */
  stop(team) { return this.d.boxes[0] + team * this.d.boxes[1]; }
  /** metres of road left before the entry */
  toEntry(s) { return (this.d.sIn - s + this.t.len) % this.t.len; }
  /** how far to the left of the lane's middle a car runs at u when it stops at b: the fast lane, then across to the box and back */
  offset(u, b) { const k = b === null ? 0 : u < b ? clamp((u - b + 17) / 13, 0, 1) : clamp((b + 15 - u) / 12, 0, 1), edge = clamp(Math.min(u, this.len - u) / 40, 0, 1), s = k * k * (3 - 2 * k); return this.box * (BOX * s - FAST * (1 - s) * edge); }
}
export const laneOf = track => { if (!track.d.pitlane) return null; let l = lanes.get(track); if (!l) lanes.set(track, l = new Lane(track)); return l; };

/** One car's stops. With hand set, a person holds the brake (held) while the crew work and lets go on green. call() asks for one; take() drives the car while it is in the lane and returns null when the driver is in charge. */
export class Stops {
  constructor(track, team, rnd = Math.random) { this.lane = laneOf(track); this.team = team; this.rnd = rnd; this.n = 0; this.phase = ''; this.want = null; this.p = {}; this.inp = { steer: 0, throttle: 0, brake: 0, ers: 0, overtake: false, straight: false }; this.time = 0; this.clear = 0; /** set by the caller: another car is in the same place */ this.beside = false; /** seconds since the lane gave the car back */ this.since = 99; this.last = 0; this.hand = false; this.held = false; this.busy = false; }
  get active() { return this.phase !== ''; }
  call(compound) { if (this.lane && !this.active && COMPOUNDS[compound]) this.want = compound; }
  cancel() { if (!this.active) this.want = null; }
  /** the car has stopped: how long each wheel will take, front left first, and the nose when the wing is broken */
  crew(wing) { const R = this.rnd; this.fix = wing; this.each = [0, 0, 0, 0].map(() => 1.5 + R() * .9); if (R() < .04) this.each[R() * 4 | 0] += 1.4 + R() * 2; const w = Math.max(...this.each); this.nose = wing ? w + 6 : 0; this.need = Math.max(w, this.nose) + .12; this.react = .15 + R() * .2; this.job = this.hand ? -1 : 0; this.green = 0; this.early = false; this.reaction = null; this.took = false; }
  /** how far wheel i is, 0 to 1; 4 is the nose */
  done(i) { const k = i === 4 ? this.nose : this.each?.[i]; return this.phase === 'box' ? clamp(Math.max(0, this.job) / k, 0, 1) : this.phase === 'go' ? 1 : 0; }
  /** one moment of the stop; true when the car may go */
  work(dt) {
    if (this.job < 0) { if (this.held) { this.took = true; this.job = 0; } else if (this.t > 1) this.job = 0; else return false; } this.job += dt; if (this.hand && this.held) this.took = true;
    if (this.job < this.need) { if (this.took && !this.held) { this.took = false; this.early = true; this.need += 2; } return false; }
    if (!this.green) { if (this.busy && this.job < this.need + 4) return false; this.green = this.t; } const w = this.t - this.green; if (this.took && !this.held) { this.reaction = w; return true; } return w > (this.took ? 4 : this.react);
  }
  /** the first moments back on the road: the car keeps to its side of it until the player steers, and help fades away */
  ease(r, inp) {
    const c = r.car, t = r.track, k = clamp((2.6 - this.since) / 1.2, 0, 1); if (!k || c.speed < 8) return inp; const look = 6 + c.speed * .2, i = r.loc.i + Math.round(look / t.step), w = t.hw[((i % t.n) + t.n) % t.n] - 1.6, q = t.pos(i * t.step, clamp(r.loc.d, -w, w)), dx = q.x - c.x, dz = q.z - c.z, s = Math.sin(c.psi), o = Math.cos(c.psi), f = dx * s + dz * o, l = dx * o - dz * s, cv = 2 * l / (f * f + l * l);
    inp.steer = clamp(inp.steer + aiSteer(c, cv * 3.4 + ((c.al[2] + c.al[3]) - (c.al[0] + c.al[1])) * .39 + (cv * c.speed - c.r) * .035) * k * Math.max(0, 1 - Math.abs(inp.steer) * 1.6), -1, 1); return inp;
  }
  /** cars: [{u, e, v}] of the others in the lane. Returns the controls, or null. this.ev is set for one call when something happens: in, box, done, out. */
  take(r, dt, cars = []) {
    this.ev = null; this.since += dt; this.clear = Math.max(this.beside && this.clear > 0 && this.since < 7 ? .05 : 0, this.clear - dt); /* cars that are still inside each other when the two seconds are over go on passing through */ const L = this.lane, c = r.car; if (!L) return null;
    if (!this.active) { if (!this.want) return null; const far = L.toEntry(r.loc.s), v = c.speed; if (far > 440 || far > 70 && L.road[Math.min(239, Math.max(0, far - v * .5) >> 1)] > v + 1) return null; this.phase = 'in'; this.far = far; this.d0 = r.loc.d; this.ev = 'in'; this.kept = { ...c.assist }; }
    Object.assign(c.assist, { steer: 0, gears: 1, tc: 1, abs: 1 }); // the player's own helps are for the player's own hands
    const box = L.stop(this.team), o = this.inp, p = this.p; let goal, aim; const v = c.speed;
    if (this.phase === 'in') { // still on the road, moving across to the entry
      const far = L.toEntry(r.loc.s); if (far > this.far + 60 || far < 3) { this.phase = 'lane'; r.lane = L; p.k = r.lo.k = undefined; L.locate(c.x, c.z, p); } else { const look = 7 + v * .22, t = r.track; if (look >= far) aim = L.at(look - far, L.offset(look - far, box)); else { const e = t.locate(L.X[0], L.Z[0], this.e0 ||= {}).d, k = clamp(look / far, 0, 1); aim = t.pos(r.loc.s + look, r.loc.d + (e - r.loc.d) * k); } goal = L.road[Math.min(239, Math.max(0, far - v * .06) >> 1)]; }
    }
    if (this.phase !== 'in') {
      L.locate(c.x, c.z, p); if (p.u >= L.len - 2) { this.phase = ''; this.want = null; r.lane = null; Object.assign(c.assist, this.kept); r.loc.i = undefined; for (const w of r.wl) w.i = undefined; r.track.locate(c.x, c.z, r.loc); this.clear = 2; this.since = 0; this.ev = 'out'; return null; }
      const to = this.phase === 'lane' ? box - p.u : 1e9, look = clamp(4.5 + v * .24, 4.5, 16); aim = L.at(p.u + look, L.offset(p.u + look, box)); goal = L.at(Math.max(0, p.u + v * .06)).v;
      // the car in front in the lane; a team's second car waits behind the first
      for (const q of cars) { const g = q.u - p.u; if (g > .5 && g < 40 && Math.abs(q.e - L.offset(q.u, this.phase === 'lane' ? box : null)) < 2.3) goal = Math.min(goal, g < 7.2 ? 0 : Math.sqrt(q.v * q.v + 2 * 6 * (g - 7.2))); }
      if (to < 60) goal = Math.min(goal, Math.sqrt(Math.max(0, 2 * 9 * (to - .1))));
      if (this.phase === 'lane' && to < .35) { this.phase = 'box'; this.ev = 'box'; this.t = 0; this.crew(c.wing > .12); }
    }
    if (this.phase === 'box') {
      this.t += dt; c.vx = c.vy = c.r = 0; c.w.fill(0); o.steer = 0; o.throttle = 0; o.brake = 1; const q = L.at(box, L.offset(box, box)), k = Math.min(1, dt * 6), dp = Math.atan2(Math.sin(q.psi - c.psi), Math.cos(q.psi - c.psi)); c.x += (q.x - c.x) * k; c.z += (q.z - c.z) * k; c.psi += dp * k; c.delta *= 1 - k;
      // not into the path of a car coming down the fast lane
      this.busy = cars.some(g => g.v > 4 && p.u - g.u > -4 && p.u - g.u < 26); if (this.work(dt)) { c.newTyres(this.want); if (this.fix) c.wing = 0; this.time = this.t; this.n++; this.phase = 'go'; this.ev = 'done'; } return o;
    }
    const s = Math.sin(c.psi), k = Math.cos(c.psi), dx = aim.x - c.x, dz = aim.z - c.z, fx = dx * s + dz * k, ly = dx * k - dz * s, f2 = Math.max(4, fx * fx + ly * ly); const cv = 2 * ly / f2; o.steer = aiSteer(c, cv * 3.4 + ((c.al[2] + c.al[3]) - (c.al[0] + c.al[1])) * .39 + (cv * v - c.r) * .035);
    const e = goal - v; o.throttle = e > -.3 ? clamp(e * .4 + .12, 0, 1) : 0; o.brake = e < -.3 ? clamp(-e * .45, 0, 1) : 0; if (goal < .05) { o.throttle = 0; o.brake = 1; } if (this.phase === 'lane' && box - p.u < 2.5 && c.vx < .8 && goal > .1) c.vx = .8; return o;
  }
}
export const wK = w => 1 - w * .09 - Math.max(0, w - .7) * .55;
/** Seconds lost to these tyres over some laps, against a fresh medium. T: a lap in seconds, rate: wear a lap. */
const cost = (k, w, rate, laps, T) => { let s = 0; for (let j = 0; j < laps; j++) { const q = Math.min(1, w + rate * (j + .5)); s += T * .42 * (1 - COMPOUNDS[k].mu * wK(q)) + Math.max(0, q - .8) * 90; } return s; };
export const worn = c => (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 8 + Math.max(...c.wear) / 2;
/** Is this the lap to stop? left: laps still to go after the lap that is ending. rate: wear a lap on these tyres. must: a stop is still owed. Returns the tyres to take, or null to stay out. */
export function plot({ compound, wear, rate, left, T, loss, wet, must, wing = 0, mood = 0 }) {
  if (left < 1) return null; const kinds = Object.keys(COMPOUNDS).filter(k => !!COMPOUNDS[k].wet === !!wet && (!must || wet || k !== compound)), base = rate / COMPOUNDS[compound].wear; if (wing > .45) must = true;
  let best = must ? 1e9 : cost(compound, wear, rate, left, T) - 1.5, at = -1, take = null; for (let m = 0; m < left; m++) { const a = cost(compound, wear, rate, m, T) + loss + (wing > .45 ? m * 6 : 0); for (const k of kinds) { const s = a + cost(k, 0, base * COMPOUNDS[k].wear, left - m, T) + Math.abs(m - mood) * .05; if (s < best) { best = s; at = m; take = k; } } } return at === 0 ? take : null;
}
/** Before the race: the lap to stop on and the tyres to take then, or stop 0 when one set lasts. wear: what a medium loses in a lap at 1x. */
export function forecast({ compound, laps, T, loss, wear, wearK, wet, must }) {
  const r = k => wear * wearK * COMPOUNDS[k].wear, kinds = Object.keys(COMPOUNDS).filter(k => !!COMPOUNDS[k].wet === !!wet && (!must || wet || k !== compound)), own = cost(compound, 0, r(compound), laps, T); let best = must && laps > 1 ? 1e9 : own - 1.5, out = { stop: 0, take: null }; for (let m = 1; m < laps; m++) for (const k of kinds) { const s = cost(compound, 0, r(compound), m, T) + loss + cost(k, 0, r(k), laps - m, T); if (s < best) { best = s; out = { stop: m, take: k }; } } return out;
}
