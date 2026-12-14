// Волна 6: ищет границу каждого города в его выгрузке. node wave6/find_rels.mjs [выгрузка …]
// Кандидаты — boundary=administrative с именем (name / name:en / name:ru / name:<местное>), совпадающим с городом.
// Берём того, кто содержит центр города и площадью 5…MAX км² (самый крупный из таких: город, а не его район).
// Нет такого — город будет кругом вокруг центра (wave6/rels.json: { circle: км }).
// Итог дописывается в wave6/rels.json (уже найденные не трогаем).
import fs from 'fs';
import { execFileSync } from 'child_process';
import * as turf from '@turf/turf';
import { ROWS } from './list.mjs';
import { readOpl } from '../wave4/pbf.mjs';

const DIR = decodeURIComponent(new URL('../pbf/', import.meta.url).pathname);
const OUT = new URL('./rels.json', import.meta.url);
const OSMIUM = '/opt/homebrew/bin/osmium';
const MAX = 1300; // км²: крупнее — уже область/округ, не город
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const only = process.argv.slice(2);
const PRE = /^(городской округ( город)?|город|муниципальное образование( город)?|kreisfreie stadt|stadt|gmina miejska|miasto|comune di|bashkia|grad|opstina|thanh pho|krong|wilayah persekutuan|municipality of|city of|statutarni mesto|mestska cast) /;
const norm = (s) => (s || "").toLowerCase().replace(/[-‐–]/g, " ").replace(/\s+/g, " ").trim().replace(PRE, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(PRE, "").replace(/ (city|municipality|belediyesi|kommune|kommun|stad)$/, "");
// Местные имена, по которым OSM называет город иначе, чем по-английски.
const ALIAS = {
  vienna: ['wien'], cologne: ['koln'], munich: ['munchen'], frankfurt: ['frankfurt am main'], dusseldorf: ['dusseldorf'],
  rhodes: ['rodos', 'ροδος'], corfu: ['kerkyra', 'κερκυρα'], thessaloniki: ['θεσσαλονικη'], athens: ['αθηνα', 'athina'], patras: ['πατρα', 'patra'], heraklion: ['ηρακλειο', 'iraklio'],
  copenhagen: ['kobenhavn', 'københavn'], seville: ['sevilla'], palma: ['palma'], milan: ['milano'], turin: ['torino'], genoa: ['genova'],
  florence: ['firenze'], venice: ['venezia'], rome: ['roma'], naples: ['napoli'], warsaw: ['warszawa'], krakow: ['krakow'], gdansk: ['gdansk'],
  lisbon: ['lisboa'], bucharest: ['bucuresti'], prague: ['praha', 'hlavni mesto praha'], geneva: ['geneve'], zurich: ['zurich'],
  gothenburg: ['goteborg'], brussels: ['bruxelles', 'brussel', 'bruxelles brussel', 'ville de bruxelles'], hcmc: ['thanh pho ho chi minh', 'ho chi minh'],
  danang: ['thanh pho đa nang', 'da nang', 'đa nang'], hanoi: ['ha noi', 'thanh pho ha noi'], nhatrang: ['nha trang'], phuquoc: ['phu quoc'],
  bangkok: ['krung thep maha nakhon', 'กรุงเทพมหานคร'], durres: ['durres'], vlore: ['vlore'], shkoder: ['shkoder'], sarande: ['sarande'],
  lankaran: ['lənkəran'], tromso: ['tromso'], bodo: ['bodo'], malmo: ['malmo'], kosice: ['kosice'], timisoara: ['timisoara'], constanta: ['constanta'],
  orel: ['орел'], chelny: ['набережные челны'], khmansiysk: ['ханты мансийск'], ulanude: ['улан удэ'], kamchatka: ['петропавловск камчатский'],
  sakhalin: ['южно сахалинск'], grozny: ['грозный'], kualalumpur: ['kuala lumpur', 'wilayah persekutuan kuala lumpur'], penang: ['george town', 'pulau pinang'],
  samui: ['ko samui', 'เกาะสมุย'], chiangmai: ['chiang mai', 'nakhon chiang mai', 'เทศบาลนครเชียงใหม่'], pattaya: ['pattaya', 'เมืองพัทยา'],
  sihanoukville: ['preah sihanouk', 'krong preah sihanouk'], luxembourg: ['luxembourg', 'letzebuerg'], beirut: ['beyrouth', 'بيروت'],
  kaunas: ['kauno miesto savivaldybe'], vilnius: ['vilniaus miesto savivaldybe'], daugavpils: ['daugavpils'], bukhara: ['buxoro'], osh: ['ош'],
  gyumri: ['գյումրի'], mogilev: ['магілёў', 'могилёв'], vitebsk: ['віцебск', 'витебск'], sofia: ['софия', 'столична'], plovdiv: ['пловдив'],
  novokuznetsk: ['новокузнецкии городской округ', 'новокузнецкий городской округ'],
  sarajevo: ['sarajevo', 'grad sarajevo'], budapest: ['budapest'], ljubljana: ['ljubljana'], piran: ['piran'], podgorica: ['podgorica', 'подгорица'], ulcinj: ['ulcinj'],
};
// Радиус круга (км), если границы города нет или она — целая провинция (Турция: büyükşehir = вся провинция).
const CIRCLE = { hopa: 4, rize: 5, ordu: 6, kemer: 4, finike: 4, demre: 4, kas: 4, marmaris: 5, ankara: 12, izmir: 10, bursa: 9, mersin: 8, samsun: 7, trabzon: 6, alanya: 6, hanoi: 10, hcmc: 11, bangkok: 12, kualalumpur: 9, rome: 11, kiruna: 4, rovaniemi: 6 };
const want = (row) => new Set([row[2], row[5], ...(ALIAS[row[0]] || [])].map(norm));

const byRegion = {};
for (const r of ROWS) if (!done[r[0]] && (!only.length || only.includes(r[7]))) (byRegion[r[7]] ||= []).push(r);
for (const [region, rows] of Object.entries(byRegion)) {
  const src = `${DIR}${region}.osm.pbf`;
  if (!fs.existsSync(src)) { console.log(`${region}: выгрузки ещё нет (${rows.map((r) => r[0]).join(' ')})`); continue; }
  const cache = `${DIR}rels_${region}.osm.pbf`;
  if (!fs.existsSync(cache)) execFileSync(OSMIUM, ['tags-filter', '-R', '--overwrite', '-o', cache, src, 'r/boundary=administrative', 'r/natural=water', 'r/place']);
  const rels = readOpl(cache).filter((e) => e.type === 'relation' && e.tags?.boundary === 'administrative');
  const cand = {};
  for (const r of rows) {
    const w = want(r);
    cand[r[0]] = rels.filter((e) => Object.entries(e.tags).some(([k, v]) => (k === 'name' || k.startsWith('name:') || k === 'official_name') && w.has(norm(v)))).map((e) => e.id);
  }
  const ids = [...new Set(Object.values(cand).flat())];
  let areas = new Map();
  if (ids.length) {
    const tmp = `${DIR}tmp_w6_${region}.osm.pbf`;
    const gj = `${DIR}tmp_w6_${region}.geojsonseq`;
    // getid выходит с кодом 1, если какой-то id не найден целиком (например, граница страны): файл при этом записан.
    try { execFileSync(OSMIUM, ['getid', '-r', '--overwrite', '-o', tmp, src, ...ids.map((i) => `r${i}`)], { maxBuffer: 2 ** 28, stdio: 'ignore' }); } catch (e) { if (!fs.existsSync(tmp)) throw e; }
    execFileSync(OSMIUM, ['export', '--overwrite', '-f', 'geojsonseq', '-a', 'type,id', '-o', gj, tmp]);
    for (const line of fs.readFileSync(gj, 'utf8').split('\n')) {
      const s = line.replace(/^\x1e/, '').trim();
      if (!s) continue;
      const f = JSON.parse(s);
      if (f.properties['@type'] === 'relation' && /Polygon/.test(f.geometry.type)) areas.set(f.properties['@id'], f);
    }
    fs.rmSync(tmp, { force: true }); fs.rmSync(gj, { force: true });
  }
  for (const r of rows) {
    const pt = turf.point([+r[9], +r[8]]);
    const ok = cand[r[0]]
      .map((id) => ({ id, f: areas.get(id), lvl: rels.find((e) => e.id === id).tags.admin_level }))
      .filter((c) => c.f)
      .map((c) => ({ ...c, km2: turf.area(c.f) / 1e6 }))
      .filter((c) => c.km2 >= 5 && c.km2 <= MAX && turf.booleanPointInPolygon(pt, c.f))
      .sort((a, b) => b.km2 - a.km2);
    // Центр мог лечь мимо (остров, координата на воде): ближайший кандидат до 15 км.
    let pick = ok[0];
    if (!pick) {
      const near = cand[r[0]].map((id) => ({ id, f: areas.get(id), lvl: rels.find((e) => e.id === id).tags.admin_level })).filter((c) => c.f)
        .map((c) => ({ ...c, km2: turf.area(c.f) / 1e6, d: turf.distance(pt, turf.centroid(c.f)) })).filter((c) => c.km2 >= 5 && c.km2 <= MAX && c.d < 15).sort((a, b) => a.d - b.d);
      pick = near[0];
    }
    done[r[0]] = pick ? { rel: pick.id, al: pick.lvl, km2: Math.round(pick.km2) } : { circle: CIRCLE[r[0]] || 7, why: `кандидатов ${cand[r[0]].length}` };
    console.log(r[0].padEnd(16), pick ? `r${pick.id} al=${pick.lvl} ${Math.round(pick.km2)} км²` : `КРУГ (кандидатов ${cand[r[0]].length})`);
  }
  fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
}
