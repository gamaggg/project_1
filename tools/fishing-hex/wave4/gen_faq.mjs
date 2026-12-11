// Волна 4: дописывает FAQ (web/lib/data/faq.ts, faq.en.ts, faq.ka.ts) про новые города: число и список
// городов по странам, особые зоны, наборы рыбы, морские города в слотах, заголовки таблиц монет.
// Запускать один раз на чистые файлы (до волны 4): строки ищутся точно, при повторе скрипт остановится.
import fs from 'fs';
import { META } from './meta.mjs';

const WEB = decodeURIComponent(new URL('../../../web/lib/data/', import.meta.url).pathname);
const ids = Object.keys(META);
const N = 16 + ids.length;
const ORDER = ['ge', 'ru', 'bg', 'ua', 'am', 'az', 'kz', 'kg', 'uz', 'tj', 'tm', 'mn', 'by', 'md', 'lv', 'lt', 'ee', 'rs', 'me', 'tr', 'cy'];
const COUNTRY = {
  ru: { ge: 'Грузия', ru: 'Россия', bg: 'Болгария', ua: 'Украина', am: 'Армения', az: 'Азербайджан', kz: 'Казахстан', kg: 'Киргизия', uz: 'Узбекистан', tj: 'Таджикистан', tm: 'Туркменистан', mn: 'Монголия', by: 'Беларусь', md: 'Молдова', lv: 'Латвия', lt: 'Литва', ee: 'Эстония', rs: 'Сербия', me: 'Черногория', tr: 'Турция', cy: 'Кипр' },
  en: { ge: 'Georgia', ru: 'Russia', bg: 'Bulgaria', ua: 'Ukraine', am: 'Armenia', az: 'Azerbaijan', kz: 'Kazakhstan', kg: 'Kyrgyzstan', uz: 'Uzbekistan', tj: 'Tajikistan', tm: 'Turkmenistan', mn: 'Mongolia', by: 'Belarus', md: 'Moldova', lv: 'Latvia', lt: 'Lithuania', ee: 'Estonia', rs: 'Serbia', me: 'Montenegro', tr: 'Turkey', cy: 'Cyprus' },
  ka: { ge: 'საქართველო', ru: 'რუსეთი', bg: 'ბულგარეთი', ua: 'უკრაინა', am: 'სომხეთი', az: 'აზერბაიჯანი', kz: 'ყაზახეთი', kg: 'ყირგიზეთი', uz: 'უზბეკეთი', tj: 'ტაჯიკეთი', tm: 'თურქმენეთი', mn: 'მონღოლეთი', by: 'ბელარუსი', md: 'მოლდოვა', lv: 'ლატვია', lt: 'ლიტვა', ee: 'ესტონეთი', rs: 'სერბეთი', me: 'მონტენეგრო', tr: 'თურქეთი', cy: 'კვიპროსი' },
};
// Прежние 16 городов, как в FAQ.
const OLD = {
  ru: { ru: ['Москва и МО', 'Санкт-Петербург', 'Сочи/Адлер', 'Казань', 'Нижний Новгород', 'Анапа', 'Краснодар'], ge: ['Батуми', 'Тбилиси'], bg: ['Варна/Бургас'], ua: ['Киев', 'Одесса'], am: ['Ереван/Севан'], az: ['Баку', 'Гянджа', 'Кусары/Куба'] },
  en: { ru: ['Moscow & MO', 'Saint Petersburg', 'Sochi/Adler', 'Kazan', 'Nizhny Novgorod', 'Anapa', 'Krasnodar'], ge: ['Batumi', 'Tbilisi'], bg: ['Varna/Burgas'], ua: ['Kyiv', 'Odesa'], am: ['Yerevan/Sevan'], az: ['Baku', 'Ganja', 'Qusar/Quba'] },
  ka: { ru: ['მოსკოვი და მოსკოვის ოლქი', 'სანკტ-პეტერბურგი', 'სოჭი/ადლერი', 'ყაზანი', 'ნიჟნი ნოვგოროდი', 'ანაპა', 'კრასნოდარი'], ge: ['ბათუმი', 'თბილისი'], bg: ['ვარნა/ბურგასი'], ua: ['კიევი', 'ოდესა'], am: ['ერევანი/სევანი'], az: ['ბაქო', 'განჯა', 'ყუსარი/ყუბა'] },
};
const name = (lang, id) => (lang === 'en' ? META[id].en : META[id][lang][0]);
const inn = (lang, id) => (lang === 'en' ? META[id].en : META[id][lang][1]);
const list = (lang, cities, form = name) => {
  const xs = cities.map((id) => form(lang, id));
  const and = { ru: ' и ', en: ' and ', ka: ' და ' }[lang];
  return xs.length > 1 ? `${xs.slice(0, -1).join(', ')}${and}${xs[xs.length - 1]}` : xs[0];
};
const byFish = (f) => ids.filter((id) => META[id].fish === f);
const sea = ids.filter((id) => META[id].theme === 'sea');

