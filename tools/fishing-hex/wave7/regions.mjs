// Волна 7: подбирает каждому городу выгрузку Geofabrik.
// Цель — круг 45 км вокруг центра (зона 30 км + запас), обрезанный по стране (страна = регион Geofabrik,
// чей родитель — часть света; зону всё равно режем по границе страны). Берём самый маленький регион, который
// покрывает цель (с допуском 0,5 %), уже скачанный — в первую очередь при равенстве. Не нашлось маленького —
// склейка соседних регионов одного уровня (как Нидерланды в волне 6): файл <a>+<b>.osm.pbf.
// Пишет wave7/regions.json { город: имя файла } и wave7/regions.txt (что качать). node wave7/regions.mjs
import fs from 'fs';
import * as turf from '@turf/turf';
import { ROWS } from './list.mjs';
const PBF = new URL('../pbf/', import.meta.url);
const idx = JSON.parse(fs.readFileSync(new URL('geofabrik-index-geom.json', PBF), 'utf8')).features.filter((f) => f.geometry);
const CONT = new Set(['africa', 'antarctica', 'asia', 'australia-oceania', 'central-america', 'europe', 'north-america', 'south-america', 'russia']);
const R = new Map(idx.map((f) => [f.properties.id, { id: f.properties.id, parent: f.properties.parent, f, area: turf.area(f) }]));
const have = (id) => fs.existsSync(new URL(`${id.replace('/', '-')}.osm.pbf`, PBF)) || fs.existsSync(new URL(`${id}.osm.pbf`, PBF));
const left = (t, g) => { const d = turf.difference(turf.featureCollection([t, g.f])); return d ? turf.area(d) : 0; };
const out = {}; const merges = {}; const notes = [];
// Ручной выбор там, где автомат берёт огромный регион из-за моря или соседней страны (размеры Geofabrik 18.12.2026):
// Великобритания — один файл на все города (2,2 ГБ вместо Англии 1,6 + Уэльса), США — склейка штатов вместо частей
// страны по 2–4 ГБ, Гонконг/Макао/Шэньчжэнь/Гуанчжоу — одна склейка.
const MANUAL = {
  keywest: ['us/florida'], sanjuan: ['us/puerto-rico'], ajaccio: ['corse'], hakodate: ['hokkaido'], annecy: ['rhone-alpes'],
  goldcoast: ['queensland', 'new-south-wales'], sansebastian: ['pais-vasco', 'navarra'],
  chicago: ['us/illinois', 'us/indiana'], minneapolis: ['us/minnesota', 'us/wisconsin'], portland: ['us/oregon', 'us/washington'],
  washington: ['us/district-of-columbia', 'us/maryland', 'us/virginia'], newyork: ['us/new-york', 'us/new-jersey', 'us/connecticut'],
  hongkong: ['guangdong', 'hong-kong', 'macau'], macau: ['guangdong', 'hong-kong', 'macau'], shenzhen: ['guangdong', 'hong-kong', 'macau'],
  guangzhou: ['guangdong', 'hong-kong', 'macau'],
};
const GB = ['united-kingdom'];
for (const r of ROWS) {
  const [id, cc, , , , , , lat, lng] = r;
  const man = MANUAL[id] || (cc === 'gb' ? GB : null);
  if (man) { const name = man.map((x) => x.replace('/', '-')).sort().join('+'); if (man.length > 1) merges[name] = man; out[id] = name; continue; }
  const pt = turf.point([+lng, +lat]);
  const withPt = [...R.values()].filter((g) => turf.booleanPointInPolygon(pt, g.f)).sort((a, b) => a.area - b.area);
  const country = withPt.find((g) => CONT.has(g.parent)) || withPt[withPt.length - 1];
  const target = turf.intersect(turf.featureCollection([turf.circle(pt, 45, { units: 'kilometers', steps: 48 }), country.f]));
  const ta = turf.area(target);
  const ok = withPt.filter((g) => left(target, g) / ta < 0.02).sort((a, b) => (a.area - b.area) || (have(b.id) - have(a.id)));
  let pick = ok[0];
  // склейка: регионы под тем же родителем, что и самый мелкий с центром, задевающие цель (больше 0,5 %)
  const small = withPt[0];
  if (pick !== small && pick.area > 3 * small.area) {
    const sibs = [...R.values()].filter((g) => g.parent === small.parent && turf.booleanIntersects(g.f, target));
    const covered = sibs.filter((g) => (ta - left(target, g)) / ta > 0.01);
    const u = covered.reduce((a, g) => (a ? turf.union(turf.featureCollection([a, g.f])) : g.f), null);
    if (covered.length > 1 && covered.length <= 5 && left(target, { f: u }) / ta < 0.02 && covered.reduce((s, g) => s + g.area, 0) < pick.area / 2) {
      const name = covered.map((g) => g.id.replace('/', '-')).sort().join('+');
      merges[name] = covered.map((g) => g.id); out[id] = name; notes.push(`${id}: склейка ${name}`); continue;
    }
  }
  out[id] = pick.id.replace('/', '-');
  if (pick !== small) notes.push(`${id}: ${pick.id} (центр в ${small.id})`);
}
fs.writeFileSync(new URL('./regions.json', import.meta.url), JSON.stringify({ city: out, merge: merges }, null, 1));
const dl = new Set();
for (const v of Object.values(out)) (merges[v] || [v]).forEach((x) => dl.add(x));
fs.writeFileSync(new URL('./regions.txt', import.meta.url), [...dl].join('\n') + '\n');
console.log(Object.keys(out).length, 'городов,', dl.size, 'выгрузок, из них уже есть', [...dl].filter(have).length);
console.log(notes.join('\n'));
