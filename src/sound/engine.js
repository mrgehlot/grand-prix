// The live sound of the car, one sample at a time. Nothing here is a recording: every explosion in every cylinder is its own event.
// This file knows nothing about the browser, so the same code runs in the audio thread, in a worker, and in Node for tests.
//
// A 90-degree V6 fires unevenly (90 then 150 degrees apart). Three cylinders share each header; both headers meet at one turbo,
// and one tailpipe lets it all out. Pressure waves bounce in those pipes, and loud waves steepen as they travel: that is the rasp.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const FIRE = [0, 90, 240, 330, 480, 570].map(a => a / 720);

/** Each engine maker's own voice. Pipe lengths in metres there and back, hot gas at about 600 m/s. Invented for character, not measured. */
export const VOICES = {
  Mercedes: { head: [.92, 1.00], tail: 1.72, bright: .50, rough: .09, rasp: 1.0, body: 205, uneven: [1, .95, 1.03, .97, 1.01, .96], pop: .8 },
  Ferrari: { head: [.80, .84], tail: 1.52, bright: .60, rough: .07, rasp: 1.35, body: 250, uneven: [1, 1.02, .97, 1.03, .99, 1.01], pop: 1 },
  'Red Bull Ford': { head: [.98, 1.10], tail: 1.84, bright: .48, rough: .13, rasp: 1.1, body: 180, uneven: [1.05, .9, 1.02, .93, 1.06, .9], pop: 1.1 },
  Audi: { head: [.88, 1.02], tail: 1.62, bright: .56, rough: .12, rasp: 1.3, body: 195, uneven: [1.04, .92, .98, 1, 1.05, .93], pop: 1.4 },
  Honda: { head: [.76, .80], tail: 1.44, bright: .62, rough: .06, rasp: 1.15, body: 270, uneven: [1, 1, 1.02, .99, .98, 1.01], pop: .7 },
};

/** The mix inside the pipes, fitted against the overtones of recorded V6 turbo race cars. */
export const K = { air: 11.4, body: .3, turb: .62, sat: .2, hiss: .28, rough: .85, head: .44, tail: .2, d1: .4, d2: 2, push: 1.15, lvl: 1.05 };

/** fast white noise, -1 to 1 */
class Rnd { constructor(s) { this.s = (s * 7919 + 13) | 0 || 1; } next() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x; return x * 4.656612875e-10; } }

