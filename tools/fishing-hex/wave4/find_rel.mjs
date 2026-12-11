// Ищет в Overpass границы (relation boundary=administrative) по точному имени:
// node wave4/find_rel.mjs "Ростов-на-Дону" "Таганрог" … Печатает id, admin_level, place, имена.
import { overpass } from '../overpass.mjs';
const names = process.argv.slice(2);
const q = `[out:json][timeout:180];(${names.map((n) => `relation["boundary"="administrative"]["name"="${n}"];`).join('')});out tags;`;
const data = await overpass(q);
for (const n of names) {
  console.log(`# ${n}`);
  for (const el of data.elements.filter((e) => e.tags.name === n))
    console.log(`  ${el.id}\tal=${el.tags.admin_level}\t${el.tags.place || ''}\t${el.tags['name:en'] || ''}\t${el.tags['ISO3166-2'] || el.tags['addr:country'] || ''}`);
}
