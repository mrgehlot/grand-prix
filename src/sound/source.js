// Where the live sound comes from: nine channels into `to`, and set() to tell it what the car is doing.
import workletUrl from './worklet.js?worker&url'; import { CH } from './engine.js';
const PIECE = 1024;
export class Source {
  constructor(c, to) { this.c = c; this.to = to; this.set = () => {}; if (c.audioWorklet && globalThis.isSecureContext) c.audioWorklet.addModule(workletUrl).then(() => this.thread()).catch(() => this.pieces()); else this.pieces(); }
  thread() { const n = new AudioWorkletNode(this.c, 'grand-prix', { numberOfInputs: 0, outputChannelCount: [CH] }); n.connect(this.to); n.onprocessorerror = () => { n.disconnect(); this.pieces(); }; this.kind = 'thread'; this.set = m => n.port.postMessage(m); }
  pieces() {
    const c = this.c, sr = c.sampleRate, w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), len = PIECE / sr; let next = 0, lead = .07, id = 0; const at = new Map(); this.kind = 'pieces'; w.postMessage({ sr });
    w.onmessage = ({ data: d }) => { const t = at.get(d.id); at.delete(d.id); if (t === undefined || t < c.currentTime + .002) { lead = Math.min(.2, lead + .015); return; } const b = c.createBuffer(CH, PIECE, sr); d.ch.forEach((a, k) => b.copyToChannel(a, k)); const s = c.createBufferSource(); s.buffer = b; s.connect(this.to); s.onended = () => s.disconnect(); s.start(t); };
    this.set = m => { if (c.state !== 'running') return; w.postMessage(m); const now = c.currentTime; if (next < now + .01) next = Math.ceil((now + lead * .5) * sr) / sr; while (next < now + lead) { at.set(++id, next); w.postMessage({ n: PIECE, id }); next += len; } };
  }
}
