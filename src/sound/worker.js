// The same live sound for phones that open the game straight from a friend's computer: browsers keep the audio thread for
// secure pages, so here a worker makes short pieces and the game plays them end to end.
import { Voice, CH } from './engine.js';
let v; onmessage = ({ data: d }) => { if (d.sr) v = new Voice(d.sr); else if (d.n) { const ch = Array.from({ length: CH }, () => new Float32Array(d.n)); v.run(ch, d.n); postMessage({ id: d.id, ch }, ch.map(c => c.buffer)); } else v.set(d); };