function para1(lang) {
  const head = { ru: `Сейчас в ${N} городе.`, en: `${N} cities right now.`, ka: `ახლა ${N} ქალაქში.` }[lang];
  const parts = ORDER.map((c) => {
    const xs = [...(OLD[lang][c] || []), ...ids.filter((id) => META[id].country === c).map((id) => name(lang, id))];
    return xs.length ? `${COUNTRY[lang][c]}: ${xs.join(', ')}.` : '';
  }).filter(Boolean);
  return `${head} ${parts.join(' ')}`;
}
const ZONES = {
  ru: 'Новые города 11.12.2026 — тоже город и окрестности до 30 км (пруды — только в самом городе). Кроме: Крым — всё побережье полуострова, реки и водохранилища (солёных озёр и Сиваша нет: там нет рыбы); «Новороссийск/Геленджик» — оба округа целиком; «Иркутск/Байкал» — Иркутск и Листвянка с окрестностями до 25 км, Байкал только там; Иссык-Куль — весь берег озера; Улан-Батор, Белград и Стамбул — вся территория города; Анталья — три городских района и 20 км вокруг; «Рига/Юрмала», Ларнака и «Лимасол/Пафос» — 20 км; Нарва — 15 км; «Будва/Бар» — обе общины и 3 км. Пограничных рек (Чу у Бишкека, Западный Буг у Бреста), арыков и коллекторов нет.',
  en: 'The cities added on 11.12.2026 are also the city and 30 km around it (ponds only in the city itself). Except: Crimea is the whole coast of the peninsula, its rivers and reservoirs (no salt lakes or Sivash: there are no fish there); «Novorossiysk/Gelendzhik» is both districts whole; «Irkutsk/Baikal» is Irkutsk and Listvyanka with 25 km around them, Baikal only there; Issyk-Kul is the whole lake shore; Ulaanbaatar, Belgrade and Istanbul are the whole city territory; Antalya is three city districts and 20 km around; «Riga/Jūrmala», Larnaca and «Limassol/Paphos» are 20 km; Narva is 15 km; «Budva/Bar» is both municipalities and 3 km. No border rivers (the Chu at Bishkek, the Western Bug at Brest), irrigation ditches or drainage canals.',
  ka: '11.12.2026-ს დამატებული ქალაქებიც ქალაქი და მისი შემოგარენია 30 კმ-მდე (გუბეები მხოლოდ თავად ქალაქში). გარდა: ყირიმი — ნახევარკუნძულის მთელი სანაპირო, მდინარეები და წყალსაცავები (მლაშე ტბები და სივაში არ არის: იქ თევზი არ არის); „ნოვოროსიისკი/გელენჯიკი“ — ორივე ოლქი მთლიანად; „ირკუტსკი/ბაიკალი“ — ირკუტსკი და ლისტვიანკა შემოგარენით 25 კმ-მდე, ბაიკალი მხოლოდ იქ; ისიკ-კული — ტბის მთელი სანაპირო; ულან-ბატორი, ბელგრადი და სტამბოლი — ქალაქის მთელი ტერიტორია; ანტალია — სამი ქალაქის რაიონი და 20 კმ; „რიგა/იურმალა“, ლარნაკა და „ლიმასოლი/პაფოსი“ — 20 კმ; ნარვა — 15 კმ; „ბუდვა/ბარი“ — ორივე თემი და 3 კმ. სასაზღვრო მდინარეები (ჩუ ბიშკეკთან, დასავლეთი ბუგი ბრესტთან), სარწყავი და სადრენაჟო არხები არ არის.',
};
function species(lang) {
  const L = (f) => list(lang, byFish(f), inn);
  if (lang === 'ru')
    return `В ${L('blacksea')} — морские и пресноводные виды, как в Батуми. В ${L('caspian')} — как в Баку. В ${L('krd')} — московские плюс сазан, чехонь, тарань, рыбец и шемая. В ${L('spb')} — как в Петербурге, с балтийскими видами. В ${L('tbilisi')} — пресноводные, как в Тбилиси. В остальных новых городах — хищные и мирные рыбы, как в Москве.`;
  if (lang === 'en')
    return `${L('blacksea')} play the marine and freshwater species, like Batumi. ${L('caspian')} play like Baku. ${L('krd')} has Moscow’s plus wild carp, sabrefish, Azov roach, vimba and shemaya. ${L('spb')} play like Saint Petersburg, with the Baltic species. ${L('tbilisi')} play freshwater species, like Tbilisi. The other new cities have the predator and peaceful fish, like Moscow.`;
  return `${L('blacksea')} — საზღვაო და მტკნარი წყლის სახეობები, როგორც ბათუმში. ${L('caspian')} — როგორც ბაქოში. ${L('krd')} — მოსკოვის სახეობები და ველური კობრი, ჩეხონი, ტარანი, ღლავი და შამაია. ${L('spb')} — როგორც პეტერბურგში, ბალტიის სახეობებით. ${L('tbilisi')} — მტკნარი წყლის სახეობები, როგორც თბილისში. დანარჩენ ახალ ქალაქებში — მტაცებელი და მშვიდი თევზები, როგორც მოსკოვში.`;
}
const FILES = { ru: 'faq.ts', en: 'faq.en.ts', ka: 'faq.ka.ts' };
const P1_START = { ru: "'Сейчас в шестнадцати.", en: "'Sixteen right now.", ka: "'ახლა თექვსმეტში." };
const P1_TAIL = { ru: ' Город выбираешь', en: ' You pick the city', ka: ' ქალაქს რეგისტრაციისას' };
const P2_END = { ru: 'загрязнены нефтью.', en: 'oil-polluted.', ka: 'ნავთობით დაბინძურებული.' };
const P4_END = { ru: 'ловля запрещена.', en: 'banned in Azerbaijan.', ka: 'ჭერა აკრძალულია.' };
const SEA_SLOTS = {
  ru: '(Батуми, Сочи/Адлер, Анапа, Варна/Бургас, Одесса)',
  en: '(Batumi, Sochi/Adler, Anapa, Varna/Burgas, Odesa)',
  ka: null,
};
const OLD_SEA = { ru: ['Батуми', 'Сочи/Адлер', 'Анапа', 'Варна/Бургас', 'Одесса', 'Баку'], en: ['Batumi', 'Sochi/Adler', 'Anapa', 'Varna/Burgas', 'Odesa', 'Baku'], ka: ['ბათუმი', 'სოჭი/ადლერი', 'ანაპა', 'ვარნა/ბურგასი', 'ოდესა', 'ბაქო'] };

