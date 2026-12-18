// Волна 4: данные OSM из региональных выгрузок Geofabrik (pbf/<регион>.osm.pbf) вместо Overpass
// (11.12.2026 overpass-api.de навсегда забанил наш адрес, зеркала не работают). Нужен osmium-tool (brew).
// Выход — тот же JSON, что давал Overpass на «out body; >; out skel»: узлы, линии и отношения
// с id, tags, nodes и members, так что build_hex_city.mjs не меняется.
import fs from 'fs';
import { execFileSync } from 'child_process';
import { REGION6 } from '../wave6/w6.mjs';
import { REGION7 } from '../wave7/w7.mjs';

const DIR = decodeURIComponent(new URL('../pbf/', import.meta.url).pathname);
const OSMIUM = fs.existsSync('/opt/homebrew/bin/osmium') ? '/opt/homebrew/bin/osmium' : 'osmium';

// Город → файл выгрузки (pbf/<имя>.osm.pbf).
export const REGION = {
  crimea: 'crimean-fed-district', novoross: 'south-fed-district', rostov: 'south-fed-district',
  astrakhan: 'south-fed-district', volgograd: 'south-fed-district',
  stavropol: 'north-caucasus-fed-district', makhachkala: 'north-caucasus-fed-district',
  saratov: 'volga-fed-district', samara: 'volga-fed-district', ulyanovsk: 'volga-fed-district',
  cheboksary: 'volga-fed-district', ufa: 'volga-fed-district', perm: 'volga-fed-district',
  voronezh: 'central-fed-district', ekb: 'ural-fed-district', chelyabinsk: 'ural-fed-district',
  tyumen: 'ural-fed-district', petrozavodsk: 'northwestern-fed-district', kaliningrad: 'kaliningrad',
  kutaisi: 'georgia',
  omsk: 'siberian-fed-district', novosibirsk: 'siberian-fed-district', krasnoyarsk: 'siberian-fed-district',
  irkutsk: 'siberian-fed-district', ulaanbaatar: 'mongolia',
  almaty: 'kazakhstan', astana: 'kazakhstan', pavlodar: 'kazakhstan', ustkam: 'kazakhstan', shymkent: 'kazakhstan',
  aktau: 'kazakhstan', atyrau: 'kazakhstan', bishkek: 'kyrgyzstan', issykkul: 'kyrgyzstan',
  tashkent: 'uzbekistan', samarkand: 'uzbekistan', dushanbe: 'tajikistan', ashgabat: 'turkmenistan',
  minsk: 'belarus', gomel: 'belarus', brest: 'belarus', chisinau: 'moldova',
  lviv: 'ukraine', dnipro: 'ukraine', kharkiv: 'ukraine',
  riga: 'latvia', klaipeda: 'lithuania', tallinn: 'estonia', narva: 'estonia',
  belgrade: 'serbia', budva: 'montenegro', istanbul: 'turkey', antalya: 'turkey',
  larnaca: 'cyprus', limassol: 'cyprus',
  tula: 'central-fed-district', kaluga: 'central-fed-district', tver: 'central-fed-district', yaroslavl: 'central-fed-district',
  ivanovo: 'central-fed-district', vladimir: 'central-fed-district', ryazan: 'central-fed-district',
  ...REGION6, // волна 6
  ...REGION7, // волна 7
};

export function regionFile(id) {
  const f = `${DIR}${REGION[id]}.osm.pbf`;
  if (!REGION[id]) throw new Error(`нет региона для ${id} (wave4/pbf.mjs REGION)`);
  if (!fs.existsSync(f)) throw new Error(`нет выгрузки ${f}: скачать с download.geofabrik.de`);
  return f;
}

export const osmium = (...args) => execFileSync(OSMIUM, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 2 ** 30 });

// OPL: одна строка на объект, поля через пробел, особые символы как %hex%.
const dec = (s) => s.replace(/%([0-9a-fA-F]+)%/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
const TYPE = { n: 'node', w: 'way', r: 'relation' };
export function readOpl(pbf) {
  // Через файл: у execFileSync предел буфера, а у строки в V8 — ~512 МБ; режем буфер на строки сами.
  const opl = pbf.replace(/\.osm\.pbf$/, '') + '.opl';
  execFileSync(OSMIUM, ['cat', pbf, '-f', 'opl', '--overwrite', '-o', opl]);
  const buf = fs.readFileSync(opl);
  fs.rmSync(opl, { force: true });
  const elements = [];
  for (let at = 0; at < buf.length; ) {
    let end = buf.indexOf(10, at);
    if (end < 0) end = buf.length;
    const line = buf.toString('utf8', at, end);
    at = end + 1;
    if (!line) continue;
    const fields = line.split(' ');
    const el = { type: TYPE[line[0]], id: +fields[0].slice(1) };
    for (const f of fields.slice(1)) {
      const k = f[0];
      const v = f.slice(1);
      if (k === 'x') el.lon = +v;
      else if (k === 'y') el.lat = +v;
      else if (k === 'T' && v) el.tags = Object.fromEntries(v.split(',').map((kv) => { const i = kv.indexOf('='); return [dec(kv.slice(0, i)), dec(kv.slice(i + 1))]; }));
      else if (k === 'N') el.nodes = v ? v.split(',').map((n) => +n.slice(1)) : [];
      else if (k === 'M') el.members = v ? v.split(',').map((m) => { const at = m.indexOf('@'); return { type: TYPE[m[0]], ref: +m.slice(1, at), role: dec(m.slice(at + 1)) }; }) : [];
    }
    if (el.type === 'node' && el.lon === undefined) continue; // узел без координат (обрезан выгрузкой)
    elements.push(el);
  }
  return elements;
}

const tmp = (name) => `${DIR}tmp_${name}.osm.pbf`;

// Граница (relation) как кольца [lon, lat] внешних линий, по порядку членов — дальше их сшивает prep.
export function relationOuterLines(id, rel) {
  const out = tmp(`rel_${rel}`);
  osmium('getid', '-r', '--overwrite', '-o', out, regionFile(id), `r${rel}`);
  const els = readOpl(out);
  fs.rmSync(out, { force: true });
  const nodes = new Map(els.filter((e) => e.type === 'node').map((e) => [e.id, [e.lon, e.lat]]));
  const ways = new Map(els.filter((e) => e.type === 'way').map((e) => [e.id, e]));
  const r = els.find((e) => e.type === 'relation' && e.id === rel);
  if (!r) throw new Error(`relation ${rel} нет в ${REGION[id]}`);
  return r.members
    .filter((m) => m.type === 'way' && m.role === 'outer' && ways.has(m.ref))
    .map((m) => ways.get(m.ref).nodes.map((n) => nodes.get(n)).filter(Boolean));
}
