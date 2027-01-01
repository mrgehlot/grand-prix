// Is a running copy of the game answering? Loads the page and its files and joins the room: node tools/smoke.mjs
const at = process.env.GP_URL || 'http://localhost:5200'; let html;
for (let i = 0; i < 40 && !html; i++) try { html = await (await fetch(at)).text(); } catch { await new Promise(f => setTimeout(f, 500)); }
if (!html) throw Error('no answer from ' + at);
for (const [, u] of html.matchAll(/(?:src|href)="(\.?\/[^"]+)"/g)) { const r = await fetch(new URL(u, at + '/')); if (!r.ok) throw Error(u + ' ' + r.status); console.log('ok', u, (await r.arrayBuffer()).byteLength); }
console.log('address', (await (await fetch(at + '/address')).json()).urls.length, 'nearby', JSON.stringify(await (await fetch(at + '/nearby')).json()));
await new Promise((ok, no) => { const w = new WebSocket(at.replace('http', 'ws') + '/room'); w.onmessage = e => { console.log('room', String(e.data).slice(0, 60)); w.close(); ok(); }; w.onerror = () => no(Error('the room did not answer')); setTimeout(() => no(Error('the room is silent')), 8000).unref(); });
process.exit(0);
