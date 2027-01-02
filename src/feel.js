// What the body feels: the car's real movement, passed on to the camera and to the controller in your hands.
// The head sits on a spring. Bumps, kerbs, gear changes and hits push it, so nothing here is made-up shaking.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
/** moves one spring a little way: s = [place, speed], pushed with f (m/s2); w = how fast it swings, z = how soon it settles */
const swing = (s, f, w, z, dt) => { s[1] += (f - w * w * s[0] - 2 * z * w * s[1]) * dt; s[0] += s[1] * dt; };
export class Feel {
  constructor() { this.y = [0, 0]; this.z = [0, 0]; this.x = [0, 0]; this.n = [0, 0]; this.out = { x: 0, y: 0, z: 0, nod: 0, tilt: 0 }; this.next = 0; this.clear(); }
  clear() { for (const s of [this.x, this.y, this.z, this.n]) s[0] = s[1] = 0; this.vh = this.vp = this.ax = this.ay = 0; this.bump = [0, 0, 0, 0]; this.gear = 0; this.jolt = 0; const o = this.out; o.x = o.y = o.z = o.nod = o.tilt = 0; }
  /** once a picture. r: the racer, body: what the camera reads, rumble: may the controller shake */
  step(r, dt, body, rumble, pad) {
    const c = r.car, b = r.env.bump, o = body.feel = this.out; if (!(dt > 0) || dt > .1 || calm.matches || r.lane) { this.clear(); this.shake(r, rumble, pad); return; }
    const S = c.surf, teeth = (S[0] === 1 || S[1] === 1 || S[2] === 1 || S[3] === 1) ? 22 * clamp(c.speed / 30, 0, 1) * Math.sin(c.dist * 13.66) : 0; // kerb teeth, 46 cm apart as in the sound
    // how hard the car was thrown up, tipped and pushed since the last picture
    let road = 0, lean = 0; for (let i = 0; i < 4; i++) { const d = (b[i] - this.bump[i]) / dt; this.bump[i] = b[i]; road += d * .25; lean += (i % 2 ? -d : d) * .25; }
    const up = clamp(-(c.vh - this.vh) / dt * 2.4 + road * 42 + teeth, -75, 75), tip = clamp((c.vp - this.vp) / dt, -9, 9), push = clamp((c.ax - this.ax) / dt * .02, -25, 25), side = clamp((c.ay - this.ay) / dt * .012, -18, 18); this.vh = c.vh; this.vp = c.vp; this.ax = c.ax; this.ay = c.ay;
    if (r.hit > 1.2) this.jolt = Math.min(1, r.hit * .09); const j = this.jolt * 60; this.jolt *= Math.exp(-dt * 30);
    for (let k = Math.ceil(dt / .004), h = dt / k; k > 0; k--) { swing(this.y, up - j, 42, .45, h); swing(this.z, -push * 1.6 - j, 26, .5, h); swing(this.x, side + lean * 6, 30, .5, h); swing(this.n, tip * .5 + up * .05, 48, .45, h); }
    o.y = clamp(this.y[0], -.016, .016); o.z = clamp(this.z[0], -.030, .030); o.x = clamp(this.x[0], -.014, .014); o.nod = clamp(this.n[0], -.006, .006); o.tilt = clamp(this.x[0] * .35, -.005, .005); this.shake(r, rumble, pad);
  }
  /** the heavy motor carries kerbs, bumps and hits; the light one carries tyres close to letting go. Triggers, where they can: brake for a locking wheel, throttle for a spinning one. */
  shake(r, on, pad) {
    const c = r.car, t = performance.now(); if (c.gear > this.gear && this.gear) this.kick = t + 55; this.gear = c.gear; if (t < this.next) return; this.next = t + 45; const p = on && pad !== undefined ? navigator.getGamepads?.()[pad] : null, m = p?.vibrationActuator; if (!m?.playEffect) return;
    const v = c.speed, go = clamp(v / 20, 0, 1), S = c.surf, kerb = (S[0] === 1 || S[2] === 1 ? .5 : 0) + (S[1] === 1 || S[3] === 1 ? .5 : 0); let rough = 0; for (let i = 0; i < 4; i++) rough += S[i] > 2 ? .18 : 0;
    const F = Math.max(c.slip[0], c.slip[1]), B = Math.max(c.slip[2], c.slip[3]), edge = s => clamp((s - .8) * 1.1, 0, 1), heavy = clamp(Math.max(kerb * .65, rough, Math.abs(this.y[1]) * .8, this.jolt, c.scrape * 1.5) * go + (r.hit > 1.2 ? .8 : 0), 0, 1), light = clamp(Math.max(edge(F), edge(B)) * .45 * go + (t < this.kick ? .35 : 0) + (c.limiter ? .25 : 0), 0, 1);
    const has = m.effects?.includes('trigger-rumble'), L = has ? edge(F) * (c.brk > .2 ? .8 : 0) * go : 0, R = has ? edge(B) * (c.thr > .3 ? .6 : 0) : 0; if (heavy + light + L + R < .02) { if (this.was) m.reset?.(); this.was = false; return; } this.was = true;
    m.playEffect(has ? 'trigger-rumble' : 'dual-rumble', { duration: 80, strongMagnitude: heavy, weakMagnitude: light, leftTrigger: L, rightTrigger: R }).catch(() => {});
  }
}
