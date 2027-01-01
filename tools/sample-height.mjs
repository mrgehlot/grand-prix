// Heights: track centre and both edges from the Walloon 50 cm lidar terrain model (SPW), hills from EU-DEM 25 m.
import fs from 'node:fs'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { rawPts, spline, toLL } from './centerline.mjs';
const { pts, len } = spline(rawPts, 10), n = pts.length;
const run = promisify(execFile);
const B = 'https://geoservices.wallonie.be/arcgis/rest/services/RELIEF/WALLONIE_MNT_2021_2022/MapServer/identify';
const out = new URL('./heights.json', import.meta.url);
const H = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : { len, n, track: {}, grid: null };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function lidar(x, z) {
  const [lat, lon] = toLL(x, z), q = new URLSearchParams({ f: 'json', geometry: `${lon},${lat}`, geometryType: 'esriGeometryPoint', sr: '4326', layers: 'all', tolerance: '1', mapExtent: '5.94,50.42,5.99,50.46', imageDisplay: '1000,1000,96', returnGeometry: 'false' });
  for (let k = 0; k < 4; k++) { try { const { stdout } = await run('curl', ['-sS', '--max-time', '25', `${B}?${q}`]); return +JSON.parse(stdout).results[0].attributes['Stretch.Pixel Value']; } catch { await sleep(1500 * (k + 1)); } }
  return null;
}
const jobs = [];
for (let i = 0; i < n; i++) { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
  for (const o of [0, -4.5, 4.5]) { const key = `${i}_${o}`; if (H.track[key] == null) jobs.push([key, pts[i][0] + nx * o, pts[i][1] + nz * o]); } } // +offset = right of travel
let j = 0; const save = () => fs.writeFileSync(out, JSON.stringify(H));
async function worker() { while (j < jobs.length) { const [k, x, z] = jobs[j++]; H.track[k] = await lidar(x, z); if (j % 100 === 0) { save(); console.log(j, '/', jobs.length); } } }
async function grid() {
  if (H.grid) return; const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), M = 700, st = 45;
  const x0 = Math.min(...xs) - M, z0 = Math.min(...zs) - M, nx = Math.ceil((Math.max(...xs) + M - x0) / st) + 1, nz = Math.ceil((Math.max(...zs) + M - z0) / st) + 1, h = [];
  for (let i = 0; i < nx * nz; i += 100) { const loc = []; for (let q = i; q < Math.min(i + 100, nx * nz); q++) loc.push(toLL(x0 + (q % nx) * st, z0 + Math.floor(q / nx) * st).map(v => v.toFixed(6)).join(','));
    for (let k = 0; k < 6; k++) { try { const r = await (await fetch('https://api.opentopodata.org/v1/eudem25m', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locations: loc.join('|') }) })).json(); if (!r.results) throw 0; h.push(...r.results.map(v => v.elevation)); break; } catch { await sleep(3000); } }
    await sleep(1100); }
  H.grid = { x0, z0, nx, nz, st, h }; save(); console.log('grid', nx, nz, h.length);
}
await Promise.all([grid(), ...Array.from({ length: 5 }, worker)]); save(); console.log('done', Object.values(H.track).filter(v => v == null).length, 'missing');
