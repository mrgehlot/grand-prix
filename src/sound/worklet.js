// Runs the live sound on the browser's own audio thread, where a busy picture cannot disturb it.
import { Voice } from './engine.js';
registerProcessor('grand-prix', class extends AudioWorkletProcessor {
  constructor() { super(); this.v = new Voice(sampleRate); this.port.onmessage = e => this.v.set(e.data); }
  process(_, [out]) { this.v.run(out, out[0].length); return true; }
});