/** a struck or blown resonance: two poles at f hertz that ring for about t seconds */
class Ring {
  constructor(sr, f, t) { this.sr = sr; this.y1 = this.y2 = 0; this.tune(f, t); }
  tune(f, t) { const r = Math.exp(-1 / (t * this.sr)), w = TAU * Math.min(f, this.sr * .45) / this.sr; this.a = 2 * r * Math.cos(w); this.b = -r * r; this.g = (1 - r) * 2; }
  run(x) { const y = x * this.g + 1e-20 + this.a * this.y1 + this.b * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}

export class Engine {
  constructor(sr, voice = 'Mercedes', seed = 1) {
    this.sr = sr; this.rnd = new Rnd(seed); this.phase = (seed * .37) % 1; this.next = 0; while (this.next < 6 && FIRE[this.next] < this.phase) this.next++; this.next %= 6;
    this.rpm = 4000; this.thr = 0; this.boost = 0; this.hot = 0; this.cutT = 0; this.k = 0; this.v = 0; this.level = 0; this.kph = this.tph = this.gph = 0; this.bov = 0;
    // pressure behind each header: fast decay, rise, the slower push of the piston, and the hiss that rides on it
    this.a = [0, 0]; this.b = [0, 0]; this.p = [0, 0]; this.q = [0, 0]; this.h = [0, 0]; this.nz = [0, 0];
    this.hb = [new Float32Array(1024), new Float32Array(1024)]; this.hi = 0; this.hf = [0, 0]; this.tb = new Float32Array(2048); this.ti = 0; this.tf = 0; this.t1 = this.t2 = 0; this.dc = 0; this.last = 0; this.al = 0; this.in1 = this.in2 = 0; this.fl = 0;
    this.setVoice(voice);
  }
  setVoice(name) {
    if (this.name === name) return; this.name = name; const V = this.V = VOICES[name] || VOICES.Mercedes, sr = this.sr; this.hd = V.head.map(m => m / 600 * sr); this.td = V.tail / 600 * sr;
    this.body = new Ring(sr, V.body, .006); this.box = new Ring(sr, 430, .004); this.box2 = new Ring(sr, 960, .0022); this.case = new Ring(sr, 2350, .0016);
  }
  /** cut the spark for a moment: every upshift does this */
  shift(up) { this.cutT = up ? .024 : 0; if (up) this.hot = Math.min(1, this.hot + .25); else { this.blip = .05; } }
  /**
   * Adds n samples. ex: from the tailpipe, im: what the driver hears ahead of and around the engine (may be null for other cars).
   * s: {rpm, thr 0-1, turbo 0-1, k (MGU-K watts, minus = harvesting), v m/s, limiter}
   */
  run(s, ex, im, n) {
    const sr = this.sr, V = this.V, R = this.rnd, a = this.a, b = this.b, p = this.p, q = this.q, hN = this.h, nz = this.nz, ease = 1 - Math.exp(-1 / (sr * .006)), slow = 1 - Math.exp(-1 / (sr * .02));
    const thrT = clamp(s.thr || 0, 0, 1), rpmT = Math.max(3500, s.rpm || 3500), kT = clamp((s.k || 0) / 35e4, -1.2, 1.2), vT = s.v || 0, was = this.thr;
    // lifting off dumps the boost through a valve: a breath that flutters
    if (was > .55 && thrT < .15 && this.boost > .45) this.bov = this.boost; this.boost += ((s.turbo ?? thrT) - this.boost) * .2;
    const load = clamp(this.thr * (.45 + .55 * this.boost), 0, 1), c1 = Math.exp(-1 / (sr * ((.00038 - .00010 * load) * K.d1))), c2 = Math.exp(-1 / (sr * ((.00010 - .00003 * load) * K.d2))), c3 = Math.exp(-1 / (sr * (.0013 + 2.2 / rpmT))), c4 = Math.exp(-1 / (sr * .00042)), cN = Math.exp(-1 / (sr * .0009));
    const turb = (V.bright * .62 + .30 * load) * K.turb * 44100 / sr, tg = clamp(turb, .1, .95), ag = 1 - Math.exp(-TAU * 950 / sr), rasp = V.rasp * (1.2 + 5.5 * load) * sr / 48000, inv = 1 / 120 / sr, kHz = TAU / 60 * 12.5 / sr, tw = TAU * (4300 + this.boost * 5200 + rpmT * .09) / sr, popP = V.pop * .085, gw = TAU * 33 / sr;
    for (let i = 0; i < n; i++) {
      this.rpm += (rpmT - this.rpm) * ease; this.thr += (thrT - this.thr) * slow; this.k += (kT - this.k) * slow * .5; this.v += (vT - this.v) * slow; const inc = this.rpm * inv; this.phase += inc; if (this.cutT > 0) this.cutT -= 1 / sr;
      if (this.thr > .6) this.hot += (1 - this.hot) * 4e-5; else if (this.thr < .1) this.hot *= .999985;
      // ---- is a cylinder due?
      let due = false; if (this.phase >= 1) { if (this.next === 0 || this.next > 5) { this.phase -= 1; this.next = 0; due = this.phase >= FIRE[0]; } else due = true; } else due = this.next < 6 && this.phase >= FIRE[this.next];
      if (due) {
        const c = this.next, bank = c & 1, late = clamp((this.phase - FIRE[c]) / inc, 0, 1); this.next = c + 1;
        const cut = this.cutT > 0 || (s.limiter && R.next() > -.1), fire = cut ? 0 : this.thr * (.42 + .58 * this.boost), wob = 1 + R.next() * V.rough * K.rough * (1.25 - load * .6) * 1.3; let A = (.52 + .48 * fire) * V.uneven[c] * wob, hiss = .34 + .34 * fire;
        // fuel left in the pipe goes off late, in the exhaust: the crackle when you lift, and the crack of a shift
        if ((this.thr < .12 && this.rpm > 6200 || cut) && R.next() > 1 - 2 * popP * this.hot * (cut ? 4 : 1)) { const big = .7 + .9 * Math.abs(R.next()); A += big * (.5 + .5 * this.hot); hiss = 1.5 * big; this.hot *= cut ? .86 : .965; }
        const w1 = A * Math.pow(c1, late), w2 = A * Math.pow(c2, late); a[bank] += w1; b[bank] += w2; p[bank] += A * .30; q[bank] += A * .30; hN[bank] += A * hiss;
      }
      // ---- headers
      const hi = this.hi; let sum = 0;
      for (let k = 0; k < 2; k++) {
        a[k] *= c1; b[k] *= c2; p[k] *= c3; q[k] *= c4; hN[k] *= cN; nz[k] += (R.next() - nz[k]) * .55; const B = this.hb[k], D = this.hd[k], d0 = D | 0, f = D - d0, back = B[(hi - d0) & 1023] * (1 - f) + B[(hi - d0 - 1) & 1023] * f; this.hf[k] += (back - this.hf[k]) * .36;
        const x = (a[k] - b[k]) * 1.25 + (p[k] - q[k]) * K.push + nz[k] * hN[k] * K.hiss - this.hf[k] * K.head; B[hi] = x; sum += k ? x * .88 : x;
      } this.hi = (hi + 1) & 1023;
      // ---- turbo wheel smooths the pulses, then the tailpipe; loud waves run faster than quiet ones, so their fronts steepen
      this.t1 += (sum - this.t1) * tg; this.t2 += (this.t1 - this.t2) * tg; const T = this.tb, ti = this.ti, D = this.td, e0 = D | 0, ef = D - e0, ret = T[(ti - e0) & 2047] * (1 - ef) + T[(ti - e0 - 1) & 2047] * ef; this.tf += (ret - this.tf) * .30; const inW = this.t2 - this.tf * K.tail; T[ti] = inW;
      const rd = clamp(D * .5 - rasp * inW, 1, 1900), r0 = rd | 0, rf = rd - r0, y = T[(ti - r0) & 2047] * (1 - rf) + T[(ti - r0 - 1) & 2047] * rf; this.ti = (ti + 1) & 2047;
      this.dc += (y - this.dc) * .006; const z = y - this.dc, edge = z - this.last; this.last = z; this.al += (z - this.al) * ag; let o = (z * .3 + (z - this.al) * K.air * (.6 + .8 * V.bright) + this.body.run(z) * K.body) * K.lvl; o /= 1 + Math.abs(o) * K.sat; ex[i] += o;
      if (!im) continue;
      // ---- around the driver: air rushing in over the head, gears, the electric motor, the turbo
      const breath = this.box.run(sum) * 2.6 + this.box2.run(sum + nz[0] * load * .2) * 1.5, rattle = this.case.run(edge * 2 + R.next() * .05);
      this.kph += this.rpm * kHz; if (this.kph > TAU) this.kph -= TAU; const kk = Math.abs(this.k), h1 = Math.sin(this.kph), whine = kk * (h1 * .55 + h1 * h1 * h1 * .25 + Math.sin(this.kph * 2 + h1 * .5) * (this.k < 0 ? .5 : .22)) * (this.k < 0 ? 1.35 : 1);
      this.tph += tw; if (this.tph > TAU) this.tph -= TAU; this.gph += this.v * gw; if (this.gph > TAU) this.gph -= TAU; const mesh = Math.sin(this.gph + .6 * Math.sin(this.gph * .0769)) * Math.min(1, this.v / 50) * (.35 + .65 * this.thr);
      if (this.bov > .002) { this.fl += 27 / sr; if (this.fl > 1) this.fl -= 1; this.bov *= 1 - 7 / sr; } this.in1 += (R.next() - this.in1) * .32; const puff = (this.in1 - this.in2) * this.bov * (.35 + .65 * (1 - this.fl)); this.in2 += (this.in1 - this.in2) * .06;
      im[i] += breath * (.10 + .20 * load) + rattle * .30 + whine * .040 + Math.sin(this.tph) * .010 * this.boost * (.3 + .7 * this.thr) + mesh * .014 + puff * .50 + (this.in1 - this.in2) * .035 * this.boost * this.thr;
    }
  }
}

/** Everything the tyres, the floor and the air do. Stereo. */
export class Road {
  constructor(sr) {
    this.sr = sr; const R = this.r = [new Rnd(3), new Rnd(5)]; void R; this.s = { v: 0, scrub: [0, 0], slide: [0, 0], lock: 0, kerb: [0, 0], bump: 0, scrape: 0, gravel: 0, grass: 0, wet: 0, tow: 0, flat: 0, gust: 0 }; this.c = JSON.parse(JSON.stringify(this.s));
    this.low = [0, 0]; this.mid = [0, 0]; this.hi = [0, 0]; this.sb = [0, 0]; this.sc = [0, 0]; this.sp = [0, 0]; this.sq = [0, 0]; this.wn = [0, 0]; this.w2 = [0, 0]; this.sl = 0; this.sl2 = 0; this.dist = 0; this.fd = 0; this.side = 0; this.th = 0; this.hp = [0, 0]; this.wob = 0; this.tick = 0;
    this.scrub = [new Ring(sr, 420, .0028), new Ring(sr, 300, .0032)]; this.sing = [new Ring(sr, 905, .012), new Ring(sr, 690, .012)]; this.sing2 = [new Ring(sr, 1640, .006), new Ring(sr, 1310, .006)]; this.thud = [new Ring(sr, 62, .022), new Ring(sr, 74, .020)]; this.slap = [new Ring(sr, 235, .007), new Ring(sr, 262, .007)]; this.rat = [new Ring(sr, 1150, .002), new Ring(sr, 1420, .002)]; this.plank = [new Ring(sr, 2700, .0025), new Ring(sr, 3900, .0018)]; this.stone = [new Ring(sr, 520, .004), new Ring(sr, 1900, .0016)];
  }
  run(t, L, Rt, n, inside) {
    const sr = this.sr, c = this.c, e = Math.min(1, n / (sr * .012)); for (const k in c) { const q = t[k] ?? this.s[k]; if (typeof c[k] === 'object') { c[k][0] += (q[0] - c[k][0]) * e; c[k][1] += (q[1] - c[k][1]) * e; } else c[k] += (q - c[k]) * (k === 'v' ? e : Math.min(1, e * 1.5)); }
    const v = c.v, V = v / 90, road = clamp(V, 0, 1.2), air = clamp(V * V, 0, 1.3), cut = clamp(.02 + V * .055, .02, .12), tooth = .46, pan = [.8, .55], out = [L, Rt], A = this.r, off = Math.max(c.gravel, c.grass);
    if (++this.tick % 6 === 0) { this.wob += (A[0].next() * .07 - this.wob) * .3; const w = 1 + this.wob + V * .12; for (let k = 0; k < 2; k++) { this.sing[k].tune((k ? 690 : 905) * w, .006 + .012 * c.slide[k]); this.sing2[k].tune((k ? 1310 : 1640) * w, .004 + .004 * c.slide[k]); } }
    for (let i = 0; i < n; i++) {
      // gusts: slow noise, so the wind never sits still
      this.sl += (A[0].next() - this.sl) * .0006; this.sl2 += (A[1].next() - this.sl2) * .0035; const gust = clamp(1 + this.sl * 22 + this.sl2 * 7 * (.4 + c.tow * 3), .25, 2.1);
      // kerb teeth come one by one, as the wheel reaches them
      this.dist += v / sr; let hitL = 0, hitR = 0; if (this.dist > tooth) { this.dist -= tooth; const g = Math.min(1, v / 18) * (.8 + .35 * Math.abs(A[0].next())); hitL = c.kerb[0] * g; hitR = c.kerb[1] * g; }
      if (c.flat > .01) { this.fd += v / 2.24 / sr; if (this.fd > 1) { this.fd -= 1; hitL += c.flat * 1.1; hitR += c.flat * 1.1; } }
      if (c.gravel > .02) { const p = c.gravel * v * 9 / sr; if (Math.abs(A[0].next()) < p) { const g = Math.abs(A[1].next()); if (A[1].next() > 0) hitL += g * .8; else hitR += g * .8; this.th = g; } }
      const nL = A[0].next(), nR = A[1].next(); let sf = this.scrub[0].run(nL) * c.scrub[0] * .55 + (this.sing[0].run(nR) * 1.1 + this.sing2[0].run(nL) * .5) * c.slide[0], sr2 = this.scrub[1].run(nR) * c.scrub[1] * .36 + (this.sing[1].run(nL) * 1.0 + this.sing2[1].run(nR) * .45) * c.slide[1]; sf *= 1 + this.sl2 * 5; sr2 *= 1 - this.sl2 * 5;
      const gr = (this.stone[0].run(this.th * nL) + this.stone[1].run(this.th * nR)) * .32; this.th *= .9965; const pl = c.scrape > .01 ? (this.plank[0].run(nL) + this.plank[1].run(nR)) * 1.5 * c.scrape * (.6 + this.sl2 * 9) : 0;
      for (let k = 0; k < 2; k++) {
        const w = k ? nR : nL, h = k ? hitR : hitL, H = h * 1.9; this.low[k] += (w - this.low[k]) * .018; this.mid[k] += (w - this.mid[k]) * cut * 1.3; this.sb[k] += (this.low[k] - this.sb[k]) * .018; this.hp[k] += (w - this.hp[k]) * .42; this.wn[k] += (w - this.wn[k]) * cut; this.w2[k] += (this.wn[k] - this.w2[k]) * .012; this.sp[k] += (w - this.sp[k]) * .22;
        let o = this.low[k] * road * .50 + this.sb[k] * (c.bump * 2.4 + c.bump * c.bump * 3) + (this.mid[k] - this.low[k]) * road * .11; // the road itself, and the suspension working over it
        o += (this.wn[k] - this.w2[k]) * air * gust * (inside ? .46 : .20) + this.sb[k] * air * gust * (inside ? 1.7 : .7) * (1 + c.tow * 2.5); // air past the helmet
        o += this.thud[k].run(H + (k ? hitL : hitR) * .7) * 3.2 + this.slap[k].run(H) * 1.1 + this.rat[k].run(H + w * h * .2) * .5; // kerb
        o += (w - this.hp[k]) * c.wet * (.03 + air * .15) + (this.sp[k] - this.low[k]) * c.wet * air * .25 + (this.sp[k] - this.low[k]) * c.grass * Math.min(1, v / 25) * .30 * gust + this.low[k] * off * Math.min(1, v / 20) * 1.1 + gr * c.gravel;
        o += sf * (k ? pan[1] : pan[1]) * .55 + sr2 * pan[0] * .55 + pl * .30; out[k][i] += o / (1 + Math.abs(o) * .35);
      }
    }
  }
}

/** One block of everything, as nine channels: tailpipe, around the driver, road left and right, and up to five other cars. */
export const CH = 9, RIVALS = 5;
export class Voice {
  constructor(sr) { this.sr = sr; this.me = new Engine(sr); this.road = new Road(sr); this.others = Array.from({ length: RIVALS }, (_, i) => new Engine(sr, 'Mercedes', i + 3)); this.s = null; this.age = 9; this.g = 0; this.og = new Float64Array(RIVALS); }
  /** m: {me: {...}, road: {...}, others: [{rpm, thr, mk, on}], inside, shift} */
  set(m) { this.s = m; this.age = 0; if (m.me?.mk) this.me.setVoice(m.me.mk); if (m.shift) this.me.shift(m.shift > 0); m.others?.forEach((o, i) => { const e = this.others[i]; if (!o || !e) return; if (o.mk) e.setVoice(o.mk); if (o.gear && e.gear && o.gear > e.gear && o.id === e.id) e.shift(true); e.gear = o.gear; e.id = o.id; }); }
  run(ch, n) {
    for (const c of ch) c.fill(0, 0, n); const s = this.s; this.age += n / this.sr; if (!s || this.age > 2) return; // the game stopped talking to us: fall silent
    this.me.run(s.me, ch[0], ch[1], n); if (s.road) this.road.run(s.road, ch[2], ch[3], n, s.inside);
    for (let k = 0; k < RIVALS; k++) { const o = s.others?.[k]; if (o?.on) this.others[k].run(o, ch[4 + k], null, n); }
    const to = this.age > .6 ? 0 : 1, g0 = this.g, d = (to - g0) * Math.min(1, n / (this.sr * .04)) / n; if (g0 !== 1 || d) for (const c of ch) for (let i = 0; i < n; i++) c[i] *= g0 + d * i; this.g = Math.abs(to - g0) < .002 ? to : g0 + d * n;
  }
}
