// Волна 7: города, где вышло не больше 999 секторов, переводит с DX.. (DXAB0001) на короткий код DO./DQ./DS. (DOA001).
// Меняет wave7/prefixes.json, wave4/cfg/<город>.json и номера в hex_<город>.geojson (те же сектора, тот же порядок).
// Запускать, когда город собран; повторный запуск города с коротким кодом не трогает.
// node wave7/shorten.mjs [--dry]
import fs from 'fs';
import { knownPrefixes, nextShortPrefixes, checkPrefixes } from '../wave4/prefixes.mjs';
const DRY = process.argv.includes('--dry');
const PF = new URL('./prefixes.json', import.meta.url);
const pref = JSON.parse(fs.readFileSync(PF, 'utf8'));
const taken = [...knownPrefixes().map((x) => x.prefix), ...Object.values(pref)];
const todo = [];
for (const [id, p] of Object.entries(pref)) {
  if (!p.startsWith('DX') || !fs.existsSync(`wave4/logs/${id}.build.ok`) || !fs.existsSync(`hex_${id}.geojson`)) continue;
  const n = JSON.parse(fs.readFileSync(`hex_${id}.geojson`, 'utf8')).features.length;
  if (n > 0 && n <= 999) todo.push([id, p, n]);
}
// Коротких кодов 75 (DO./DQ./DS.): если маленьких городов больше, короткие получают самые маленькие, остальные остаются DX.
todo.sort((a, b) => a[2] - b[2]);
let free = [];
for (let k = todo.length; k > 0; k--) { try { free = nextShortPrefixes(k, taken); break; } catch {} }
const stay = todo.splice(free.length);
if (stay.length) console.log('остаются DX (коротких кодов не хватило):', stay.map(([id, , n]) => `${id} ${n}`).join(', '));
const fresh = free;
for (const [i, [id, old, n]] of todo.entries()) {
  const np = fresh[i];
  console.log(`${id.padEnd(16)} ${old} → ${np}  (${n})`);
  if (DRY) continue;
  const hf = `hex_${id}.geojson`;
  const g = JSON.parse(fs.readFileSync(hf, 'utf8'));
  g.features.forEach((f, k) => {
    if (f.properties.id !== old + String(k + 1).padStart(4, '0')) throw new Error(`${id}: номера не подряд (${f.properties.id})`);
    f.properties.id = np + String(k + 1).padStart(3, '0');
  });
  fs.writeFileSync(hf, JSON.stringify(g));
  const cf = `wave4/cfg/${id}.json`;
  const c = JSON.parse(fs.readFileSync(cf, 'utf8'));
  c.prefix = np;
  fs.writeFileSync(cf, JSON.stringify(c, null, 1));
  pref[id] = np;
  fs.writeFileSync(PF, JSON.stringify(pref, null, 1));
}
const errs = checkPrefixes([...knownPrefixes().filter((x) => !pref[x.id]), ...Object.entries(pref).map(([id, prefix]) => ({ id, prefix }))]);
console.log(todo.length, DRY ? 'к переводу (пробно)' : 'переведено', errs.length ? errs : '· пересечений нет');
