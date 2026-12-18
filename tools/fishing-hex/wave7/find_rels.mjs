// Волна 7 (копия волны 6): ищет границу каждого города в его выгрузке. node wave7/find_rels.mjs [выгрузка …]
// Огромные «города» (провинция, округ, вся агломерация) — сразу круг вокруг центра (FORCE, радиус в км).
// Кандидаты — boundary=administrative с именем (name / name:en / name:ru / name:<местное>), совпадающим с городом.
// Берём того, кто содержит центр города и площадью 5…MAX км² (самый крупный из таких: город, а не его район).
// Нет такого — город будет кругом вокруг центра (wave6/rels.json: { circle: км }).
// Итог дописывается в wave7/rels.json (уже найденные не трогаем).
import fs from 'fs';
import { execFileSync } from 'child_process';
import * as turf from '@turf/turf';
import { ROWS as ROWS0 } from './list.mjs';
const REG = JSON.parse(fs.readFileSync(new URL('./regions.json', import.meta.url), 'utf8')).city;
// Строки в формате волны 6: [ключ, страна, им., предл., род., англ., груз., выгрузка, широта, долгота]
const ROWS = ROWS0.map((r) => [...r.slice(0, 7), REG[r[0]], r[7], r[8]]);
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
  mexicocity: ['ciudad de mexico'], saopaulo: ['sao paulo'], brasilia: ['distrito federal'], bogota: ['bogota distrito capital', 'bogota d.c.'],
  sansebastian: ['donostia', 'donostia/san sebastian', 'donostia san sebastian'], zaragoza: ['zaragoza'], marrakesh: ['marrakech'], tangier: ['tanger', 'tanger assilah'],
  essaouira: ['essaouira'], tunis: ['tunis'], sousse: ['sousse'], quebec: ['quebec', 'ville de quebec'], montreal: ['montreal'],
  telaviv: ['tel aviv yafo', 'תל אביב יפו'], haifa: ['חיפה'], eilat: ['אילת'], tiberias: ['טבריה'], kyrenia: ['girne', 'κερυνεια'], famagusta: ['gazimagusa', 'αμμοχωστος'],
  reykjavik: ['reykjavikurborg'], chania: ['χανια', 'δημος χανιων'], seoul: ['서울특별시', 'seoul special city'], busan: ['부산광역시', 'busan metropolitan city'],
  jeju: ['제주시', 'jeju si'], osaka: ['大阪市'], kyoto: ['京都市'], sapporo: ['札幌市'], fukuoka: ['福岡市'], hakodate: ['函館市'], naha: ['那覇市'], hiroshima: ['広島市'],
  taipei: ['臺北市', '台北市', 'taipei city'], halong: ['thanh pho ha long', 'ha long'], phanthiet: ['thanh pho phan thiet', 'phan thiet'],
  hurghada: ['الغردقة'], marsaalam: ['مرسى علم'], mumbai: ['greater mumbai', 'mumbai city'], kotakinabalu: ['kota kinabalu'],
  bali: ['denpasar', 'kota denpasar'], lombok: ['mataram', 'kota mataram'], jakarta: ['daerah khusus ibukota jakarta', 'dki jakarta'], cebu: ['cebu city'],
  havana: ['la habana'], santodomingo: ['santo domingo de guzman', 'distrito nacional'], portauprince: ['port au prince'], sanjuan: ['san juan municipio'],
  asuncion: ['asuncion'], montevideo: ['montevideo'], lapazbo: ['nuestra senora de la paz'], valparaiso: ['valparaiso'], medellin: ['medellin'],
  cartagena: ['cartagena de indias'], katowice: ['katowice'], brestfr: ['brest'], newyork: ['city of new york'], washington: ['district of columbia'],
  florianopolis: ['florianopolis'], fozdoiguacu: ['foz do iguacu'], kualalumpur: [],
};
// Радиус круга (км), если границы города нет или она — целая провинция (Турция: büyükşehir = вся провинция).
// Радиус круга (км): граница в OSM — провинция, округ или нет её. FORCE — круг всегда, даже если граница нашлась.
const FORCE = { brasilia: 12, manaus: 10, saopaulo: 15, tokyo: 15, beijing: 15, shanghai: 15, guangzhou: 12, shenzhen: 12, hangzhou: 10, harbin: 10,
  dalian: 10, qingdao: 10, sanya: 8, mexicocity: 14, rio: 13, bogota: 12, lima: 13, manila: 9, cairo: 13, alexandria: 12, santiago: 12,
  losangeles: 14, houston: 14, dallas: 11, phoenix: 12, yangon: 10, johannesburg: 12, capetown: 12, durban: 11, portelizabeth: 10, hongkong: 10,
  brisbane: 12, goldcoast: 10, sydney: 14, melbourne: 12, perth: 12, adelaide: 10, cairns: 6, auckland: 12, christchurch: 9, queenstown: 5,
  taupo: 5, ottawa: 10, halifax: 7, london: 15, inverness: 5, dubai: 12, abudhabi: 12, fujairah: 6, rasalkhaimah: 7, muscat: 10, salalah: 7,
  goa: 10, sharm: 7, marsaalam: 5, rajaampat: 8, elnido: 6, boracay: 4, ushuaia: 5, bariloche: 6, mardelplata: 9, puertomontt: 7, puntaarenas: 6,
  cancun: 8, loscabos: 8, puertovallarta: 7, playadelcarmen: 6, lapazmx: 8, varadero: 5, puntacana: 7, montegobay: 5, nassau: 7, belizecity: 6,
  panama: 10, tamarindo: 4, georgetown: 6, stanley: 4, puntadeleste: 5, guayaquil: 10, galapagos: 8, djerba: 12, anchorage: 10, honolulu: 10, nashville: 10, annecy: 5, kyrenia: 6 };
const CIRCLE = { ...FORCE };
const want = (row) => new Set([row[2], row[5], ...(ALIAS[row[0]] || [])].map(norm));

const byRegion = {};
for (const r of ROWS) if (FORCE[r[0]] && !done[r[0]]) done[r[0]] = { circle: FORCE[r[0]], why: 'круг всегда (FORCE)' };
for (const r of ROWS) if (!done[r[0]] && r[7] && (!only.length || only.includes(r[7]))) (byRegion[r[7]] ||= []).push(r);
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
    const tmp = `${DIR}tmp_w7_${region}.osm.pbf`;
    const gj = `${DIR}tmp_w7_${region}.geojsonseq`;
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
fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
