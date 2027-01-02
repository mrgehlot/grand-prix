// Racing line speed plan and the driver that follows it. Used for computer opponents, and for lap-time checks.
const W = (i, n) => ((i % n) + n) % n, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** Curvature and speed along the line offset. grip 1 = the limit of the standard car. */
export function plan(track, grip = 1, off = track.line) {
  const n = track.n, X = new Float64Array(n), Z = new Float64Array(n), K = new Float64Array(n), ds = new Float64Array(n), v = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = track.x[i] + track.tz[i] * off[i]; Z[i] = track.z[i] - track.tx[i] * off[i]; }
  for (let i = 0; i < n; i++) { const a = W(i - 3, n), b = W(i + 3, n), x1 = X[i] - X[a], z1 = Z[i] - Z[a], x2 = X[b] - X[i], z2 = Z[b] - Z[i], x3 = X[b] - X[a], z3 = Z[b] - Z[a]; K[i] = -2 * (x1 * z2 - z1 * x2) / (Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(x3, z3)); const c = W(i + 1, n); ds[i] = Math.hypot(X[c] - X[i], Z[c] - Z[i]); }
  const lat = (u, i) => grip * (20.2 + .0048 * u * u + Math.max(-8, u * u * track.kv[i] * 1.3)) + Math.sign(K[i]) * -9.81 * (off[i] > 0 ? track.sl[i] : -track.sr[i]);
  for (let i = 0; i < n; i++) { let u = 98; for (let q = 0; q < 24; q++) { const need = u * u * Math.abs(K[i]); u += clamp(Math.sqrt(Math.max(4, lat(u, i)) / Math.max(1e-5, Math.abs(K[i]))) - u, -12, 12) * .5; if (need < 1) break; } v[i] = clamp(u, 12, 98); }
  const top = Float64Array.from(v);
  for (let pass = 0; pass < 2; pass++) for (let q = n - 1; q >= 0; q--) { const j = W(q + 1, n), u = v[j], ay = u * u * Math.abs(K[j]), mx = lat(u, j), long = (grip * (17.2 + .0049 * u * u)) * Math.sqrt(Math.max(.02, 1 - (ay / mx) ** 2)) + .00085 * u * u + 9.81 * track.grade[q]; v[q] = Math.min(v[q], Math.sqrt(u * u + 2 * long * ds[q])); }
  return { K, v, top, off, ds };
}
export class Driver {
  constructor(track, p, o = {}) { this.t = track; this.street = [...track.hw].sort((a, b) => a - b)[track.n >> 1] < 5.35; /* a narrow street between walls, such as Monaco */ this.p = p; this.skill = o.skill ?? 1; this.aggr = o.aggr ?? .5; this.side = 0; this.want = 0; this.seed = (o.seed ?? 1) * 7.13; this.time = 0; this.stuck = 0; this.out = { steer: 0, throttle: 0, brake: 0, ers: 1, overtake: false }; }
  /** metres really driven between here and the car at q, for each metre along the middle of the road: on the inside of a hairpin there are far fewer */
  bend(loc, q) { const t = this.t, n = t.n, m = q.gap / t.step; let s = 0; for (let j = 0; j < 4; j++) { const f = (j + .5) / 4; s += clamp(1 - t.k[W(Math.round(loc.i + m * f), n)] * (loc.d + (q.d - loc.d) * f), .3, 1.9); } return s / 4; }
  /** loc: track position of the car; others: [{gap (m ahead, + = in front), d, v}] */
  think(car, loc, others, dt, go = true) {
    const t = this.t, n = t.n, out = this.out, v = car.speed, p = this.p; this.time += dt; this.run = go ? (this.run || 0) + dt : 0; if (!go) { out.steer = 0; out.throttle = 0; out.brake = 1; return out; }
    // racecraft: brake for the car ahead as if it might stop late, leave a car's width to anyone alongside, and pick a side to pass
    const line = t.at(p.off, loc), hw = t.at(t.hw, loc) - 1.1, kAt = m => Math.abs(p.K[W(loc.i + Math.round(m / t.step), n)]), slim = this.street, tight = slim && Math.max(kAt(-14), kAt(-5), kAt(8), kAt(20), kAt(35), kAt(50), kAt(70), kAt(95)) > .014, bendy = !slim && Math.max(kAt(-8), kAt(6), kAt(22), kAt(40), kAt(60), kAt(v * 1.25), kAt(v * 1.6)) > .012, straight = kAt(40) < .004 && kAt(90) < .006 && !tight; let yieldTo = 0, lo = Math.min(-hw, line), hi = Math.max(hw, line), pass = 0, hold = 99, near = 99; const by = (this.by ||= []); by.length = 0; const B = 15 + .0036 * v * v;
    for (const q of others) { const o = Math.abs(q.gap) < 45 ? { gap: q.gap * this.bend(loc, q), d: q.d, v: q.v } : q, sep = o.d - loc.d, as = Math.abs(sep), dv = v - o.v;
      // no room for two: whoever is behind, even by a nose, drops back and follows; whoever is ahead takes the corner
      if (tight && o.gap > 0 && o.gap < 34) { const room = o.gap - 7.4 - v * .07; hold = Math.min(hold, room > 0 ? Math.sqrt(o.v * o.v + B * room) : Math.max(0, o.v + room * 1.2)); if (o.gap > 5.6) continue; } else if (bendy && o.gap > 4.6 && o.gap < Math.max(22, v * .55) && as < 3) { const room = o.gap - 7 - v * .05; hold = Math.min(hold, room > 0 ? Math.sqrt(o.v * o.v + 1.3 * B * room) : Math.max(0, o.v + room)); } else if (tight && o.gap < -5.4) continue;
      if (o.gap > -6.8 && o.gap < 6.8) { if (as > .7) { by.push(sep > 0 ? 1 : -1, o.d - line); if (sep > 0) hi = Math.min(hi, o.d - 2.85); else lo = Math.max(lo, o.d + 2.85); } if (o.gap > .6) yieldTo = o.v; if (o.gap > .6 && as < 2.6) hold = Math.min(hold, Math.max(bendy ? 2 : 7, o.v - (as < 2.15 ? 2 : 1))); }
      else if (o.gap > 0 && o.gap < 110) { const tgt = line + this.want, block = as < 2.2 || Math.abs(o.d - tgt) < 2.2; if (block) { const room = o.gap - 6.5 - v * .045; hold = Math.min(hold, room > 0 ? Math.sqrt(o.v * o.v + 2 * B * room) : Math.max(o.v < 3 || tight ? 0 : 6, o.v + room * .8)); if (o.gap < near && o.gap < 14 + Math.max(0, dv) * 2.4) { near = o.gap; if (dv > .4 && (straight || (!slim && this.aggr > .6 && o.gap < 18))) pass = o.d > 0 ? o.d - 2.9 : o.d + 2.9; } } } }
    let T = pass ? clamp(pass, -hw, hw) : this.run < 5 && !tight && others.some(o => Math.abs(o.gap) < 17) ? loc.d : line; /* off the grid: straight ahead first, and only then to the racing line */ if (lo > hi) { T = (lo + hi) / 2; if (yieldTo) hold = Math.min(hold, Math.max(8, yieldTo - 1.5)); } else T = clamp(T, lo, hi); const rate = lo > -hw || hi < hw ? 5.5 : 3.4; this.want += clamp(T - line - this.want, -dt * rate, dt * rate);
    const look = 4.5 + v * .165, tgt = k => { const i = W(k, n), lim = t.hw[i] - 1.1; let x = clamp(p.off[i] + this.want + Math.sin(this.time * .31 + this.seed) * .14, Math.min(-lim, p.off[i]), Math.max(lim, p.off[i]));
      // someone alongside will be there too, pressed against the edge if the line leads that way: leave that much road
      for (let b = 0; b < by.length; b += 2) { const e = clamp(p.off[i] + by[b + 1], -lim, lim); x = by[b] > 0 ? Math.min(x, e - 2.7) : Math.max(x, e + 2.7); } return clamp(x, -lim - .5, lim + .5); };
    const ik = loc.i + Math.round(look / t.step), q = t.pos(ik * t.step, tgt(ik)), dx = q.x - car.x, dz = q.z - car.z, s = Math.sin(car.psi), c = Math.cos(car.psi), fx = dx * s + dz * c, ly = dx * c - dz * s, L2 = fx * fx + ly * ly;
    const curv = 2 * ly / L2, k0 = p.K[W(loc.i + Math.round(v * .05 / t.step), n)]; let steer = curv * 3.4 * .8 + k0 * 3.4 * .2; const af = (car.al[0] + car.al[1]) / 2, ar = (car.al[2] + car.al[3]) / 2; steer += (ar - af) * .78 + (curv * v - car.r) * .035; out.steer = this.raw = steer;
    const j = W(loc.i + Math.round(v * .045 / t.step), n); let goal = Math.min(p.v[j], p.v[W(j + 2, n)]) * (.945 + .055 * this.skill + (this.skill - 1) * .5) ; if (Math.abs(this.want) > .6) goal *= 1 - Math.min(.17, Math.abs(p.K[j]) * (1.2 + Math.abs(this.want) * .9)); const offl = Math.abs(loc.d) > t.hw[loc.i] + 1.2; if (offl) goal = Math.min(goal, 42); goal = Math.min(goal, hold);
    const e = goal - v, slip = Math.max(car.slip[2], car.slip[3]), slide = Math.abs(ar); if (e > -.4) { out.throttle = clamp(e * .55 + .45, 0, 1) * clamp(1.75 - slide * 11, .05, 1) * clamp(1.25 - Math.abs(car.ay) / (21 + v * v * .005) * .45, .3, 1); out.brake = 0; } else { out.throttle = 0; out.brake = clamp(-e * .34 - .02, 0, 1); }
    if (slide > .2) { out.brake = 0; out.throttle = Math.min(out.throttle, .2); } void slip;
    out.ers = car.soc > 2.6e6 ? 2 : car.soc > .35e6 ? 1 : 0; out.overtake = others.some(o => o.gap > 0 && o.gap < v * 1.0) && v > 55 && Math.abs(p.K[j]) < .003 && car.soc > 1.2e6;
    this.stuck = v < 2.5 ? this.stuck + dt : 0; return out;
  }
}
/** Direct wheel angle for computer drivers: bypasses the keyboard steering help. */
export function aiSteer(car, raw) { const f = car.vx > 4 ? Math.atan2(car.vy + 1.846 * car.r, car.vx) : 0, m = car.vx > 8 ? .094 : .36; return clamp(clamp(raw, f - m, f + m) / .36, -1, 1); }
