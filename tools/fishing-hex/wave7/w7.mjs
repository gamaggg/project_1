// Волна 7: из wave7/list.mjs + rels.json + prefixes.json + regions.json собирает то, что конвейер волны 4
// берёт из spec.mjs (W7), meta.mjs (META7) и pbf.mjs (REGION7). Подключено там через «...», как волна 6.
import fs from 'fs';
import { ROWS } from './list.mjs';

const rd = (f, d) => { const u = new URL(f, import.meta.url); return fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, 'utf8')) : d; };
const RELS = rd('./rels.json', {});
const PREFIX = rd('./prefixes.json', {});
const REG = rd('./regions.json', { city: {} }).city;
const EXTRA = rd('./extra.json', {}); // ручные поправки spec: box, km, drop…

// Часовой пояс страны; у больших стран — по городу (TZ_CITY).
const TZ = {
  bs: 'America/Nassau', bh: 'Asia/Bahrain', bz: 'America/Belize', bo: 'America/La_Paz', gb: 'Europe/London', ve: 'America/Caracas',
  tl: 'Asia/Dili', ht: 'America/Port-au-Prince', gt: 'America/Guatemala', hn: 'America/Tegucigalpa', do: 'America/Santo_Domingo',
  il: 'Asia/Jerusalem', ie: 'Europe/Dublin', is: 'Atlantic/Reykjavik', es: 'Europe/Madrid', qa: 'Asia/Qatar', co: 'America/Bogota',
  cr: 'America/Costa_Rica', cu: 'America/Havana', mg: 'Indian/Antananarivo', ma: 'Africa/Casablanca', ni: 'America/Managua',
  nz: 'Pacific/Auckland', ae: 'Asia/Dubai', om: 'Asia/Muscat', pa: 'America/Panama', pg: 'Pacific/Port_Moresby', py: 'America/Asuncion',
  pe: 'America/Lima', pr: 'America/Puerto_Rico', sv: 'America/El_Salvador', cy: 'Asia/Famagusta', sr: 'America/Paramaribo',
  tn: 'Africa/Tunis', uy: 'America/Montevideo', ph: 'Asia/Manila', fr: 'Europe/Paris', cl: 'America/Santiago', lk: 'Asia/Colombo',
  ec: 'America/Guayaquil', za: 'Africa/Johannesburg', jm: 'America/Jamaica', jp: 'Asia/Tokyo', fk: 'Atlantic/Stanley',
  gy: 'America/Guyana', mv: 'Indian/Maldives', tw: 'Asia/Taipei', vn: 'Asia/Ho_Chi_Minh', gr: 'Europe/Athens', eg: 'Africa/Cairo',
  in: 'Asia/Kolkata', hk: 'Asia/Hong_Kong', cn: 'Asia/Shanghai', mo: 'Asia/Macau', my: 'Asia/Kuching', mm: 'Asia/Yangon',
  kr: 'Asia/Seoul', pl: 'Europe/Warsaw', ar: 'America/Argentina/Buenos_Aires',
};
const TZ_CITY = {
  sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', brisbane: 'Australia/Brisbane', goldcoast: 'Australia/Brisbane',
  perth: 'Australia/Perth', adelaide: 'Australia/Adelaide', cairns: 'Australia/Brisbane', darwin: 'Australia/Darwin', hobart: 'Australia/Hobart',
  ushuaia: 'America/Argentina/Ushuaia', mendoza: 'America/Argentina/Mendoza', bariloche: 'America/Argentina/Salta',
  rio: 'America/Sao_Paulo', saopaulo: 'America/Sao_Paulo', manaus: 'America/Manaus', florianopolis: 'America/Sao_Paulo', salvador: 'America/Bahia',
  recife: 'America/Recife', fortaleza: 'America/Fortaleza', fozdoiguacu: 'America/Sao_Paulo', portoalegre: 'America/Sao_Paulo', brasilia: 'America/Sao_Paulo',
  jakarta: 'Asia/Jakarta', bali: 'Asia/Makassar', lombok: 'Asia/Makassar', rajaampat: 'Asia/Jayapura',
  tenerife: 'Atlantic/Canary', laspalmas: 'Atlantic/Canary',
  toronto: 'America/Toronto', vancouver: 'America/Vancouver', montreal: 'America/Toronto', calgary: 'America/Edmonton', halifax: 'America/Halifax',
  ottawa: 'America/Toronto', quebec: 'America/Toronto', winnipeg: 'America/Winnipeg', edmonton: 'America/Edmonton',
  mexicocity: 'America/Mexico_City', cancun: 'America/Cancun', loscabos: 'America/Mazatlan', puertovallarta: 'America/Mexico_City',
  playadelcarmen: 'America/Cancun', lapazmx: 'America/Mazatlan',
  newyork: 'America/New_York', miami: 'America/New_York', losangeles: 'America/Los_Angeles', sanfrancisco: 'America/Los_Angeles',
  seattle: 'America/Los_Angeles', chicago: 'America/Chicago', boston: 'America/New_York', houston: 'America/Chicago',
  neworleans: 'America/Chicago', sandiego: 'America/Los_Angeles', anchorage: 'America/Anchorage', honolulu: 'Pacific/Honolulu',
  tampa: 'America/New_York', keywest: 'America/New_York', lasvegas: 'America/Los_Angeles', denver: 'America/Denver',
  minneapolis: 'America/Chicago', portland: 'America/Los_Angeles', dallas: 'America/Chicago', detroit: 'America/Detroit',
  washington: 'America/New_York', atlanta: 'America/New_York', nashville: 'America/Chicago', charleston: 'America/New_York',
  saltlake: 'America/Denver', phoenix: 'America/Phoenix',
  pontadelgada: 'Atlantic/Azores', funchal: 'Atlantic/Madeira', galapagos: 'Pacific/Galapagos',
};
// вид → тема, рыба (временно — готовые наборы), виды воды по главности. Свои наборы рыб волны 7 — отдельно.
const KIND = {
  S: ['sea', 'blacksea', ['sea', 'river', 'lake', 'pond']], T: ['sea', 'blacksea', ['sea', 'river', 'lake', 'pond']],
  N: ['fresh', 'spb', ['sea', 'river', 'lake', 'pond']], P: ['fresh', 'spb', ['sea', 'river', 'lake', 'pond']],
  F: ['fresh', 'moscow', ['river', 'lake', 'pond']], M: ['fresh', 'tbilisi', ['river', 'lake', 'pond']],
  TF: ['fresh', 'blacksea', ['river', 'lake', 'pond']],
};
const ka3 = (n) => n.endsWith('ი') ? [n, n.slice(0, -1) + 'ში', n.slice(0, -1) + 'ის'] : n.endsWith('ა') ? [n, n + 'ში', n.slice(0, -1) + 'ის'] : [n, n + 'ში', n + 'ს'];
const W = { S: ['Море, реки и озёра', 'The sea, rivers and lakes', 'ზღვა, მდინარეები და ტბები'], F: ['Реки и озёра', 'The rivers and lakes', 'მდინარეები და ტბები'] };
const SEAISH = new Set(['S', 'T', 'N', 'P']);

export const W7_IDS = ROWS.map((r) => r[0]);
export const W7 = {};
export const META7 = {};
export const REGION7 = {};
for (const r of ROWS) {
  const [id, cc, ru0, ru1, ru2, en, ka, lat, lng, kind, na] = r;
  const [theme, fish, priority] = KIND[kind];
  if (REG[id]) REGION7[id] = REG[id];
  const g = RELS[id] || {};
  if (PREFIX[id]) W7[id] = { w6: true, w7: true, prefix: PREFIX[id], rels: g.rel ? [g.rel] : [], ...(g.circle ? { circle: [+lat, +lng, g.circle] } : {}), priority, ...(EXTRA[id] || {}) };
  const w = W[SEAISH.has(kind) ? 'S' : 'F'];
  const k = ka3(ka);
  META7[id] = {
    country: cc, tz: TZ_CITY[id] || TZ[cc], theme, fish,
    center: [+lat, +lng], sea: null, note: '', na: na === 'на',
    ru: [ru0, ru1, ru2], en, ka: k,
    b: [`${w[0]} ${ru2} и окрестностей`, `${w[1]} of ${en} and around`, `${k[2]}ა და შემოგარენის ${w[2]}`],
    w6kind: kind,
  };
}
