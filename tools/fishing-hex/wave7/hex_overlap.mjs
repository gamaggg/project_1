// Сектора разных городов друг на друге: центры ближе 520 м (шестиугольник 600 м от стороны до стороны,
// при 520 м общая площадь заметна). Новые города волны 7 против всех городов с hex_<id>.geojson.
// node wave7/hex_overlap.mjs [--json out.json]
import fs from 'fs';
import { W7 } from './w7.mjs';
const files = fs.readdirSync('.').filter((f) => /^hex_[a-z0-9_]+\.geojson$/.test(f));
const pts = [];
for (const f of files) {
  const id = f.slice(4, -8);
  for (const x of JSON.parse(fs.readFileSync(f, 'utf8')).features) {
    const c = x.geometry.coordinates[0].slice(0, 6);
    const lng = c.reduce((s, p) => s + p[0], 0) / 6, lat = c.reduce((s, p) => s + p[1], 0) / 6;
    pts.push({ id, sid: x.properties.id, lat, lng, nw: id in W7 });
  }
}
const cell = 0.01, grid = new Map();
const key = (a, b) => a + ':' + b;
for (const p of pts) { const k = key(Math.floor(p.lat / cell), Math.floor(p.lng / cell)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
const pairs = [];
for (const p of pts) {
  if (!p.nw) continue;
  const i = Math.floor(p.lat / cell), j = Math.floor(p.lng / cell);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get(key(i + a, j + b)) || []) {
    if (q.id === p.id || (q.nw && q.sid < p.sid)) continue;
    const dy = (q.lat - p.lat) * 111320, dx = (q.lng - p.lng) * 111320 * Math.cos(p.lat * Math.PI / 180);
    if (Math.hypot(dx, dy) < 520) pairs.push([p.id, p.sid, q.id, q.sid, Math.round(Math.hypot(dx, dy))]);
  }
}
const by = {};
for (const [a, , b] of pairs) { const k = [a, b].sort().join(' × '); by[k] = (by[k] || 0) + 1; }
console.log('секторов', pts.length, 'городов', files.length, 'пар', pairs.length);
for (const [k, n] of Object.entries(by)) console.log(' ', k, n);
const o = process.argv.indexOf('--json');
if (o > 0) fs.writeFileSync(process.argv[o + 1], JSON.stringify(pairs));
