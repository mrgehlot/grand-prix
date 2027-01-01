// Questions the sim asks about the circuit: where am I, what is under this tyre, how steep is it.
const W = (i, n) => ((i % n) + n) % n;
const b64 = s => typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0));
export class Track {
  constructor(d) {
    const n = d.n; Object.assign(this, { d, n, step: d.step, len: n * d.step, startS: d.start * d.step, surf: b64(d.surf) });
    const F = a => Float64Array.from(a); this.x = F(d.x); this.z = F(d.z); this.y = F(d.y); this.hw = F(d.hw); this.bl = F(d.bl); this.br = F(d.br); this.sl = F(d.sl); this.sr = F(d.sr); this.line = F(d.line); this.kl = Uint8Array.from(d.kl, Number); this.kr = Uint8Array.from(d.kr, Number);
    this.tx = new Float64Array(n); this.tz = new Float64Array(n); this.grade = new Float64Array(n); this.kv = new Float64Array(n); this.k = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = W(i - 1, n), b = W(i + 1, n), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], L = Math.hypot(dx, dz); this.tx[i] = dx / L; this.tz[i] = dz / L; this.grade[i] = (this.y[b] - this.y[a]) / L; }
    for (let i = 0; i < n; i++) { const a = W(i - 4, n), b = W(i + 4, n); this.kv[i] = (this.grade[b] - this.grade[a]) / (8 * d.step); this.k[i] = -(this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b]) / (8 * d.step); }
    this.hints = new Map(); this.cells = new Map(); for (let i = 0; i < n; i++) { const k = (this.x[i] / 50 | 0) + ',' + (this.z[i] / 50 | 0); (this.cells.get(k) || this.cells.set(k, []).get(k)).push(i); }
  }
  find(x, z) { let b = 1e18, k = 0; for (let i = 0; i < this.n; i += 2) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < b) { b = d; k = i; } } return k; }
  /** Fills o with {i, f, s, d}: d is metres to the left of the centreline. o.i from last time keeps it quick and on the right piece of road. */
  locate(x, z, o) {
    const n = this.n; let i = o.i ?? this.find(x, z), b = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
    for (let g = 0; g < 60; g++) { const p = W(i + 1, n), q = W(i - 1, n), a = (this.x[p] - x) ** 2 + (this.z[p] - z) ** 2, c = (this.x[q] - x) ** 2 + (this.z[q] - z) ** 2; if (a < b && a <= c) { i = p; b = a; } else if (c < b) { i = q; b = c; } else break; }
    if (b > 90 * 90) { i = this.find(x, z); } let f = ((x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i]) / this.step; if (f < 0) { i = W(i - 1, n); f += 1; } f = Math.min(1, Math.max(0, f)); const j = W(i + 1, n);
    const cx = this.x[i] + (this.x[j] - this.x[i]) * f, cz = this.z[i] + (this.z[j] - this.z[i]) * f, tx = this.tx[i] + (this.tx[j] - this.tx[i]) * f, tz = this.tz[i] + (this.tz[j] - this.tz[i]) * f;
    o.i = i; o.f = f; o.s = (i + f) * this.step; o.d = ((x - cx) * tz - (z - cz) * tx) / Math.hypot(tx, tz); return o;
  }
  at(a, o) { const j = W(o.i + 1, this.n); return a[o.i] + (a[j] - a[o.i]) * o.f; }
  /** Surface code under a point at (i, d). */
  under(i, d) { const a = Math.abs(d), hw = this.hw[i]; if (a <= hw) return 0; const L = d > 0; if ((L ? this.kl : this.kr)[i] && a < hw + 1.25) return 1; const k = Math.min(this.d.SD - 1, a | 0); return this.surf[(((i / this.d.sSt) | 0) * 2 + (L ? 0 : 1)) * this.d.SD + k]; }
  height(o) { const d = o.d, y = this.at(this.y, o), hw = this.at(this.hw, o), s = d > 0 ? this.at(this.sl, o) : this.at(this.sr, o), a = Math.abs(d); let h = y + s * Math.min(a, hw + 1.5); if (a > hw + 1.5) { const i = o.i, B = (d > 0 ? this.bl : this.br)[i], x = this.x[i] + this.tz[i] * d, z = this.z[i] - this.tx[i] * d; const t = Math.min(1, (a - hw - 1.5) / Math.max(4, B + 6 - hw)); h += (this.ground(x, z) - h) * t * t * (3 - 2 * t); } return h; }
  ground(x, z) { const g = this.d.terrain, fx = Math.min(g.nx - 1.001, Math.max(0, (x - g.x0) / g.st)), fz = Math.min(g.nz - 1.001, Math.max(0, (z - g.z0) / g.st)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, h = g.h, k = j * g.nx + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + g.nx] * (1 - u) + h[k + g.nx + 1] * u) * v; }
  pos(s, d) { const f = W(s / this.step, this.n), i = f | 0, j = W(i + 1, this.n), t = f - i, tx = this.tx[i] + (this.tx[j] - this.tx[i]) * t, tz = this.tz[i] + (this.tz[j] - this.tz[i]) * t, x = this.x[i] + (this.x[j] - this.x[i]) * t + tz * d, z = this.z[i] + (this.z[j] - this.z[i]) * t - tx * d; return { x, z, psi: Math.atan2(tx, tz), i, f: t, d }; }
  /** Distance past the start line, 0..len */
  lap(s) { return W(s - this.startS, this.len); }
  grid(k) { return this.pos(this.startS - 10 - k * 8, k % 2 ? -3.1 : 3.1); }
}
