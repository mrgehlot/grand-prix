// The web version has no computer behind it, so the race room runs beside the game, in a worker of the same browser.
// To the game it looks like a WebSocket. Nothing leaves the phone.
export class Solo {
  constructor() { this.readyState = 0; this.bufferedAmount = 0; const w = this.w = new Worker(new URL('./solo-room.js', import.meta.url), { type: 'module' }); w.onmessage = e => { if (e.data === 'up') { this.readyState = 1; this.onopen?.(); } else if (this.readyState === 1) this.onmessage?.(e); }; w.onerror = () => this.close(); }
  send(d) { this.w.postMessage(typeof d === 'string' ? d : d.slice(0)); }
  hold(v) { this.w.postMessage({ hold: v }); }
  close() { if (this.readyState === 3) return; this.readyState = 3; this.w.terminate(); this.onclose?.(); }
}
