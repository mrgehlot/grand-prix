// An even beat. A game feels smooth when every picture stays on the screen equally long and shows the moment that it stands for; the average rate matters less.
// Sources: Android's Frame Pacing library (late pictures must not pile up before the screen), "The Elusive Frame Timing" (Ladavac, GDC 2018: measured steps jitter although the screen does not).

/** Turns the uneven times at which the browser calls into whole beats of the screen. */
export class Beat {
  constructor(beat = 16.7) { this.beat = beat; this.owed = 0; this.n = 1; }
  /** raw: milliseconds since the last call, as measured. Returns the milliseconds to move the game on by. */
  step(raw) {
    if (raw > 120) { this.owed = 0; this.n = Math.round(raw / this.beat); return raw; }
    const n = this.n = Math.max(1, Math.round(raw / this.beat)), off = raw / n - this.beat; if (Math.abs(off) < this.beat * .2) this.beat += off * .01;
    this.owed += raw - n * this.beat; const give = this.owed * .05; this.owed -= give; return n * this.beat + give; // what the beats leave over is paid back unseen, so the game never drifts from the real time
  }
}

/** Chooses how large a picture the chip can draw in time, every time. It changes the size by small steps, early, instead of letting pictures come late.
 * gears: [[size, effects left out, cost]], the finest first. half: every second picture is made from the last one, when even the smallest size is too slow. */
export class Pacer {
  constructor(gears, goal = 16.7, floor = gears.length - 1) { this.g = gears; this.goal = goal; this.floor = floor; this.gear = 0; this.half = false; this.got = []; this.late = 0; this.good = 0; this.wait = 600; this.bad = 9; this.rest = 30; this.since = 1e9; this.stuck = 0; }
  /** the gear for a picture that costs the chip this long in gear 0 */
  fit(full, k = .8) { const room = this.goal * (this.half ? 1.75 : 1) * k / full, i = this.g.findIndex(x => x[2] <= room); return i < 0 || i > this.floor ? this.floor : i; }
  /** the next gear well below this one: a chip that only just keeps up shows its pictures unevenly, although none of them counts as late */
  clear(g) { let to = g + 1; while (to < this.floor && this.g[to][2] > this.g[g][2] * .7) to++; return to; }
  set(gear, half = this.half) { gear = Math.max(0, Math.min(this.floor, gear)); if (gear === this.gear && half === this.half) return false; this.gear = gear; this.half = half; this.got.length = 0; this.late = this.good = 0; this.rest = 20; this.since = 0; return true; }
  /** how long the chip took, in milliseconds. Six in a row are looked at together, by the slowest but one, since reflections and shadows make some pictures heavier. */
  chip(ms) { if (this.rest > 0) return; this.got.push(ms); if (this.got.length > 6) this.got.shift(); }
  get load() { const n = this.got.length; if (n < 3) return 0; return [...this.got].sort((a, b) => a - b)[n - 2]; }
  /** once per picture; n: beats since the last one, held: the last picture had to wait because the chip was behind. True when gear or half has changed.
   *  Only late and held pictures prove that it is too much. The chip's own time does not: a modern chip slows itself down until the work just fits, and then reads 16 ms at every size (measured). */
  frame(n = 1, held = false) {
    this.since++; if (this.rest > 0) { this.rest--; return false; } const due = Math.max(1, Math.round(this.goal / (this.beat || this.goal))); this.late = this.late * .985 + (n > due || held ? 1 : 0); const L = this.load; if (!L) return false;
    const room = this.goal * (this.half ? 1.75 : 1), full = L / this.g[this.gear][2];
    if (this.late > 3 && L > room * .75) { // if the chip is quick, something else is slow, and a coarser picture would not help
      if (this.since < 400) this.wait = Math.min(14400, this.wait * 3); // the last step up was too much: try again much later
      if (this.goal < 15) { this.goal = 16.7; this.late = 0; this.rest = 20; this.got.length = 0; return false; } // sixty sharp pictures rather than more coarse ones
      if (this.gear < this.floor) { this.bad = this.g[this.gear][2]; return this.set(this.clear(this.gear)); } // never far at once: L also holds the time spent queueing
      if (!this.half && ++this.stuck > 40) { this.stuck = 0; this.bad = 9; return this.set(this.floor - 2, true); } return false;
    }
    this.stuck = 0;
    // on time for a while: try one step up
    if (this.gear || this.half) { if (this.late > 1) this.good = 0; else if (++this.good > this.wait) { if (!this.gear) { this.bad = 9; return this.set(this.floor - 2, false); } let to = this.gear - 1; while (to && this.g[to][2] < this.bad && this.g[to][2] > this.bad * .7) to--; return this.set(to); } }
    return false;
  }
}

/** when to look, in milliseconds after the last order. Not sooner: in Safari the first look waits until the orders have been read. */
const LOOKS = [4, 6, 8, 10, 12, 14, 17, 21, 27];
/** Asks the chip when it has finished, without waiting for it: waiting would itself cost a picture. */
export class Fences {
  constructor(gl) { this.gl = gl; this.q = []; this.n = 0; this.look = () => { const f = this.q[this.q.length - 1]; if (f?.told) this.sweep(); }; }
  /** after the last order for a picture. t: when its first order went out. told: called with the milliseconds, for some pictures only, since looking takes a little power */
  put(t, told) { const g = this.gl, s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; g.flush(); this.q.push({ s, t, told: this.n++ % 5 === 0 ? told : null }); if (this.q[this.q.length - 1].told) for (const d of LOOKS) setTimeout(this.look, d); if (this.q.length > 8) this.drop(this.q.shift()); }
  drop(f) { this.gl.deleteSync(f.s); }
  sweep() { const g = this.gl, now = performance.now(); while (this.q.length) { const f = this.q[0], r = g.clientWaitSync(f.s, 0, 0); if (r === g.TIMEOUT_EXPIRED) break; this.drop(this.q.shift()); if (f.told && r !== g.WAIT_FAILED && now - f.t < 200) f.told(now - f.t); } }
  /** pictures handed over and not finished yet */
  get behind() { this.sweep(); return this.q.length; }
}
