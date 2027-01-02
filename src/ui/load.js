// The loading screen itself is in the page (src/ui/boot.html), so that it shows before this code arrives. This drives it.
import { CIRCUITS } from '../data/circuits.js';
const B = window.boot, known = new Map();
/** name and outline of a circuit. The outline is every few metres of its centre line, 100 units tall or wide. */
const face = t => { const id = t.d.id; if (!known.has(id)) { const n = t.n, by = Math.max(1, Math.round(n / 170)); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const P = []; for (let i = 0; i < n; i += by) { const x = t.x[i], y = t.z[i]; P.push([x, y]); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const k = 100 / Math.max(c - a, d - b); known.set(id, { name: CIRCUITS[id].name, box: `0 0 ${((c - a) * k).toFixed(1)} ${((d - b) * k).toFixed(1)}`, d: 'M' + P.map(p => `${((p[0] - a) * k).toFixed(1)} ${((p[1] - b) * k).toFixed(1)}`).join(' ') + 'Z' }); } return known.get(id); };
export const load = {
  /** k: how far, 0 to 1 */
  step(k, text) { B.step(k, text); },
  /** shows this circuit, now and as the very first thing next time */
  place(t) { const f = face(t); B.place(f); localStorage.setItem('gp-place', JSON.stringify(f)); },
  /** the screen again, for a race, another circuit or another picture. name: when the circuit itself is not here yet */
  open(t, text, name) { const f = face(t); B.open(name && name !== f.name ? { name } : f, text); },
  done() { B.done(); },
};
