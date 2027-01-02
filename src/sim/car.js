// One Formula 1 car (2027 rules). Runs the same in the browser and on the race server.
// World: x east, y up, z south. Forward = (sin psi, cos psi). Local axes: x forward, y left, yaw rate positive to the left.
import { COMPOUNDS, DEFAULT_SETUP } from './data.js';
export const DT = 1 / 480, G = 9.81, RHO = 1.17;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => v < 0 ? -1 : 1;
export const SPEC = {
  mass: 768, wb: 3.4, front: .457, hcg: .275, tf: 1.60, tr: 1.52, Iz: 980, Iy: 900, Ix: 165,
  Rf: .353, Rr: .36, Iwf: 1.05, Iwr: 1.7, mu: 22, length: 5.45, width: 1.9, fuelMax: 75,
  ice: 420e3, k: 300e3, kOver: 350e3, harvest: 375e3, soc: 4e6, rechargeLap: 8.5e6, Ie: .046, // crank, clutch and the MGU-K geared to it, kg m2
};
// SURFACE: grip, rolling drag (N per N load), bump (m), dust
export const SURF = { ROAD: 0, KERB: 1, RUNOFF: 2, GRASS: 3, GRAVEL: 4 };
const SGRIP = [1, .95, .97, .48, .56], SROLL = [.011, .013, .013, .06, .24], SBUMP = [.0006, .011, .0012, .013, .02], SWET = [.0, .18, .02, .25, 0];
const REVTOP = 12000 * Math.PI / 30;
const gearTops = f => [92, 131, 168, 204, 240, 276, 312, 350].map((v, i) => (v * (1 + (f / 350 - 1) * (.3 + i * .1))) / 3.6);

/** Peak of 1 at rho = 1, falling to a sliding level. */
const shape = r => r <= 1 ? 2 * r / (1 + r * r) : .74 + .26 * 2 * r / (1 + r * r);

// The tyre force for one wheel speed, left in three numbers rather than in a new list: this runs six thousand times a second for every car, and lists would have to be cleared away again.
let fX = 0, fY = 0, fR = 0;
const force = (o, RW, ux, sv, kp, sy, nx, ny) => { const sl = (o * RW - ux) / sv / kp, rho = Math.sqrt(sl * sl + sy * sy); if (rho < 1e-6) { fX = fY = fR = 0; return; } const k = shape(rho) / rho; fX = nx * k * sl; fY = -ny * k * sy; fR = rho; };

