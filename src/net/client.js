// Connection to the race room, a shared clock, and the other cars moved forward to the present moment.
import { F, KIND, pack, unpack } from './wire.js';
export class Net {
  constructor(on) { this.on = on; this.off = 0; this.rtt = 9; this.samples = []; this.cars = new Map(); this.buf = new ArrayBuffer(8 + F * 8); new Uint8Array(this.buf)[0] = KIND.ME; this.fa = new Float64Array(this.buf, 8); this.open(); }
  open() { const w = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room`); w.binaryType = 'arraybuffer'; w.onopen = () => { this.up = true; this.on('up'); this.ping(); clearInterval(this.pt); this.pt = setInterval(() => this.ping(), 1500); for (let i = 1; i < 6; i++) setTimeout(() => this.ping(), i * 120); }; w.onclose = () => { clearInterval(this.pt); this.up = false; this.on('down'); setTimeout(() => this.open(), 1500); }; w.onmessage = e => { if (typeof e.data === 'string') { const m = JSON.parse(e.data); if (m.t === 'pong') this.pong(m); else { if (m.t === 'hello') this.id = m.id; this.on(m.t, m); } } else this.snap(e.data); }; }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); } ping() { this.send({ t: 'ping', c: performance.now() / 1000 }); }
  pong(m) { const c = performance.now() / 1000, r = c - m.c; this.samples.push([r, m.s + r / 2 - c]); if (this.samples.length > 12) this.samples.shift(); const b = this.samples.reduce((a, q) => q[0] < a[0] ? q : a); this.rtt = b[0]; this.off = this.off ? this.off + (b[1] - this.off) * .5 : b[1]; }
  get now() { return performance.now() / 1000 + this.off; }
  state(s) { if (this.ws.readyState !== 1 || this.ws.bufferedAmount > 20000) return; pack(s, this.fa); this.ws.send(this.buf); }
  snap(b) { const d = new DataView(b), n = d.getUint16(2, true), base = d.getFloat64(8, true), a = new Float64Array(F); let o = 16; for (let k = 0; k < n; k++) { const id = d.getUint32(o, true); o += 4; for (let i = 0; i < F; i++, o += 4) a[i] = d.getFloat32(o, true); a[0] += base; let c = this.cars.get(id); if (!c) this.cars.set(id, c = new Remote()); c.push(unpack(a), this.now); } }
}
const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Remote {
  constructor() { this.st = null; this.x = this.z = this.psi = 0; this.ex = this.ez = this.ep = 0; this.v = 0; }
  at(t, s = this.st) { const e = Math.min(.25, Math.max(0, t - s.t)), h = s.r * e * .5, c = Math.cos(h), q = Math.sin(h); return [s.x + (s.vx * c + s.vz * q) * e, s.z + (s.vz * c - s.vx * q) * e, s.psi + s.r * e]; }
  push(s, now) { const old = this.st; if (old && s.t <= old.t) return; if (old) { const a = this.at(now, old), b = this.at(now, s); const dx = a[0] + this.ex - b[0], dz = a[1] + this.ez - b[1]; if (dx * dx + dz * dz < 64) { this.ex = dx; this.ez = dz; this.ep = ang(a[2] + this.ep - b[2]); } else this.ex = this.ez = this.ep = 0; } this.st = s; this.got = now; }
  step(now, dt) { if (!this.st) return; const k = Math.exp(-dt * 9); this.ex *= k; this.ez *= k; this.ep *= k; const p = this.at(now); this.x = p[0] + this.ex; this.z = p[1] + this.ez; this.psi = p[2] + this.ep; this.v = Math.hypot(this.st.vx, this.st.vz); }
}
