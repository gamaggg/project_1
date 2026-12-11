// Шаг 2 волны 4 вместо fetch_osm_city.mjs: вода и закрытые места в рамке города из выгрузки Geofabrik.
// Выход тот же: osm_<город>.json (берег моря, реки, ручьи, каналы, полигоны воды) и
// osm_<город>_restricted.json (заповедники и охранные зоны классов 1–2, военные, порты, аэродромы).
// Запуск: node wave4/fetch_pbf.mjs <город>
import fs from 'fs';
import { CONFIG } from '../cities.mjs';
import { osmium, readOpl, regionFile } from './pbf.mjs';

const city = process.argv[2];
const cfg = CONFIG[city];
if (!cfg) { console.error('city:', Object.keys(CONFIG).join(' | ')); process.exit(1); }
const b = cfg.bbox;
const dir = decodeURIComponent(new URL('../pbf/', import.meta.url).pathname);
const cut = `${dir}tmp_${city}.osm.pbf`;
// smart: линии целиком и мультиполигоны целиком, как Overpass с «>».
osmium('extract', '-s', 'smart', '-b', [b.w, b.s, b.e, b.n].join(','), '--overwrite', '-o', cut, regionFile(city));

function grab(out, filters, keep = () => true) {
  const f = `${dir}tmp_${city}_f.osm.pbf`;
  osmium('tags-filter', '--overwrite', '-o', f, cut, ...filters);
  const elements = readOpl(f).filter((e) => !e.tags || keep(e.tags));
  fs.rmSync(f, { force: true });
  fs.writeFileSync(out, JSON.stringify({ version: 0.6, elements }));
  console.log(out, elements.length, 'элементов');
}
grab(`osm_${city}.json`, ['w/natural=coastline', 'w/waterway=river,stream,canal', 'wr/natural=water']);
// protect_class берём только у boundary=protected_area и только 1, 1a, 1b, 2 (как раньше в запросе к Overpass).
grab(
  `osm_${city}_restricted.json`,
  ['wr/leisure=nature_reserve', 'wr/boundary=protected_area', 'wr/landuse=military,port,harbour', 'wr/military', 'wr/industrial=port', 'wr/aeroway=aerodrome'],
  (t) => t.leisure === 'nature_reserve' || t.landuse === 'military' || t.military || t.industrial === 'port' || t.landuse === 'port' || t.landuse === 'harbour' || t.aeroway === 'aerodrome' || (t.boundary === 'protected_area' && /^(1|1a|1b|2)$/.test(t.protect_class || '')),
);
fs.rmSync(cut, { force: true });
