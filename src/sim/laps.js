// Laps, sectors and track limits for one car.
export class Laps {
  constructor(track) { this.t = track; this.at = track.d.sectors || [track.len / 3, track.len * 2 / 3]; /* metres past the line where sectors one and two end */ this.reset(0); }
  /** s: where the car stands on the grid, behind the line. */
  reset(now, s) { const L = this.t.len; this.last = s === undefined ? undefined : this.t.lap(s); this.prog = this.last === undefined ? 0 : this.last - (this.last > L / 2 ? L : 0); this.lap = 0; this.t0 = now; this.sec = 0; this.splits = []; this.valid = true; this.times = []; this.best = null; this.bestSplits = null; this.limits = 0; this.wasOff = false; this.cur = 0; this.trace = []; this.bestTrace = null; this.started = false; this.max = this.prog; }
  get lapS() { return this.last ?? 0; }
  /** returns an event object when a sector or lap ends */
  update(now, s, v, off, dt) {
    const L = this.t.len, p = this.t.lap(s); if (this.last === undefined) { this.last = p; this.prog = p > L / 2 ? p - L : p; this.max = this.prog; return null; }
    let d = p - this.last; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; if (Math.abs(d) > 400) d = 0; const a = this.prog; this.prog += d; this.last = p; let ev = null;
    if (off >= 4 && !this.wasOff && v > 15) { this.valid = false; this.limits++; ev = { type: 'limits', n: this.limits }; } this.wasOff = off >= 4; this.cur = now - this.t0;
    const line = Math.max(0, Math.ceil((a + 1e-6) / L)) * L, back = d > 0 ? dt * (this.prog - line) / d : 0;
    if (a < line && this.prog >= line && this.prog > this.max - 5) { const at = now - Math.max(0, Math.min(dt, back)); if (line === 0 || !this.started) { this.started = true; } else { const time = at - this.t0; this.splits.push(time - this.splits.reduce((x, y) => x + y, 0)); const good = this.valid, pb = good && (!this.best || time < this.best); this.times.push(time); this.lap++; ev = { type: 'lap', time, valid: good, splits: this.splits, lap: this.lap, pb }; if (pb) { this.best = time; this.bestSplits = this.splits; this.bestTrace = this.trace; } } this.t0 = at; this.splits = []; this.sec = 0; this.valid = true; this.trace = []; this.cur = now - at; }
    else if (this.started && this.sec < 2 && d > 0 && p > this.at[this.sec] && p < this.at[this.sec] + 300) { const time = now - this.t0 - this.splits.reduce((x, y) => x + y, 0); this.splits.push(time); this.sec++; ev = ev || { type: 'sector', n: this.sec, time }; }
    const k = (p / 20) | 0; if (this.started && this.trace[k] === undefined) this.trace[k] = this.cur; this.max = Math.max(this.max, this.prog); return ev;
  }
  get delta() { const k = (this.last / 20) | 0, b = this.bestTrace?.[k]; return b === undefined || !this.trace.length ? null : (this.trace[k] ?? this.cur) - b; }
}
