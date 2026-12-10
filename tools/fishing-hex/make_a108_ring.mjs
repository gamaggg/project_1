// Москва до А-108 (09.12.2026): полигон «внутри Большого кольца» -> a108_ring.geojson.
// В OSM у А-108 разрывы (общие участки с другими трассами), сшить кольцо буферами не выходит.
// Кольцо огибает Москву, поэтому идём по углу от центра Москвы: на каждый градус берём медиану
// расстояния до точек трассы, пустые градусы заполняем между соседями. Потом +KM км наружу,
// чтобы вода прямо у трассы с внешней стороны тоже вошла.
// Запуск: node fetch_a108.mjs (или relation 96213: way(r)) -> node make_a108_ring.mjs [км, по умолчанию 2]
import fs from 'fs';
import * as turf from '@turf/turf';
const KM = +(process.argv[2] ?? 2);
const C = [37.6176, 55.7558];
const kx = 111.32 * Math.cos((C[1] * Math.PI) / 180), ky = 110.57;
const bins = Array.from({ length: 360 }, () => []);
for (const w of JSON.parse(fs.readFileSync('osm_a108_ways.json', 'utf8')).elements) {
  for (const g of w.geometry || []) {
    const dx = (g.lon - C[0]) * kx, dy = (g.lat - C[1]) * ky;
    const d = Math.hypot(dx, dy);
    if (d < 40) continue; // съезды к Москве и чужие куски
    bins[Math.floor(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360)].push(d);
  }
}
const med = bins.map((b) => (b.length ? b.sort((a, c) => a - c)[b.length >> 1] : null));
const empty = med.filter((x) => x === null).length;
for (let i = 0; i < 360; i++) if (med[i] === null) {
  let a = 1; while (med[(i - a + 360) % 360] === null) a++;
  let b = 1; while (med[(i + b) % 360] === null) b++;
  const da = med[(i - a + 360) % 360], db = med[(i + b) % 360];
  med[i] = da + ((db - da) * a) / (a + b);
}
const ring = med.map((d, i) => { const t = (i + 0.5) * Math.PI / 180; return [+(C[0] + (d * Math.cos(t)) / kx).toFixed(5), +(C[1] + (d * Math.sin(t)) / ky).toFixed(5)]; });
ring.push(ring[0]);
const poly = turf.buffer(turf.polygon([ring]), KM, { units: 'kilometers', steps: 8 });
fs.writeFileSync('a108_ring.geojson', JSON.stringify(turf.featureCollection([poly])));
const [w, s, e, n] = turf.bbox(poly);
console.log('пустых градусов:', empty, 'радиус км:', Math.min(...med).toFixed(0), '…', Math.max(...med).toFixed(0), 'площадь км2:', (turf.area(poly) / 1e6).toFixed(0));
console.log('bbox', JSON.stringify({ s: Math.floor(s * 100) / 100, w: Math.floor(w * 100) / 100, n: Math.ceil(n * 100) / 100, e: Math.ceil(e * 100) / 100 }));
