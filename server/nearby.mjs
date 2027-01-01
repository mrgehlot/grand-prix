// Finds other copies of the game on the same Wi-Fi. Each one says hello to the local network every second; nothing leaves it.
import dgram from 'node:dgram'; import os from 'node:os'; import crypto from 'node:crypto';
const TAG = 'grand-prix-spa-1', ID = crypto.randomUUID();
const num = ip => ip.split('.').reduce((a, b) => a * 256 + +b, 0), str = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
/** the broadcast address of each private network this computer is on */
export const broadcasts = (nets = os.networkInterfaces()) => Object.values(nets).flat().filter(a => a.family === 'IPv4' && !a.internal && isLocal(a.address)).map(a => str((num(a.address) | ~num(a.netmask)) >>> 0));
export const isLocal = ip => /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.)/.test(ip);
export class Nearby {
  constructor(port, state, { udp = 52027, targets = broadcasts } = {}) { this.port = port; this.state = state; this.found = new Map(); this.udp = udp; this.targets = targets; const s = this.s = dgram.createSocket({ type: 'udp4', reuseAddr: true }); s.on('error', () => { this.off = true; clearInterval(this.timer); try { s.close(); } catch { /* already shut */ } }); s.on('message', (b, r) => this.hear(b, r.address)); s.bind(udp, () => { s.setBroadcast(true); this.timer = setInterval(() => this.hello(), 1000); this.timer.unref(); this.hello(); }); s.unref(); }
  hello() { const st = this.state(), b = Buffer.from(JSON.stringify({ tag: TAG, id: ID, port: this.port, ...st })); for (const a of this.targets()) this.s.send(b, this.udp, a, () => {}); }
  hear(b, ip) { if (b.length > 400 || !isLocal(ip)) return; let m; try { m = JSON.parse(b); } catch { return; } if (m?.tag !== TAG || typeof m.id !== 'string' || m.id === ID && !this.echo || !Number.isInteger(m.port) || m.port < 1 || m.port > 65535) return; if (!this.found.has(m.id) && this.found.size >= 24) return; this.found.set(m.id, { url: `http://${ip}:${m.port}`, host: String(m.host ?? '').slice(0, 16), players: Math.min(22, Math.max(0, m.players | 0)), racing: !!m.racing, at: Date.now() }); }
  /** races with somebody in them, heard in the last few seconds */
  list() { const t = Date.now(); for (const [k, v] of this.found) if (t - v.at > 4500) this.found.delete(k); return [...this.found.values()].filter(v => v.players > 0).map(({ url, host, players, racing }) => ({ url, host, players, racing })); }
}
