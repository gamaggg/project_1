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
// Волна 6: города без подходящей границы в OSM (Турция: «город» = вся провинция) — круг [lat, lng, км] вокруг центра.
if (S.circle) parts.push(turf.circle([S.circle[1], S.circle[0]], S.circle[2], { units: 'kilometers', steps: 48 }));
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
// Волна 6: зона не заходит к соседям сама, без ручных exclude.
// 1) Старые города (живые и волна 5) — их зона целиком (boundary_<id>.geojson; Москва — a108_ring),
//    а у Батуми и Варны файла зоны нет — круги 1,5 км вокруг их секторов (web/public/data/sectors-<префикс>).
// 2) Соседний город той же волны ближе 200 км — спорная полоса делится пополам по линии между центрами.
if (S.w6) {
  const { META } = await import('./meta.mjs');
  const bb = turf.bbox(zone);
  const hit = (b) => b[0] <= bb[2] && bb[0] <= b[2] && b[1] <= bb[3] && bb[1] <= b[3];
  const cut = (ex, why) => { if (!hit(turf.bbox(ex))) return; const z = turf.difference(turf.featureCollection([zone, ex])); if (z) { zone = z; console.log('минус', why); } };
  // Волна 7 (18.12.2026): для неё и волна 6 уже «старая» — её зона вычитается целиком, пополам делим только внутри волны 7.
  const isNew = (k) => (S.w7 ? !!W4[k].w7 : !!W4[k].w6);
  const OLD = [...Object.keys(W4).filter((k) => !isNew(k)), 'anapa', 'baku', 'ganja', 'kazan', 'krasnodar', 'nnov', 'odesa', 'kyiv', 'qusar', 'sevan', 'sochi', 'spb', 'tbilisi', 'yerevan'];
  for (const o of OLD) if (fs.existsSync(`boundary_${o}.geojson`)) cut(unite(JSON.parse(fs.readFileSync(`boundary_${o}.geojson`, 'utf8')).features), o);
  if (fs.existsSync('a108_ring.geojson')) cut(unite(JSON.parse(fs.readFileSync('a108_ring.geojson', 'utf8')).features), 'moscow');
  const DATA = new URL('../../../web/public/data/', import.meta.url);
  for (const p of ['B', 'V']) {
    const f = fs.readdirSync(DATA).find((n) => n.startsWith(`sectors-${p}.`));
    const pts = JSON.parse(fs.readFileSync(new URL(f, DATA), 'utf8')).sectors.map((x) => [x.lng, x.lat]);
    const b = turf.bbox(turf.multiPoint(pts));
    if (hit([b[0] - 0.05, b[1] - 0.05, b[2] + 0.05, b[3] + 0.05])) cut(turf.buffer(turf.multiPoint(pts), 1.5, { units: 'kilometers', steps: 6 }), `сектора ${p}`);
  }
  const [la, lo] = META[id].center;
  const k = Math.cos((la * Math.PI) / 180);
  for (const o of Object.keys(W4)) {
    if (o === id || !isNew(o) || !META[o]) continue;
    const [lb, lob] = META[o].center;
    if (turf.distance([lo, la], [lob, lb]) > 200) continue;
    // половина плоскости ближе к нашему центру (в координатах x = lon·cos(lat), y = lat)
    const ux = (lob - lo) * k, uy = lb - la, len = Math.hypot(ux, uy), ex = ux / len, ey = uy / len;
    const mx = ((lo + lob) / 2) * k, my = (la + lb) / 2, L = 10;
    const P = (x, y) => [x / k, y];
    const half = turf.polygon([[P(mx - ey * L, my + ex * L), P(mx - ey * L - ex * L, my + ex * L - ey * L), P(mx + ey * L - ex * L, my - ex * L - ey * L), P(mx + ey * L, my - ex * L), P(mx - ey * L, my + ex * L)]]);
    const z = turf.intersect(turf.featureCollection([zone, half]));
    if (z && turf.area(z) < turf.area(zone) - 1e6) { zone = z; console.log('пополам с', o); }
  }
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