for (const lang of ['ru', 'en', 'ka']) {
  const file = WEB + FILES[lang];
  let s = fs.readFileSync(file, 'utf8');
  const once = (a, b) => {
    const n = s.split(a).length - 1;
    if (n !== 1) throw new Error(`${lang}: «${a.slice(0, 50)}» найдено ${n} раз`);
    s = s.replace(a, b);
  };
  // 1. Число и список городов.
  const i = s.indexOf(P1_START[lang]);
  const j = s.indexOf(P1_TAIL[lang], i);
  if (i < 0 || j < 0) throw new Error(`${lang}: нет первого абзаца`);
  s = s.slice(0, i) + `'${para1(lang)}` + s.slice(j);
  // 2. Зоны новых городов, 4. рыба.
  once(`${P2_END[lang]}',`, `${P2_END[lang]} ${ZONES[lang]}',`);
  once(`${P4_END[lang]}',`, `${P4_END[lang]} ${species(lang)}',`);
  // Слоты: морские города — все с темой «море».
  const seaList = [...OLD_SEA[lang], ...sea.map((id) => name(lang, id))].join(', ');
  if (SEA_SLOTS[lang]) once(SEA_SLOTS[lang], `(${seaList})`);
  else {
    const k = s.indexOf('ზღვისპირა ქალაქებში (');
    if (k < 0) throw new Error('ka: нет списка морских городов в слотах');
    const e = s.indexOf(')', k);
    s = s.slice(0, k) + `ზღვისპირა ქალაქებში (${seaList}` + s.slice(e);
  }
  // Таблицы «Сколько монет за какую рыбу»: новые города дописываем в заголовок своей таблицы.
  for (const [rows, fish] of [['BATUMI_ROWS', 'blacksea'], ['TBILISI_ROWS', 'tbilisi'], ['MOSCOW_ROWS', 'moscow'], ['SPB_ROWS', 'spb'], ['KRASNODAR_ROWS', 'krd'], ['BAKU_ROWS', 'caspian']]) {
    const r = s.indexOf(`rows: ${rows}`);
    const t = s.lastIndexOf("title: '", r);
    if (r < 0 || t < 0) throw new Error(`${lang}: нет таблицы ${rows}`);
    const end = s.indexOf("'", t + 8);
    s = s.slice(0, end) + ', ' + byFish(fish).map((id) => name(lang, id)).join(', ') + s.slice(end);
  }
  fs.writeFileSync(file, s);
  console.log(lang, 'ok');
}
