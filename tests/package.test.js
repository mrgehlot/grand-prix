// The downloads carry only part of the source. Everything the server reads has to be in that part, or the app cannot start.
import { test, expect } from 'vitest'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), seen = new Set();
const walk = f => { if (seen.has(f)) return; seen.add(f); if (!/\.m?js$/.test(f)) return; for (const [, a, b] of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*(?:'(\.[^']+)'|\(\s*'(\.[^']+)')/g)) walk(path.resolve(path.dirname(f), a || b)); };
walk(path.join(root, 'server/server.mjs')); const need = [...seen].map(f => path.relative(root, f));
test('both packagers carry every file the server reads', () => {
  const list = [...fs.readFileSync(path.join(root, 'tools/package.mjs'), 'utf8').match(/for \(const f of \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]), mac = [...fs.readFileSync(path.join(root, 'app/mac.sh'), 'utf8').matchAll(/"\$R\/([\w./-]+)"/g)].map(m => m[1]);
  expect(need.length).toBeGreaterThan(10); for (const have of [list, mac]) expect(need.filter(f => !have.some(h => f === h || f.startsWith(h + '/')))).toEqual([]);
});
