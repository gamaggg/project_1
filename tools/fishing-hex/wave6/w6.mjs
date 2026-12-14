// Волна 6: из wave6/list.mjs + wave6/rels.json + wave6/prefixes.json собирает то, что конвейер волны 4
// берёт из spec.mjs (W6), meta.mjs (META6) и pbf.mjs (REGION6). Подключено там через «...».
import fs from 'fs';
import { ROWS } from './list.mjs';

const rd = (f, d) => { const u = new URL(f, import.meta.url); return fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, 'utf8')) : d; };
const RELS = rd('./rels.json', {});
const PREFIX = rd('./prefixes.json', {});
const EXTRA = rd('./extra.json', {}); // ручные поправки spec: exclude, box, km…

const TZ = { at: 'Europe/Vienna', az: 'Asia/Baku', al: 'Europe/Tirane', am: 'Asia/Yerevan', by: 'Europe/Minsk', be: 'Europe/Brussels', bg: 'Europe/Sofia',
  ba: 'Europe/Sarajevo', hu: 'Europe/Budapest', vn: 'Asia/Ho_Chi_Minh', de: 'Europe/Berlin', gr: 'Europe/Athens', dk: 'Europe/Copenhagen', es: 'Europe/Madrid',
  it: 'Europe/Rome', kh: 'Asia/Phnom_Penh', kg: 'Asia/Bishkek', lv: 'Europe/Riga', lb: 'Asia/Beirut', lt: 'Europe/Vilnius', lu: 'Europe/Luxembourg',
  my: 'Asia/Kuala_Lumpur', nl: 'Europe/Amsterdam', no: 'Europe/Oslo', pl: 'Europe/Warsaw', pt: 'Europe/Lisbon', ro: 'Europe/Bucharest', sg: 'Asia/Singapore',
  sk: 'Europe/Bratislava', si: 'Europe/Ljubljana', th: 'Asia/Bangkok', tr: 'Europe/Istanbul', uz: 'Asia/Tashkent', fi: 'Europe/Helsinki', fr: 'Europe/Paris',
  hr: 'Europe/Zagreb', me: 'Europe/Podgorica', cz: 'Europe/Prague', ch: 'Europe/Zurich', se: 'Europe/Stockholm' };
const TZ_RU = { kamchatka: 'Asia/Kamchatka', magadan: 'Asia/Magadan', yakutsk: 'Asia/Yakutsk', khabarovsk: 'Asia/Vladivostok', sakhalin: 'Asia/Sakhalin',
  blagoveshchensk: 'Asia/Yakutsk', chita: 'Asia/Chita', ulanude: 'Asia/Irkutsk', tomsk: 'Asia/Tomsk', barnaul: 'Asia/Barnaul', novokuznetsk: 'Asia/Novokuznetsk',
  surgut: 'Asia/Yekaterinburg', nizhnevartovsk: 'Asia/Yekaterinburg', khmansiysk: 'Asia/Yekaterinburg', salekhard: 'Asia/Yekaterinburg',
  orenburg: 'Asia/Yekaterinburg', kirov: 'Europe/Kirov' };
// вид → тема, рыба, виды воды по главности
const KIND = {
  S: ['sea', 'blacksea', ['sea', 'river', 'lake', 'pond']], T: ['sea', 'blacksea', ['sea', 'river', 'lake', 'pond']],
  N: ['fresh', 'spb', ['sea', 'river', 'lake', 'pond']], P: ['fresh', 'spb', ['sea', 'river', 'lake', 'pond']],
  C: ['sea', 'caspian', ['sea', 'river', 'lake', 'pond']], F: ['fresh', 'moscow', ['river', 'lake', 'pond']],
  M: ['fresh', 'tbilisi', ['river', 'lake', 'pond']], TF: ['fresh', 'blacksea', ['river', 'lake', 'pond']],
};
// Грузинские падежи из именительного: -ი отпадает (ბერლინი → ბერლინში, ბერლინის), -ა → -ის, прочие гласные остаются.
const ka3 = (n) => n.endsWith('ი') ? [n, n.slice(0, -1) + 'ში', n.slice(0, -1) + 'ის'] : n.endsWith('ა') ? [n, n + 'ში', n.slice(0, -1) + 'ის'] : [n, n + 'ში', n + 'ს'];
const W = { S: ['Море, реки и озёра', 'The sea, rivers and lakes', 'ზღვა, მდინარეები და ტბები'], F: ['Реки и озёра', 'The rivers and lakes', 'მდინარეები და ტბები'] };
const SEAISH = new Set(['S', 'T', 'N', 'P', 'C']);

export const W6_IDS = ROWS.map((r) => r[0]);
export const W6 = {};
export const META6 = {};
export const REGION6 = {};
for (const r of ROWS) {
  const [id, cc, ru0, ru1, ru2, en, ka, region, lat, lng, kind, na] = r;
  const [theme, fish, priority] = KIND[kind];
  REGION6[id] = region;
  const g = RELS[id] || {};
  if (PREFIX[id]) W6[id] = { w6: true, prefix: PREFIX[id], rels: g.rel ? [g.rel] : [], ...(g.circle ? { circle: [+lat, +lng, g.circle] } : {}), priority, ...(EXTRA[id] || {}) };
  const w = W[SEAISH.has(kind) ? 'S' : 'F'];
  const k = ka3(ka);
  META6[id] = {
    country: cc, tz: cc === 'ru' ? TZ_RU[id] || 'Europe/Moscow' : TZ[cc], theme, fish,
    center: [+lat, +lng], sea: null, note: '', na: na === 'на',
    ru: [ru0, ru1, ru2], en, ka: k,
    b: [`${w[0]} ${ru2} и окрестностей`, `${w[1]} of ${en} and around`, `${k[2]}ა და შემოგარენის ${w[2]}`],
    w6kind: kind,
  };
}
