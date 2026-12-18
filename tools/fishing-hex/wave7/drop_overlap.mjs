// Снимает сектора новых городов, лежащие на секторах соседа (пары из wave7/hex_overlap.mjs --json), и перенумеровывает
// город подряд. Старый город не трогаем; из двух новых уступает тот, у кого секторов больше. Копия до правки — в BAK.
// node wave7/drop_overlap.mjs <pairs.json> <папка копий>
import fs from 'fs';
import { W7 } from './w7.mjs';
const [PAIRS, BAK] = process.argv.slice(2);
const pairs = JSON.parse(fs.readFileSync(PAIRS, 'utf8'));
const count = {}; const n = (id) => (count[id] ??= JSON.parse(fs.readFileSync(`hex_${id}.geojson`, 'utf8')).features.length);
const drop = {};
for (const [a, sa, b, sb] of pairs) {
  let [who, sid] = !(b in W7) ? [a, sa] : n(a) >= n(b) ? [a, sa] : [b, sb];
  (drop[who] ??= new Set()).add(sid);
}
for (const [id, set] of Object.entries(drop)) {
  const f = `hex_${id}.geojson`;
  fs.copyFileSync(f, `${BAK}/${f}`);
  const g = JSON.parse(fs.readFileSync(f, 'utf8'));
  const p = JSON.parse(fs.readFileSync(`wave4/cfg/${id}.json`, 'utf8')).prefix;
  const w = g.features[0].properties.id.length - p.length;
  g.features = g.features.filter((x) => !set.has(x.properties.id));
  g.features.forEach((x, i) => { x.properties.id = p + String(i + 1).padStart(w, '0'); });
  fs.writeFileSync(f, JSON.stringify(g));
  console.log(id, 'снято', set.size, '→', g.features.length);
}
