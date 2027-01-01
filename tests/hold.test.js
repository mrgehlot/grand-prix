import { test, expect } from 'vitest'; import { Room, hold } from '../server/room.mjs';
const wait = ms => new Promise(f => setTimeout(f, ms));
test('a solo race stands still while it is held, and goes on from the same moment', async () => {
  const got = [], R = new Room(), p = R.join({ backlog: 0, close() {}, send: d => typeof d === 'string' && got.push(JSON.parse(d)) }); R.text(p, { t: 'cfg', cfg: { ai: 2 } }); R.text(p, { t: 'go' }); R.text(p, { t: 'loaded' }); await wait(60);
  const clock = () => { R.text(p, { t: 'ping', c: 0 }); return got.at(-1).s; }; hold(true); const a = clock(), k = R.tick; await wait(250); expect(clock()).toBe(a); expect(R.tick).toBe(k); hold(false); await wait(60); expect(clock() - a).toBeLessThan(.2); expect(R.tick).toBeGreaterThan(k); clearInterval(R.timer);
});
