// Правки владельца 09.12.2026 к зонам Краснодара, Баку, Гянджи и Кусар (cities.mjs, extraFiles/coreFile).
//   ganja: Шамкирское, Еникендское и Мингечаурское водохранилища целиком (+1,5 км вокруг) -> boundary_ganja_reservoirs.geojson
//   qusar: Кусары и Губа + озёра Fialka и Köhnə Xudat gölü (300 м вокруг) -> boundary_qusar_core.geojson: там пруды
//   baku:  берег Каспия от Нефтчалы до Хачмаза полосой 4 км (береговая линия из osm_baku_coast.json,
//          по границе Азербайджана, без зоны Кусар) -> boundary_baku_coast.geojson
// Запуск: node extend_wave3.mjs ganja|qusar|baku
import fs from 'fs';
import * as turf from '@turf/turf';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).features;
const unite = (fs_) => fs_.slice(1).reduce((a, b) => turf.union(turf.featureCollection([a, b])) ?? a, fs_[0]);
const write = (file, feat) => {
  const polys = feat.geometry.type === 'MultiPolygon' ? feat.geometry.coordinates : [feat.geometry.coordinates];
  fs.writeFileSync(file, JSON.stringify(turf.featureCollection(polys.map((c) => turf.polygon(c)))));
  console.log(file, 'полигонов:', polys.length, 'км2:', (turf.area(feat) / 1e6).toFixed(0), 'bbox:', turf.bbox(feat).map((x) => x.toFixed(3)).join(','));
};
const what = process.argv[2];
if (what === 'ganja') {
  const res = read('water_ganja.geojson').filter((f) => f.geometry.type === 'Polygon' && /^(Şəmkir su anbarı|Yenikənd su anbarı|Mingəçevir su anbarı)$/i.test(f.properties.name || ''));
  const az = unite(read('boundary_azerbaijan.geojson').map((f) => turf.simplify(f, { tolerance: 0.0005 })));
  write('boundary_ganja_reservoirs.geojson', turf.intersect(turf.featureCollection([unite(res.map((f) => turf.buffer(f, 1.5, { units: 'kilometers', steps: 4 }))), az])));
} else if (what === 'qusar') {
  const ponds = read('water_qusar.geojson').filter((f) => f.geometry.type === 'Polygon' && /^(Fialka|Köhnə Xudat gölü)$/.test(f.properties.name || ''));
  write('boundary_qusar_core.geojson', unite([...read('boundary_qusar_quba_city.geojson'), ...ponds.map((f) => turf.buffer(f, 0.3, { units: 'kilometers', steps: 4 }))]));
} else if (what === 'baku') {
  const o = JSON.parse(fs.readFileSync('osm_baku_coast.json', 'utf8'));
  const lines = o.elements.filter((e) => e.geometry).map((e) => turf.lineString(e.geometry.map((g) => [g.lon, g.lat])));
  // только от Нефтчалы (39.25) до Хачмаза (41.56)
  const box = turf.bboxPolygon([48.5, 39.25, 50.6, 41.56]);
  const strip = unite(lines.map((l) => turf.buffer(l, 4, { units: 'kilometers', steps: 4 })));
  const az = unite(read('boundary_azerbaijan.geojson').map((f) => turf.simplify(f, { tolerance: 0.0005 })));
  let s = turf.intersect(turf.featureCollection([strip, box]));
  s = turf.intersect(turf.featureCollection([s, az]));
  s = turf.difference(turf.featureCollection([s, unite(read('boundary_qusar.geojson'))])) ?? s;
  write('boundary_baku_coast.geojson', s);
}
