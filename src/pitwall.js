// The pit wall: when your team thinks you should stop, which tyres, and where you would come back out.
import { COMPOUNDS, GRID } from './sim/data.js'; import { plot, worn } from './sim/pit.js'; import { nth, ring } from './ui/hud.js';
export class PitWall {
  constructor({ stops, track, cfg, hud, pole }) { this.P = stops; this.pole = pole; this.t = track; this.cfg = cfg; this.hud = hud; this.wet = cfg.weather === 'wet'; this.q = null; this.fit = 0; this.tyre = null; this.on = 0; this.kinds = Object.keys(COMPOUNDS).filter(k => !!COMPOUNDS[k].wet === this.wet); hud.pick = k => this.answer(k); }
  /** the tyres to take when the driver has not chosen: another kind when the race asks for a stop, and ones that last */
  best(c, left) { const k = this.kinds.filter(x => x !== c.compound); return left <= 4 && k.includes('soft') ? 'soft' : k.includes('medium') ? 'medium' : k[0]; }
  /** from the race menu: stay out, then each kind of tyre in turn */
  turn() { const P = this.P; if (P.active) return; const i = this.kinds.indexOf(P.want); if (i + 1 < this.kinds.length) P.call(this.tyre = this.kinds[i + 1]); else P.cancel(); this.q = null; }
  answer(k) { const P = this.P; if (P.active) return; if (k === 'chip') { if (P.want) P.cancel(); else if (this.q) this.open = true; } else if (k === 'no') { this.q = null; P.cancel(); } else if (k === 'tyre') this.tyre = this.kinds[(this.kinds.indexOf(this.tyre) + 1) % this.kinds.length]; else if (k === 'yes') { P.call(this.tyre); this.q = null; } this.show(); }
  /** ten times a second. calm: on a straight, with time to read */
  think({ car, loc, laps, calm, live, order, gapTo, Input }) {
    const P = this.P, L = P.lane, n = laps.lap, out = !live || !L || this.cfg.mode !== 'race'; if (out || P.active) { this.q = null; this.state = null; Input.ask = false; return this.hud.ask(null); }
    const far = L.toEntry(loc.s), left = this.cfg.laps - n - 1, part = 1 - far / this.t.len, broken = car.wing > .45; if (this.q && this.q.lap !== n) this.q = null;
    if (!P.want && left > 0 && far > 520 && laps.prog > 500 && (this.asked !== n && (n > this.fit || part > .5) || broken && this.hurt !== n)) { this.asked = n; if (broken) this.hurt = n; const w = worn(car), rate = w / Math.max(.3, n - this.fit + part), wrong = !!COMPOUNDS[car.compound].wet !== this.wet, take = plot({ compound: car.compound, wear: Math.min(1, w + rate * far / this.t.len), rate, left, T: this.pole, loss: L.loss, wet: this.wet, must: wrong || this.cfg.stop && !P.n, wing: car.wing }); if (take) { this.q = { lap: n, why: broken ? 'Front wing broken' : null }; this.tyre = take; this.fresh = true; } }
    if (this.q && far < 430) this.q = null; this.on = calm ? this.on + 1 : 0; const big = !!this.q && (this.on > 3 || this.open && calm); if (!calm) this.open = false;
    Input.ask = big; if (big) { for (const [k, a] of [['KeyN', 'no'], ['KeyT', 'tyre'], ['KeyB', 'yes']]) if (Input.hit(k)) this.answer(a); } else for (const k of ['KeyN', 'KeyT', 'KeyB']) Input.hit(k);
    if (big && this.q) { const i = order.findIndex(c => c.me), me = order[i], lost = order.slice(i + 1).filter(c => gapTo(me, c) < L.loss + (broken ? 6 : 0)), a = lost[lost.length - 1] || order[i - 1], g = a && GRID[a.pick]; this.word = `You would come out ${nth(i + 1 + lost.length)}${a ? ', behind ' + (a.human ? a.name : g.name.split(' ').slice(-1)[0]) : ''}`; } this.life = Math.round((1 - worn(car)) * 100); this.kind = COMPOUNDS[car.compound].name; this.big = big; this.far = far; this.show(); const f = this.fresh && big; if (f) this.fresh = false; return f;
  }
  show() { const P = this.P; this.hud.ask(P.active ? null : P.want ? { chip: `${ring(P.want)} ${this.far > 430 || this.far < 60 ? 'Box this lap' : 'Box now'}: ${COMPOUNDS[P.want].name.toLowerCase()}`, set: true } : !this.q ? null : this.big ? { wear: this.q.why || `${this.kind}s ${this.life}% left`.replace('Full wets', 'Wets'), tyre: this.tyre, out: this.word } : { chip: 'Box?' }); }
}
