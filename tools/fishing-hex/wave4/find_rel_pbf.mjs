// Ищет границы (boundary=administrative и любые relation с name) в выгрузке: node wave4/find_rel_pbf.mjs <выгрузка> <regex имени>
//   node wave4/find_rel_pbf.mjs kazakhstan 'Алматы|Almaty'
import fs from 'fs';
import { osmium, readOpl } from './pbf.mjs';

const [region, re] = process.argv.slice(2);
const dir = decodeURIComponent(new URL('../pbf/', import.meta.url).pathname);
const cache = `${dir}rels_${region}.osm.pbf`;
if (!fs.existsSync(cache)) osmium('tags-filter', '-R', '--overwrite', '-o', cache, `${dir}${region}.osm.pbf`, 'r/boundary=administrative', 'r/natural=water', 'r/place');
const rx = new RegExp(re, 'i');
for (const r of readOpl(cache)) {
  const t = r.tags || {};
  const names = [t.name, t['name:ru'], t['name:en']].filter(Boolean).join(' / ');
  if (rx.test(names)) console.log(r.id, `al=${t.admin_level || '-'}`, t.boundary || t.natural || t.place, names, `members=${r.members.length}`);
}
