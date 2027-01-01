// The first thing on the page: brings the game's parts all at once, shows how far it is, tries again by itself when the connection drops.
{
  const F = /*FILES*/[], box = document.getElementById('boot'), bar = box.querySelector('i'), say = box.querySelector('span'), all = F.reduce((s, f) => s + f[1], 0), got = F.map(() => 0);
  const show = () => { const k = Math.min(1, got.reduce((a, b) => a + b, 0) / all); bar.style.setProperty('--k', k); say.textContent = k < 1 ? `Loading ${Math.round(k * 100)}%` : 'Building the circuit'; };
  const part = async (i, left = 4) => {
    const stop = new AbortController(); let calm; const alive = () => { clearTimeout(calm); calm = setTimeout(() => stop.abort(), 15000); };
    try { alive(); const r = await fetch(F[i][0], { signal: stop.signal }); if (!r.ok) throw Error(r.status); const rd = r.body.getReader(), L = []; got[i] = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); L.push(value); got[i] += value.length; show(); } clearTimeout(calm); return new Blob(L).arrayBuffer(); }
    catch (e) { clearTimeout(calm); if (left <= 1) throw e; say.textContent = 'Slow connection, trying again'; await new Promise(f => setTimeout(f, 1200)); return part(i, left - 1); }
  };
  const css = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = /*CSS*/''; l.onload = ok; l.onerror = no; document.head.append(l); });
  window.__car = part(0); window.__car.catch(() => {});
  Promise.all([css, window.__car, ...F.slice(1).map((f, i) => part(i + 1))]).then(() => import(/*MAIN*/'')).catch(() => { say.textContent = 'The game could not be loaded. Check your connection.'; bar.hidden = true; const b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = () => location.reload(); box.append(b); });
}
