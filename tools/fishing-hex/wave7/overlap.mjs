// Пересечения зон: node wave7/overlap.mjs — все пары городов конвейера волны 4–6, у которых есть boundary_<id>.geojson,
// плюс Москва (a108_ring.geojson). Печатает пары с общей площадью > 1 км² (новая волна должна уступить старой: exclude).
import fs from 'fs';
import * as turf from '@turf/turf';
import { W4 } from '../wave4/spec.mjs';
import { W7 } from './w7.mjs';
const zones = [];
for (const id of Object.keys(W4)) {
  const f = `boundary_${id}.geojson`;
  if (fs.existsSync(f) && fs.existsSync(`wave4/cfg/${id}.json`)) zones.push({ id, new: id in W7, f: turf.combine(JSON.parse(fs.readFileSync(f, 'utf8'))).features[0] });
}
if (fs.existsSync('a108_ring.geojson')) zones.push({ id: 'moscow', new: false, f: turf.combine(JSON.parse(fs.readFileSync('a108_ring.geojson', 'utf8'))).features[0] });
for (const z of zones) z.bb = turf.bbox(z.f);
const hit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
let n = 0;
for (let i = 0; i < zones.length; i++) for (let j = i + 1; j < zones.length; j++) {
  const a = zones[i], b = zones[j];
  if (!(a.new || b.new) || !hit(a.bb, b.bb)) continue;
  const x = turf.intersect(turf.featureCollection([a.f, b.f]));
  const km2 = x ? turf.area(x) / 1e6 : 0;
  if (km2 > 1) { n++; console.log(`${a.id} × ${b.id}: ${km2.toFixed(0)} км²`); }
}
console.log(`зон ${zones.length}, пересечений ${n}`);