export class Car {
  constructor(o = {}) {
    this.setup = { ...DEFAULT_SETUP, ...o.setup }; this.compound = o.compound || 'medium'; this.perf = o.perf ?? 1;
    this.assist = { tc: 1, abs: 1, steer: 1, gears: 1, aero: 1, damage: 1, ...o.assist };
    this.fuel = o.fuel ?? 20; this.reset(0, 0, 0);
    this.Fz = new Float64Array(4); this.slip = new Float64Array(4); this.sx = new Float64Array(4); this.sy = new Float64Array(4);
    this.fy = new Float64Array(4); this.fx = new Float64Array(4); this.surf = new Uint8Array(4); this.comp = new Float64Array(4).fill(.02); this.newTyres(this.compound);
  }
  newTyres(c) { this.compound = c; const k = COMPOUNDS[c]; const t0 = (k.lo + k.hi) / 2 - 12; this.Ts = [t0, t0, t0, t0]; this.Tc = [t0, t0, t0, t0]; this.wear = [0, 0, 0, 0]; this.flat = [0, 0, 0, 0]; this.muck = [0, 0, 0, 0]; }
  reset(x, z, psi) {
    this.x = x; this.z = z; this.psi = psi; this.vx = 0; this.vy = 0; this.r = 0; this.ax = 0; this.ay = 0;
    this.w = [0, 0, 0, 0]; this.al = [0, 0, 0, 0]; this.heave = 0; this.vh = 0; this.pitch = 0; this.vp = 0; this.roll = 0; this.vr = 0;
    this.gear = 1; this.shiftT = 0; this.rpm = 5000; this.turbo = .3; this.delta = 0; this.thr = 0; this.brk = 0; this.Tb = [420, 420, 400, 400];
    this.soc = this.soc ?? SPEC.soc * .9; this.recharged = 0; this.kPower = 0; this.straight = 0; this.wing = this.wing ?? 0; this.scrape = 0; this.over = false; this.dist = 0; this.power = 0; this.limiter = false; this.kickT = 0;
  }
  get speed() { return Math.sqrt(this.vx * this.vx + this.vy * this.vy); }
  /** in: {steer -1..1 (left +), throttle, brake, up, down, straight, overtake, ers}  env: {surf(i,x,z)->surface, grade, bank, kv, wake:{drag,df}, wet, air} */
  step(dt, inp, env) {
    const S = SPEC, st = this.setup, c = COMPOUNDS[this.compound], m = S.mass + this.fuel, wf = S.front, a = S.wb * (1 - wf), b = S.wb * wf;
    const vx = this.vx, vy = this.vy, v = Math.sqrt(vx * vx + vy * vy), av = Math.abs(vx), cosP = Math.cos(this.psi), sinP = Math.sin(this.psi);
    // ---- driver inputs, actuator speed
    this.brk += clamp(inp.brake - this.brk, -dt * 14, dt * 11); this.thr += clamp(inp.throttle - this.thr, -dt * 14, dt * 9);
    const LOCK = .36, apF = this.peakF(0), flow = av > 4 ? Math.atan2(vy + a * this.r, av) : 0;
    let want = inp.steer * LOCK;
    if (this.assist.steer && av > 6) { const k = clamp((av - 6) / 10, 0, 1), lim = apF * 1.08, lo = Math.max(-LOCK, flow - lim), hi = Math.min(LOCK, flow + lim); const t = inp.steer >= 0 ? inp.steer * Math.max(hi, 0) : -inp.steer * Math.min(lo, 0);
      const ar = (this.al[2] + this.al[3]) / 2, slide = sgn(ar) * Math.max(0, Math.abs(ar) - .07) * .9; want = want * (1 - k) + clamp(t + slide, -LOCK, LOCK) * k; }
    this.delta += clamp(want - this.delta, -dt * 2.6, dt * 2.6); const D = this.delta, cD = Math.cos(D), sD = Math.sin(D);
    // ---- aero
    // the air itself moves: a headwind adds grip and drag, and a sliding car's floor seals badly
    const wind = env.wind, head = wind ? -(wind[0] * sinP + wind[1] * cosP) : 0, va = Math.max(0, v + (v > 3 ? head : 0)), beta = v > 8 ? Math.atan2(vy - (wind ? wind[0] * cosP - wind[1] * sinP : 0), av) : 0, yawK = 1 - Math.min(.32, beta * beta * 4.2), q = .5 * RHO * va * va, wake = env.wake || NOWAKE;
    const wantStraight = this.assist.aero ? inp.throttle > .9 && this.brk < .02 && Math.abs(this.ay) < 9 && v > 42 && (env.zone ?? 1) : inp.straight && this.brk < .05;
    this.straight += clamp((wantStraight ? 1 : 0) - this.straight, -dt * 5, dt * 2.8); const sm = this.straight;
    const hf = Math.max(.002, st.rideF / 1000 - this.heave + this.pitch * a), hr = Math.max(.004, st.rideR / 1000 - this.heave - this.pitch * b); this.hf = hf; this.hr = hr;
    const floorF = clamp(1.28 - hf * 14, .35, 1.16) * (hf < .008 ? .55 + hf * 56 : 1), floorR = clamp(1.3 - hr * 9.5, .45, 1.12), dmg = 1 - this.wing * .6;
    const clF = (.84 * (1 + (st.frontWing - 10) * .024) * (1 - sm * .42) * dmg + 1.10 * floorF) * (1 - wake.df * 1.1) * yawK * this.perf;
    const clR = (1.04 * (1 + (st.rearWing - 9) * .021) * (1 - sm * .5) + 1.40 * floorR) * (1 - wake.df * .8) * yawK * this.perf;
    const cd = (.915 + (st.frontWing - 10) * .0045 + (st.rearWing - 9) * .0125 + (hr - .03) * .6) * (1 - sm * .25) * (1 - wake.drag) * (1 + this.wing * .08) / (.4 + .6 * this.perf);
    const LF = q * clF, LR = q * clR, drag = q * cd; this.drag = drag; this.down = LF + LR;
    // ---- sprung body on four corners, in the frame of the road
    const ge = Math.max(2, G * (env.cosG ?? 1) + v * v * (env.kv || 0)), ms = m - 4 * S.mu, P = this.pitch, R = this.roll, hF = S.tf / 2, hR = S.tr / 2;
    if ((this.tuned = (this.tuned | 0) - 1) < 0) this.tune(ms); const { kF, kR, cF, cR, aF, aR, toeC, toeS } = this.K;
    let sumF = 0, mp = 0, mr = 0; const rollF = (this.comp[0] - this.comp[1]) / 2, rollR = (this.comp[2] - this.comp[3]) / 2, Fs = this.Fz, wb = env.bump || ZERO4;
    for (let i = 0; i < 4; i++) { const f = i < 2, left = i % 2 === 0 ? 1 : -1, lx = f ? a : -b, hw = f ? hF : hR, ly = left * hw;
      const x = this.heave - P * lx + R * ly + wb[i], dx = this.vh - this.vp * lx + this.vr * ly; // pitch + = nose up, roll + = left side down
      this.comp[i] = x; let F = ms * G * (f ? wf : 1 - wf) / 2 + (f ? kF : kR) * x + (f ? cF : cR) * dx + (f ? aF * rollF : aR * rollR) * left; const lim = (f ? st.rideF : st.rideR) / 1000 - .002; if (x > lim) F += (x - lim) * 2.2e6; F = Math.max(0, F);
      const geo = (f ? .022 : .04) * (f ? this.fy[0] + this.fy[1] : this.fy[2] + this.fy[3]) / (2 * hw) * left * -1; sumF += F; mp += F * lx; mr -= F * ly; Fs[i] = Math.max(0, F + S.mu * ge + geo); }
    const roughScrape = Math.max(0, .006 - hf) + Math.max(0, .006 - hr); this.scrape = roughScrape * v;
    this.vh += dt * (ms * ge + LF + LR - sumF) / ms; this.heave += dt * this.vh;
    this.vp += dt * (mp - LF * a + LR * b + ms * this.ax * (S.hcg - .02)) / S.Iy; this.pitch += dt * this.vp;
    this.vr += dt * (mr - ms * this.ay * (S.hcg - .03)) / S.Ix; this.roll += dt * this.vr;
    this.pitch = clamp(this.pitch, -.06, .06); this.roll = clamp(this.roll, -.08, .08); this.heave = clamp(this.heave, -.05, .09);
    // ---- tyres
    const wet = env.wet || 0, Fx = this.fx, Fy = this.fy; let sumX = 0, sumY = 0, mz = 0, rollR2 = 0;
    // ---- power unit
    const top = this.tops || (this.tops = gearTops(st.final)), ratio = REVTOP / (top[this.gear - 1] / S.Rr), wr = (this.w[2] + this.w[3]) / 2;
    let rpm = Math.abs(wr) * ratio * 30 / Math.PI; this.shiftT = Math.max(0, this.shiftT - dt); this.sinceShift = (this.sinceShift || 0) + dt;
    const launchRpm = 4200 + this.thr * 5200, engine = Math.max(rpm, Math.min(launchRpm, 9500)); this.rpm += clamp(engine - this.rpm, -dt * 60000, dt * 45000);
    if (this.assist.gears) { if (rpm > 11750 && this.gear < 8 && this.sinceShift > .12) this.shift(1); else if (this.gear > 1 && this.sinceShift > .09) { const dn = rpm * top[this.gear - 1] / top[this.gear - 2]; if (dn < (this.brk > .1 ? 11300 : this.thr > .6 ? 9900 : 9000)) this.shift(-1); } }
    else { if (inp.up) this.shift(1); if (inp.down && rpm * top[this.gear - 1] / top[Math.max(0, this.gear - 2)] < 13500) this.shift(-1); }
    this.limiter = rpm > 12900; const re = this.rpm, flowK = re < 10500 ? .36 + .64 * re / 10500 : re > 12400 ? Math.max(0, 1 - (re - 12400) / 900) : 1;
    this.turbo += ((this.thr > .05 ? 1 : .35) - this.turbo) * dt * (this.thr > .05 ? 3.2 : 1.1) * (.4 + re / 11000);
    let thr = this.thr; if (this.assist.tc) { const over = Math.max(this.slip[2], this.slip[3]); this.tcCut = clamp((this.tcCut || 0) + dt * ((over > .98 ? Math.min(3, over - .98) * 60 : -4.5)), 0, 1); thr *= 1 - this.tcCut; }
    const kmh = v * 3.6, on = this.shiftT > 0 ? .15 : 1; let pice = S.ice * this.perf * flowK * clamp(this.turbo, 0, 1) * thr * on * (this.fuel > 0 ? 1 : .2);
    // MGU-K: 300 kW, tapering with speed; overtake mode keeps 350 kW to 337 km/h
    this.over = !!(inp.overtake && env.canOver !== false && this.soc > 1e5); const cap = this.over ? Math.min(S.kOver, Math.max(0, (7100 - 20 * kmh) * 1000)) : Math.min(S.k, Math.max(0, (kmh < 340 ? 1800 - 5 * kmh : 6900 - 20 * kmh) * 1000));
    const mode = inp.ers ?? 1, share = mode === 1 ? clamp(1 - (kmh - 235) / 110, .3, 1) : mode ? 1 : clamp(1 - (kmh - 150) / 90, 0, 1) * .8; let pk = 0;
    if (kmh > 50 && thr > .3 && this.soc > 0 && (this.shiftT <= 0 || this.kickT > 0)) { const need = this.over ? 1 : this.soc < 4e5 ? this.soc / 4e5 : share; pk = cap * need * clamp((thr - .3) / .6, 0, 1); this.soc -= pk / .96 * dt; }
    if (mode === 0 && thr > .97 && kmh > 265 && this.soc < S.soc) { pk = -140e3; this.soc += 130e3 * dt; this.recharged += 130e3 * dt; }
    let Tdrive = (pice * .96 + pk) / Math.max(Math.abs(wr), 9); const Tmax = 560 * ratio + (pk > 0 ? 260 * ratio : 0); Tdrive = Math.min(Tdrive, Tmax); this.power = pice + Math.max(0, pk);
    this.fuel = Math.max(0, this.fuel - pice / 21.2e6 * dt / 1.0);
    const Ird = S.Iwr + .5 * S.Ie * ratio * ratio * clamp((rpm - 4800) / 2600, 0, 1); // the engine turns with the wheels, and in first gear it weighs far more than they do
    if (this.kickT > 0) { this.kickT -= dt; Tdrive += this.kickQ * ratio * this.thr; } const ebrake = this.thr < .05 && vx > 3 ? 90 * ratio / 4 * (re / 12000) : 0;
    // ---- brakes, rear blended with harvest
    const Tb = 15500 * st.brakeForce / 96 * this.brk; let bF = Tb * st.brakeBias / 100, bR = Tb * (1 - st.brakeBias / 100), kb = 0;
    if (this.brk > .02 && kmh > 30 && this.soc < S.soc && this.recharged < S.rechargeLap) { kb = Math.min(S.harvest, bR * Math.abs(wr) * .8); const e = kb * .95 * dt; this.soc = Math.min(S.soc, this.soc + e); this.recharged += e; }
    else if (this.thr < .1 && kmh > 80 && this.soc < S.soc && this.recharged < S.rechargeLap) { kb = 90e3; Tdrive -= kb / Math.max(Math.abs(wr), 20); const e = kb * .95 * dt; this.soc += e; this.recharged += e; }
    this.kPower = pk - kb; const dw = this.w[2] - this.w[3], lockT = 90 + Math.abs(Tdrive - ebrake) * (Tdrive > 0 ? st.diffOn : st.diffOff) / 100 * .75, Td = clamp(dw * 260, -lockT, lockT);
    const r0 = this.r, opt = (c.lo + c.hi) / 2, half = (c.hi - c.lo) / 2, wl = c.wet || 0;
    for (let i = 0; i < 4; i++) {
      const f = i < 2, left = i % 2 === 0 ? 1 : -1, N = Fs[i], sf = this.surf[i], RW = f ? S.Rf : S.Rr, cd2 = f ? cD : toeC, sd2 = f ? sD : left * toeS, hw = f ? hF : hR, px = vx - left * r0 * hw, py = vy + (f ? a : -b) * r0;
      const ux = px * cd2 + py * sd2, uy = -px * sd2 + py * cd2, au = Math.abs(ux), den = Math.max(au, 2.5);
      const tn = uy / den, t2 = tn * tn, alT = t2 < .04 ? tn * (1 - t2 * (.33333 - t2 * .2)) : Math.atan(tn), rx = dt * Math.max(au, 4) / (f ? .24 : .3), rel = rx / (1 + rx * (.5 + rx * .08333)); /* quick forms of atan and 1 - exp(-x), right to a few parts in a hundred thousand */ this.al[i] += (alT - this.al[i]) * rel; const al = this.al[i];
      // grip
      const N0 = 4200, T = this.Ts[i], off = Math.max(0, Math.abs(T - opt) - half * .8) / 45, tK = Math.max(.72, 1 - off * off * .55 - off * .06);
      const w = this.wear[i], wK = 1 - w * .09 - Math.max(0, w - .7) * .55, wetK = wet > 0 ? 1 - wet * (wl ? .1 - wl * .02 + Math.max(0, wet - .7) * (wl === 1 ? .25 : 0) : .44) - SWET[sf] * wet : (wl ? .93 : 1);
      const aqua = wet > .3 ? 1 - clamp((v - (wl === 2 ? 82 : wl === 1 ? 72 : 45)) / 60, 0, .45) * wet : 1, press = f ? st.pressF - 25.4 : st.pressR - 22.4, cam = f ? st.camberF : st.camberR, camO = f ? -2.9 : -1.3;
      let mu = (f ? 2.20 : 2.21) * c.mu * (1 - .052 * (N - N0) / N0) * tK * wK * wetK * aqua * SGRIP[sf] * (1 - (env.dust ? env.dust[i] : 0)) * (1 - this.muck[i] * .09) * (1 - this.flat[i] * .05) * (1 - press * press * .0035); mu = Math.max(.15, mu);
      const muX = mu * (1.02 + (cam - camO) * .018), muY = mu * (1 - (cam - camO) * (cam - camO) * .012 - Math.max(0, cam - camO) * .018);
      const kp = .088, ap = this.peakF(i) , sy = (al < .25 && al > -.25 ? al * (1 + al * al * .36) : Math.tan(al)) / ap; let om = this.w[i];
      // wheel spin, solved implicitly so it is stable at any speed
      const I = f ? S.Iwf : Ird, brake = (f ? bF / 2 : bR / 2) * this.brakeFade(i) * (this.assist.abs ? this.absK(i, dt) : 1), drive = f ? 0 : (Tdrive - ebrake) / 2 - Td / 2 * left;
      const sv = Math.max(au, 3); force(om, RW, ux, sv, kp, sy, N * muX, N * muY); const fa = fX, dO = .05; force(om + dO, RW, ux, sv, kp, sy, N * muX, N * muY); const kS = Math.max(0, (fX - fa) / dO) * RW; const bt = brake * (Math.abs(om) < 1 ? om : sgn(om));
      const acc = (drive - fa * RW - bt) / I; const on2 = om + dt * acc / (1 + dt * (kS + (Math.abs(om) < 1 ? brake : 0)) / I); this.w[i] = om * on2 < 0 && brake > 50 && Math.abs(drive) < brake ? 0 : on2; om = this.w[i];
      force(om, RW, ux, sv, kp, sy, N * muX, N * muY); const f0x = fX, f0y = fY; let fx = f0x, fy = f0y; const slow = clamp(au / 1.5 + Math.abs(uy) / 1.5, 0, 1); fy *= clamp(.15 + slow, 0, 1); this.slip[i] = fR; this.sx[i] = (om * RW - ux); this.sy[i] = uy;
      const roll = N * SROLL[sf] * clamp(ux, -1, 1) * (sf === 4 ? clamp(1.3 - au / 90, .5, 1.3) : 1); fx -= roll; rollR2 += roll; Fx[i] = fx; Fy[i] = fy;
      const gx = fx * cd2 - fy * sd2, gy = fx * sd2 + fy * cd2; sumX += gx; sumY += gy; mz += gy * (f ? a : -b) - gx * left * hw;
      // heat and wear
      const slideP = Math.abs(f0x * (om * RW - ux)) + Math.abs(f0y * uy), air = env.air ?? 22, cool = (T - air) * (.022 + v * .00072) * (1 + wet * 1.0);
      this.Ts[i] += dt * (slideP * (f ? .60e-3 : .36e-3) * (1 - press * .02) + N * v * 1.5e-5 - cool - (T - this.Tc[i]) * .32); this.Tc[i] += dt * (T - this.Tc[i]) * .045; this.Ts[i] = clamp(this.Ts[i], air, 260);
      this.wear[i] = Math.min(1, this.wear[i] + dt * slideP * c.wear * (1 + Math.max(0, T - c.hi) * .03) * (wl && !wet ? 5 : 1) * 1.65e-8 * (env.wearK ?? 1));
      // grass, gravel and marbles stick to hot rubber and take a few hundred metres to clean; a locked wheel wears a flat
      const dirty = sf >= 3 ? (sf === 4 ? 1 : .8) : env.dust && env.dust[i] > .016 ? .22 : 0; this.muck[i] += au * dt * (dirty > this.muck[i] ? (dirty - this.muck[i]) / 9 : -this.muck[i] / 110);
      if (sf < 3 && au > 9 && Math.abs(om * RW) < au * .3) this.flat[i] = Math.min(1, this.flat[i] + dt * au * N * (wet > .3 ? .15 : 1) * 2.6e-6);
      this.Tb[i] += dt * (brake * Math.abs(om) * (f ? 1 : .62) / 1050 - (this.Tb[i] - air) * (.035 + v * .0042)); this.Tb[i] = clamp(this.Tb[i], air, 1300);
    }
    // ---- chassis
    const gradeF = -m * G * (env.grade || 0), bankF = m * G * (env.bank || 0), scr = this.scrape > .05 ? Math.min(2500, this.scrape * 2500) : 0;
    const X = sumX - (drag + scr) * sgn(vx) * (av > .05 ? 1 : 0) + gradeF, Y = sumY + bankF - q * .9 * clamp(vy / Math.max(v, 1), -1, 1); const axI = X / m, ayI = Y / m;
    this.vx += dt * (axI + this.r * vy); this.vy += dt * (ayI - this.r * vx); this.r += dt * (mz - this.r * (160 + v * 9)) / S.Iz;
    const tau = dt * 60; this.ax += (sumX / m - drag / m - this.ax) * Math.min(1, tau); this.ay += (sumY / m - this.ay) * Math.min(1, tau);
    if (v < .4 && this.thr < .02 && this.brk > .05) { this.vx *= .9; this.vy *= .9; this.r *= .9; }
    const wx = this.vx * sinP + this.vy * cosP, wz = this.vx * cosP - this.vy * sinP; this.x += wx * dt; this.z += wz * dt; this.psi += this.r * dt; this.dist += v * dt;
  }
  /** what follows from the setup and the fuel load, refreshed four times a second */
  tune(ms) { const st = this.setup, K = this.K || (this.K = {}), t = -st.toeR * Math.PI / 180; this.tuned = 120; K.kF = st.springF * 1000; K.kR = st.springR * 1000; K.cF = 2 * .62 * Math.sqrt(K.kF * ms * .23); K.cR = 2 * .62 * Math.sqrt(K.kR * ms * .27); K.aF = 30e3 + st.arbF * 32e3; K.aR = 40e3 + st.arbR * 36e3; K.toeC = Math.cos(t); K.toeS = Math.sin(t); }
  /** the slip angle where a tyre grips best: a loaded tyre twists further before it lets go */
  peakF(i) { const f = i < 2, p = f ? this.setup.pressF - 25.4 : this.setup.pressR - 22.4; return (f ? .088 : .080) * (1 - p * .012) * (.93 + .07 * (this.Fz ? this.Fz[i] : 4200) / 4200); }
  brakeFade(i) { const T = this.Tb[i]; return T < 250 ? .72 + T / 250 * .28 : T > 1000 ? Math.max(.6, 1 - (T - 1000) / 600) : 1; }
  absK(i, dt) { const s = this.abs || (this.abs = [1, 1, 1, 1]), over = this.sx[i] < 0 && this.slip[i] > 1.02; s[i] = clamp(s[i] + dt * (over ? -(this.slip[i] - .95) * 38 : 3.5), .12, 1); return s[i]; }
  shift(d) { const g = clamp(this.gear + d, 1, 8); if (g === this.gear) return; const top = this.tops; if (d > 0 && top) { this.kickT = .022; this.kickQ = SPEC.Ie * Math.min(this.rpm, 12600) * Math.PI / 30 * (1 - top[this.gear - 1] / top[g - 1]) / .022; } /* the slowing engine hands its spin to the car: the shove of every upshift */ this.gear = g; this.shiftT = d > 0 ? .022 : .03; this.sinceShift = 0; }
  kick(ix, iz, lever) { const c = Math.cos(this.psi), s = Math.sin(this.psi), m = SPEC.mass + this.fuel; this.vx += (ix * s + iz * c) / m; this.vy += (ix * c - iz * s) / m; this.r += lever / SPEC.Iz; }
}
const NOWAKE = { drag: 0, df: 0 }, ZERO4 = [0, 0, 0, 0];
