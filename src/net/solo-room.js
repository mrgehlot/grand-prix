import { Room, hold } from '../../server/room.mjs';
const room = new Room('100000'), ws = { backlog: 0, send: d => typeof d === 'string' ? postMessage(d) : postMessage(d.buffer, [d.buffer]), close() {} }; let p;
onmessage = ({ data: d }) => { if (typeof d === 'string') room.text(p, JSON.parse(d)); else if (d instanceof ArrayBuffer) room.binary(p, new Uint8Array(d)); else if ('hold' in d) hold(d.hold); };
postMessage('up'); p = room.join(ws); room.lobby();
