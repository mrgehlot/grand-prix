// Makes the small files the website needs from the game's own circuit and car: node site/src/data.mjs
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('src/data/spa.json')), out = 'site/assets/';
// spa.bin: a JSON header, then 16-bit numbers
const N = d.n, track = [], st = 2; for (let i = 0; i < N; i += st) track.push(Math.round(d.x[i] * 20), Math.round(d.z[i] * 20), Math.round(d.y[i] * 50), Math.round(d.hw[i] * 50), +d.kl[i] + 2 * +d.kr[i]);
const t = d.terrain, h = t.h.map(v => Math.round(v * 50)), trees = d.trees.slice(), builds = []; for (const b of d.builds) builds.push(b.p.length, Math.round(b.h * 10), ...b.p.flat().map(v => Math.round(v * 10)));
const parts = { track, h, trees, builds }, head = { step: d.step * st, n: track.length / 5, start: d.start / st, x0: t.x0, z0: t.z0, nx: t.nx, nz: t.nz, st: t.st, len: N * d.step, marks: d.marks.map(m => [m.name, m.i / st]), parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])) };
let js = JSON.stringify(head); while ((js.length + 4) % 4) js += ' '; const body = Int16Array.from(Object.values(parts).flat()), b = Buffer.alloc(4 + js.length + body.byteLength); b.writeUInt32LE(js.length, 0); b.write(js, 4); Buffer.from(body.buffer).copy(b, 4 + js.length); fs.writeFileSync(out + 'spa.bin', b);
// car.bin: the full car; car-lite.bin: the lighter one, for phones and for the lap
const c = fs.readFileSync('public/car.bin'), n = c.readUInt32LE(0), all = JSON.parse(c.subarray(4, 4 + n)), o = 4 + n;
const pack = (file, names) => { const meta = [], buf = []; let at = 0; for (const [from, to] of names) { const m = all.find(x => x.name === from), [va, vc] = m.v, [ia, k, w] = m.i, put = (a, l) => { const p = at; buf.push(c.subarray(o + a, o + a + l)); at += l; const r = -at & 3; if (r) { buf.push(Buffer.alloc(r)); at += r; } return p; }; meta.push({ name: to, v: [put(va, vc * 24), vc], i: [put(ia, k * w), k, w] }); } let s = JSON.stringify(meta); while ((s.length + 4) % 4) s += ' '; const H = Buffer.alloc(4); H.writeUInt32LE(s.length); fs.writeFileSync(out + file, Buffer.concat([H, Buffer.from(s), ...buf])); };
const P = ['body', 'carbon', 'flapsF', 'flapR', 'halo']; pack('car.bin', [...P, 'glass', 'light'].map(p => [p, p])); pack('car-lite.bin', [...P.map(p => [p + '1', p]), ['glass', 'glass'], ['light', 'light'], ...P.map(p => [p + '0', p + '0'])]);
console.log(fs.readdirSync(out).map(f => f + ' ' + fs.statSync(out + f).size).join('\n'));
