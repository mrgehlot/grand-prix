import { describe, it, expect } from 'vitest'; import { run, track } from '../tools/laptime.mjs'; import { keys } from '../tools/keys.mjs'; import { measure } from '../src/ui/measure.js'; import { DEFAULT_SETUP, PRESETS, GRID, TEAMS, cleanSetup } from '../src/sim/data.js';
const sec = t => { const [m, s] = t.split(':'); return m * 60 + +s; };
describe('the grid', () => { it('has 11 teams, 22 drivers and no shared numbers', () => { expect(TEAMS.length).toBe(11); expect(GRID.length).toBe(22); expect(new Set(GRID.map(g => g.n)).size).toBe(22); }); });
describe('the circuit', () => { it('is the length and height of Spa', () => { expect(track.len).toBeGreaterThan(6900); expect(track.len).toBeLessThan(7050); expect(Math.max(...track.y) - Math.min(...track.y)).toBeGreaterThan(95); }); it('finds a point it was given', () => { for (const s of [10, 900, 2300, 5000, 6900]) { const p = track.pos(s, 3), o = track.locate(p.x, p.z, {}); expect(Math.abs(o.s - s)).toBeLessThan(1.5); expect(o.d).toBeCloseTo(3, 0); } }); });
describe('the car', () => {
  it('accelerates and tops out like a Formula 1 car', () => { const m = measure(DEFAULT_SETUP); expect(m.t).toBeGreaterThan(3.4); expect(m.t).toBeLessThan(5); expect(m.top).toBeGreaterThan(325); expect(m.top).toBeLessThan(365); expect(m.down).toBeGreaterThan(900); });
  it('answers to its setup', () => { const a = measure(DEFAULT_SETUP), b = measure(cleanSetup(PRESETS['Kemmel speed'])), c = measure(cleanSetup(PRESETS['Middle sector grip'])); expect(b.top).toBeGreaterThan(a.top + 3); expect(b.down).toBeLessThan(a.down); expect(c.down).toBeGreaterThan(a.down); });
  it('laps Spa within a few seconds of the real pole', () => { const r = run({ laps: 1 }); expect(sec(r.out[0].time)).toBeGreaterThan(102); expect(sec(r.out[0].time)).toBeLessThan(110); });
  it('is slower in the rain', () => { const r = run({ laps: 1, grip: .6, compound: 'inter', wet: 1 }); expect(sec(r.out[0].time)).toBeGreaterThan(115); });
  it('can be driven with on and off keys', () => { const t = keys({ pace: .85 }); expect(t).toContain('off 0x, spins 0'); });
});
