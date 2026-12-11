// Граница и зона города волны 4: node wave4/prep.mjs <id>
// Тянет границы (relation из spec.mjs), объединяет (boundary_<id>_city.geojson — сам город, пруды только тут),
// расширяет на km (boundary_<id>.geojson — зона), режет по стране (clip), пишет wave4/cfg/<id>.json для cities.mjs.
import fs from 'fs';
import * as turf from '@turf/turf';
import { relationOuterLines } from './pbf.mjs';
import { W4 } from './spec.mjs';

const id = process.argv[2];
const S = W4[id];
if (!S) { console.error('city:', Object.keys(W4).join(' ')); process.exit(1); }

async function relationPolys(rel) {
  // Из выгрузки Geofabrik (wave4/pbf.mjs): Overpass нас забанил 11.12.2026.
  const segs = relationOuterLines(id, rel).filter((s) => s.length > 1);
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const used = new Set();
  const rings = [];
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const ring = [...segs[i]];
    let guard = 0;
    while (guard++ < 20000 && !same(ring[0], ring[ring.length - 1])) {
      const end = ring[ring.length - 1];
      let found = false;
      for (let j = 0; j < segs.length; j++) {
        if (used.has(j)) continue;
        const s = segs[j];
        if (same(s[0], end)) { ring.push(...s.slice(1)); used.add(j); found = true; break; }
        if (same(s[s.length - 1], end)) { ring.push(...[...s].reverse().slice(1)); used.add(j); found = true; break; }
      }
      if (!found) break;
    }
    if (ring.length > 3 && same(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  console.error(`relation ${rel}: колец ${rings.length}`);
  return rings.map((r) => turf.polygon([r]));
}

const unite = (list) => list.reduce((u, f) => (u ? turf.union(turf.featureCollection([u, f])) ?? u : f), null);
const flat = (f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]).map((c) => turf.polygon([c[0]]));

const parts = [];
for (const rel of S.rels) parts.push(...(await relationPolys(rel)));
// box [s, w, n, e]: берём только куски города, чей центр внутри (Махачкала: остров Чечень за 120 км к северу).
const inBox = (p) => !S.box || ((c) => c[1] >= S.box[0] && c[0] >= S.box[1] && c[1] <= S.box[2] && c[0] <= S.box[3])(turf.centroid(p).geometry.coordinates);
let city = unite(parts.filter((p) => turf.area(p) > 1e5 && inBox(p)));
const cityPolys = flat(city);
fs.writeFileSync(`boundary_${id}_city.geojson`, JSON.stringify(turf.featureCollection(cityPolys)));

const km = S.km ?? 30;
let zone = km > 0 ? turf.buffer(city, km, { units: 'kilometers', steps: 16 }) : city;
zone = turf.simplify(zone, { tolerance: 0.001, highQuality: false });
if (S.clip) {
  const c = unite(JSON.parse(fs.readFileSync(`boundary_${S.clip}.geojson`, 'utf8')).features);
  zone = turf.intersect(turf.featureCollection([zone, turf.simplify(c, { tolerance: 0.0005 })]));
}
for (const f of S.exclude || []) {
  const ex = unite(JSON.parse(fs.readFileSync(f, 'utf8')).features);
  zone = turf.difference(turf.featureCollection([zone, ex])) ?? zone;
}
const zonePolys = flat(zone).filter((p) => turf.area(p) > 1e6);
fs.writeFileSync(`boundary_${id}.geojson`, JSON.stringify(turf.featureCollection(zonePolys)));
const [w, s, e, n] = turf.bbox(turf.featureCollection(zonePolys));
const r = (x, f) => +(f(x * 100) / 100).toFixed(2);
const bbox = { s: r(s, Math.floor), w: r(w, Math.floor), n: r(n, Math.ceil), e: r(e, Math.ceil) };
const cfg = {
  prefix: S.prefix,
  bbox,
  gridFrom: bbox,
  boundaryFile: `boundary_${id}.geojson`,
  coreFile: S.coreAll ? undefined : `boundary_${id}_city.geojson`,
  excludeFiles: S.exclude,
  priority: S.priority,
  canalAsRiver: !!S.canal,
  seaWaterNames: S.sea ? S.sea.source : undefined,
  reservoirOnly: S.reservoirOnly || undefined,
  allowZoneNames: S.allowZones ? S.allowZones.source : undefined,
  dropWaterNames: S.drop ? S.drop.source : undefined,
};
fs.writeFileSync(`wave4/cfg/${id}.json`, JSON.stringify(cfg, null, 1));
console.log(id, 'зона', (turf.area(turf.featureCollection(zonePolys)) / 1e6).toFixed(0), 'км²', JSON.stringify(bbox));
