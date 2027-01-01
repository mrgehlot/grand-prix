// Every copy of the game can hold several rooms. Each has a 6-digit party code; an empty one is taken down.
import { randomInt } from 'node:crypto'; import { Room } from './room.mjs';
export const MAX = 16;
export class Rooms {
  constructor(nearby = () => []) { this.all = new Map(); this.nearby = nearby; }
  code() { const used = new Set([...this.all.keys(), ...this.nearby().map(r => r.code)]); let c; do c = String(randomInt(100000, 1000000)); while (used.has(c)); return c; }
  /** the room with this code; or a new one if there is none and the caller may open it (a code is kept when a player comes back after a break) */
  enter(code, make) { const ok = /^\d{6}$/.test(code || ''); if (ok && this.all.has(code)) return this.all.get(code); if (!make || this.all.size >= MAX) return null; const r = new Room(ok ? code : this.code()); this.all.set(r.code, r); return r; }
  leave(room, p) { room.leave(p); if (!room.players.size) { clearInterval(room.timer); this.all.delete(room.code); } }
  list() { return [...this.all.values()].filter(r => r.players.size && r.open).map(r => ({ code: r.code, title: r.name, players: r.players.size, racing: r.phase !== 'lobby' })); }
  /** where a party code lives: '' is this computer */
  find(code) { if (this.all.get(code)?.open) return ''; return this.nearby().find(r => r.code === code)?.url ?? null; }
}
