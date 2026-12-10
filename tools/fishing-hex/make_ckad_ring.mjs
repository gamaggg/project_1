// Шаг 1б: из дорог ЦКАД (osm_ckad_ways.json) делает полигон «внутри ЦКАД» -> ckad_ring.geojson.
// Дороги разбиты на сотни кусков и по две проезжие части, поэтому не сшиваем, а склеиваем их буферы
// (150 м закрывают мелкие разрывы) и берём внешнюю границу объединения с заполненной серединой.
import fs from 'fs';
import * as turf from '@turf/turf';

// Необязательно: node make_ckad_ring.mjs <дороги.json> <выход.geojson> <буфер км> (А-108: osm_a108_ways.json a108_ring.geojson 1.5).
const [IN = 'osm_ckad_ways.json', OUT = 'ckad_ring.geojson', BUF = '0.15'] = process.argv.slice(2);
const ways = JSON.parse(fs.readFileSync(IN, 'utf8')).elements.filter((e) => e.geometry && e.geometry.length > 1);
let acc = null;
const bufs = ways.map((w) => turf.buffer(turf.lineString(w.geometry.map((g) => [g.lon, g.lat])), +BUF, { units: 'kilometers' }));
// объединяем пачками, чтобы не держать огромный union одним вызовом
for (let i = 0; i < bufs.length; i += 50) {
  const part = bufs.slice(i, i + 50).reduce((a, b) => (a ? turf.union(turf.featureCollection([a, b])) : b), null);
  acc = acc ? turf.union(turf.featureCollection([acc, part])) : part;
}
const polys = acc.geometry.type === 'Polygon' ? [acc.geometry.coordinates] : acc.geometry.coordinates;
console.log('polygons:', polys.length, 'holes of the biggest:', polys.map((p) => p.length - 1));
// самый большой полигон -> его внешнее кольцо (дыры внутри = внутренность кольца)
const biggest = polys.map((p) => turf.polygon([p[0]])).sort((a, b) => turf.area(b) - turf.area(a))[0];
console.log('outer area km2:', (turf.area(biggest) / 1e6).toFixed(0));
// Внутренняя граница объединения: самая большая дыра = то, что внутри кольца
const holes = polys.flatMap((p) => p.slice(1)).map((h) => turf.polygon([h])).sort((a, b) => turf.area(b) - turf.area(a));
console.log('biggest hole km2:', holes[0] ? (turf.area(holes[0]) / 1e6).toFixed(0) : null, 'holes:', holes.length);
fs.writeFileSync(OUT, JSON.stringify(turf.featureCollection([biggest])));
fs.writeFileSync(OUT.replace('_ring', '_hole'), JSON.stringify(turf.featureCollection(holes.slice(0, 1))));
console.log('bbox', turf.bbox(biggest));
