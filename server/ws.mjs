// Small WebSocket server (RFC 6455), enough for a race on the home network.
import { createHash } from 'node:crypto';
export function accept(req, socket, on) {
  const key = req.headers['sec-websocket-key']; if (!key) { socket.destroy(); return; }
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  socket.setNoDelay(true); let buf = Buffer.alloc(0), open = true, parts = [], ptype = 0; const shut = () => { if (!open) return; open = false; on.close?.(); socket.destroy(); };
  const frame = (op, data) => { const n = data.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })(); return Buffer.concat([h, data]); };
  const ws = { get open() { return open; }, alive: Date.now(), send(d) { if (open) socket.write(typeof d === 'string' ? frame(1, Buffer.from(d)) : frame(2, Buffer.from(d.buffer, d.byteOffset, d.byteLength))); }, get backlog() { return socket.writableLength; }, ping() { if (open) socket.write(frame(9, Buffer.alloc(0))); }, close: shut };
  socket.on('data', c => { buf = buf.length ? Buffer.concat([buf, c]) : c; ws.alive = Date.now();
    for (;;) { if (buf.length < 2) return; const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80; let n = buf[1] & 127, o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; } if (!masked || n > 262144) return shut(); if (buf.length < o + 4 + n) return;
      const m = buf.subarray(o, o + 4), d = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) d[i] ^= m[i & 3]; buf = buf.subarray(o + 4 + n);
      if (op === 8) return shut(); if (op === 9) { socket.write(frame(10, d)); continue; } if (op === 10) continue; if (op) ptype = op; parts.push(d); if (fin) { const all = parts.length > 1 ? Buffer.concat(parts) : parts[0]; parts = []; try { ptype === 1 ? on.text?.(all.toString()) : on.binary?.(all); } catch (e) { console.error('message ignored:', e.message); } } } });
  socket.on('close', shut); socket.on('error', shut); return ws;
}
