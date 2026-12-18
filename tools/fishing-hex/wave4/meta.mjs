// Волна 4: всё, что приложению нужно знать о городе (названия, страна, рыба, центр карты).
// wave4/gen_web.mjs пишет из этого web/lib/data/citiesW4.ts и web/lib/i18n/w4.{ru,en,ka}.ts.
//
// fish: набор рыбы — 'moscow' (хищные/мирные), 'krd' (московский + кубанские *_krd: сазан, чехонь, тарань, рыбец, шемая — бассейн Дона),
//       'spb' (московский + Балтика *_spb), 'blacksea' (морские/пресные, как Сочи), 'tbilisi' (пресные),
//       'caspian' (как Баку)
// ru/ka: [название, где («в …» без «в»), чего (родительный)], en: название; b: подпись зоны (ru, en, ka)
import { META23 } from './meta23.mjs';
import { META6 } from '../wave6/w6.mjs';
import { META7 } from '../wave7/w7.mjs';

export const META = {
  crimea: {
    country: 'crimea', // нейтрально: отдельная строка без флага, не в России (12.12.2026)
    tz: 'Europe/Simferopol', theme: 'sea', fish: 'blacksea',
    center: [44.617, 33.524], sea: [44.55, 33.4], note: 'Sevastopol, Artillery Bay',
    ru: ['Крым', 'Крыму', 'Крыма'], en: 'Crimea', ka: ['ყირიმი', 'ყირიმში', 'ყირიმის'],
    b: ['Море, реки и водохранилища Крыма', 'The sea, rivers and reservoirs of Crimea', 'ყირიმის ზღვა, მდინარეები და წყალსაცავები'],
  },
  novoross: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'sea', fish: 'blacksea',
    center: [44.719, 37.792], sea: [44.65, 37.85], note: 'Tsemes Bay embankment',
    ru: ['Новороссийск/Геленджик', 'Новороссийске/Геленджике', 'Новороссийска/Геленджика'], en: 'Novorossiysk/Gelendzhik',
    ka: ['ნოვოროსიისკი/გელენჯიკი', 'ნოვოროსიისკში/გელენჯიკში', 'ნოვოროსიისკის/გელენჯიკის'],
    b: ['Море, реки и озёра Новороссийска и Геленджика', 'The sea, rivers and lakes of Novorossiysk and Gelendzhik', 'ნოვოროსიისკისა და გელენჯიკის ზღვა, მდინარეები და ტბები'],
  },
  rostov: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'krd',
    center: [47.216, 39.712], sea: null, note: 'Don embankment',
    ru: ['Ростов-на-Дону', 'Ростове-на-Дону', 'Ростова-на-Дону'], en: 'Rostov-on-Don', ka: ['როსტოვი დონზე', 'როსტოვში დონზე', 'როსტოვის დონზე'],
    b: ['Дон, Аксай и озёра Ростова-на-Дону и окрестностей', 'The Don, the Aksay and the lakes of Rostov-on-Don and around', 'დონი, აქსაი და როსტოვისა და შემოგარენის ტბები'],
  },
  stavropol: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [45.045, 41.955], sea: null, note: 'Komsomolsky pond',
    ru: ['Ставрополь', 'Ставрополе', 'Ставрополя'], en: 'Stavropol', ka: ['სტავროპოლი', 'სტავროპოლში', 'სტავროპოლის'],
    b: ['Реки, озёра и пруды Ставрополя и окрестностей', 'The rivers, lakes and ponds of Stavropol and around', 'სტავროპოლისა და შემოგარენის მდინარეები, ტბები და გუბურები'],
  },
  makhachkala: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'sea', fish: 'caspian',
    center: [42.983, 47.52], sea: [42.95, 47.65], note: 'Caspian embankment',
    ru: ['Махачкала', 'Махачкале', 'Махачкалы'], en: 'Makhachkala', ka: ['მახაჩკალა', 'მახაჩკალაში', 'მახაჩკალის'],
    b: ['Каспий, реки и озёра Махачкалы и окрестностей', 'The Caspian, rivers and lakes of Makhachkala and around', 'კასპია, მახაჩკალისა და შემოგარენის მდინარეები და ტბები'],
  },
  astrakhan: {
    country: 'ru', tz: 'Europe/Astrakhan', theme: 'fresh', fish: 'moscow',
    center: [46.349, 48.032], sea: null, note: 'Volga by the kremlin',
    ru: ['Астрахань', 'Астрахани', 'Астрахани'], en: 'Astrakhan', ka: ['ასტრახანი', 'ასტრახანში', 'ასტრახანის'],
    b: ['Волга, протоки дельты и озёра Астрахани и окрестностей', 'The Volga, its delta channels and the lakes of Astrakhan and around', 'ვოლგა, დელტის ტოტები და ასტრახანისა და შემოგარენის ტბები'],
  },
  volgograd: {
    country: 'ru', tz: 'Europe/Volgograd', theme: 'fresh', fish: 'moscow',
    center: [48.708, 44.531], sea: null, note: 'Volga embankment',
    ru: ['Волгоград', 'Волгограде', 'Волгограда'], en: 'Volgograd', ka: ['ვოლგოგრადი', 'ვოლგოგრადში', 'ვოლგოგრადის'],
    b: ['Волга, Ахтуба и озёра Волгограда и окрестностей', 'The Volga, the Akhtuba and the lakes of Volgograd and around', 'ვოლგა, ახტუბა და ვოლგოგრადისა და შემოგარენის ტბები'],
  },
  saratov: {
    country: 'ru', tz: 'Europe/Saratov', theme: 'fresh', fish: 'moscow',
    center: [51.531, 46.05], sea: null, note: 'Volga embankment',
    ru: ['Саратов', 'Саратове', 'Саратова'], en: 'Saratov', ka: ['სარატოვი', 'სარატოვში', 'სარატოვის'],
    b: ['Волга и озёра Саратова и окрестностей', 'The Volga and the lakes of Saratov and around', 'ვოლგა და სარატოვისა და შემოგარენის ტბები'],
  },
  samara: {
    country: 'ru', tz: 'Europe/Samara', theme: 'fresh', fish: 'moscow',
    center: [53.196, 50.097], sea: null, note: 'Volga embankment',
    ru: ['Самара/Тольятти', 'Самаре/Тольятти', 'Самары/Тольятти'], en: 'Samara/Tolyatti', ka: ['სამარა/ტოლიატი', 'სამარაში/ტოლიატიში', 'სამარის/ტოლიატის'],
    b: ['Волга, Жигулёвское море и озёра Самары и Тольятти', 'The Volga, the Zhiguli Sea and the lakes of Samara and Tolyatti', 'ვოლგა, ჟიგულის ზღვა და სამარისა და ტოლიატის ტბები'],
  },
  ulyanovsk: {
    country: 'ru', tz: 'Europe/Ulyanovsk', theme: 'fresh', fish: 'moscow',
    center: [54.318, 48.415], sea: null, note: 'Volga',
    ru: ['Ульяновск', 'Ульяновске', 'Ульяновска'], en: 'Ulyanovsk', ka: ['ულიანოვსკი', 'ულიანოვსკში', 'ულიანოვსკის'],
    b: ['Волга, Свияга и озёра Ульяновска и окрестностей', 'The Volga, the Sviyaga and the lakes of Ulyanovsk and around', 'ვოლგა, სვიაგა და ულიანოვსკისა და შემოგარენის ტბები'],
  },
  cheboksary: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [56.145, 47.25], sea: null, note: 'Cheboksary Bay',
    ru: ['Чебоксары', 'Чебоксарах', 'Чебоксар'], en: 'Cheboksary', ka: ['ჩებოქსარი', 'ჩებოქსარში', 'ჩებოქსარის'],
    b: ['Волга, Чебоксарский залив и озёра Чебоксар и окрестностей', 'The Volga, Cheboksary Bay and the lakes of Cheboksary and around', 'ვოლგა, ჩებოქსარის ყურე და ჩებოქსარისა და შემოგარენის ტბები'],
  },
  voronezh: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [51.672, 39.222], sea: null, note: 'Voronezh reservoir',
    ru: ['Воронеж', 'Воронеже', 'Воронежа'], en: 'Voronezh', ka: ['ვორონეჟი', 'ვორონეჟში', 'ვორონეჟის'],
    b: ['Воронежское водохранилище, Дон и озёра Воронежа и окрестностей', 'The Voronezh reservoir, the Don and the lakes of Voronezh and around', 'ვორონეჟის წყალსაცავი, დონი და ვორონეჟისა და შემოგარენის ტბები'],
  },
  ufa: {
    country: 'ru', tz: 'Asia/Yekaterinburg', theme: 'fresh', fish: 'moscow',
    center: [54.722, 55.938], sea: null, note: 'Belaya river',
    ru: ['Уфа', 'Уфе', 'Уфы'], en: 'Ufa', ka: ['უფა', 'უფაში', 'უფის'],
    b: ['Белая, Уфа, Дёма и озёра Уфы и окрестностей', 'The Belaya, the Ufa, the Dyoma and the lakes of Ufa and around', 'ბელაია, უფა, დიომა და უფისა და შემოგარენის ტბები'],
  },
  perm: {
    country: 'ru', tz: 'Asia/Yekaterinburg', theme: 'fresh', fish: 'moscow',
    center: [58.016, 56.245], sea: null, note: 'Kama embankment',
    ru: ['Пермь', 'Перми', 'Перми'], en: 'Perm', ka: ['პერმი', 'პერმში', 'პერმის'],
    b: ['Кама, Чусовая и озёра Перми и окрестностей', 'The Kama, the Chusovaya and the lakes of Perm and around', 'კამა, ჩუსოვაია და პერმისა და შემოგარენის ტბები'],
  },
  ekb: {
    country: 'ru', tz: 'Asia/Yekaterinburg', theme: 'fresh', fish: 'moscow',
    center: [56.838, 60.603], sea: null, note: 'City pond on the Iset',
    ru: ['Екатеринбург', 'Екатеринбурге', 'Екатеринбурга'], en: 'Yekaterinburg', ka: ['ეკატერინბურგი', 'ეკატერინბურგში', 'ეკატერინბურგის'],
    b: ['Исеть, городские пруды и озёра Екатеринбурга и окрестностей', 'The Iset, the city ponds and the lakes of Yekaterinburg and around', 'ისეტი, ქალაქის გუბურები და ეკატერინბურგისა და შემოგარენის ტბები'],
  },
  chelyabinsk: {
    country: 'ru', tz: 'Asia/Yekaterinburg', theme: 'fresh', fish: 'moscow',
    center: [55.166, 61.4], sea: null, note: 'Miass river',
    ru: ['Челябинск', 'Челябинске', 'Челябинска'], en: 'Chelyabinsk', ka: ['ჩელიაბინსკი', 'ჩელიაბინსკში', 'ჩელიაბინსკის'],
    b: ['Миасс, Шершнёвское водохранилище и озёра Челябинска и окрестностей', 'The Miass, the Shershni reservoir and the lakes of Chelyabinsk and around', 'მიასი, შერშნის წყალსაცავი და ჩელიაბინსკისა და შემოგარენის ტბები'],
  },
  tyumen: {
    country: 'ru', tz: 'Asia/Yekaterinburg', theme: 'fresh', fish: 'moscow',
    center: [57.155, 65.535], sea: null, note: 'Tura embankment',
    ru: ['Тюмень', 'Тюмени', 'Тюмени'], en: 'Tyumen', ka: ['ტიუმენი', 'ტიუმენში', 'ტიუმენის'],
    b: ['Тура, Пышма и озёра Тюмени и окрестностей', 'The Tura, the Pyshma and the lakes of Tyumen and around', 'ტურა, პიშმა და ტიუმენისა და შემოგარენის ტბები'],
  },
  petrozavodsk: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [61.789, 34.39], sea: null, note: 'Onega embankment',
    ru: ['Петрозаводск', 'Петрозаводске', 'Петрозаводска'], en: 'Petrozavodsk', ka: ['პეტროზავოდსკი', 'პეტროზავოდსკში', 'პეტროზავოდსკის'],
    b: ['Онежское озеро, реки и озёра Петрозаводска и окрестностей', 'Lake Onega, the rivers and lakes of Petrozavodsk and around', 'ონეგის ტბა, პეტროზავოდსკისა და შემოგარენის მდინარეები და ტბები'],
  },
  kaliningrad: {
    country: 'ru', tz: 'Europe/Kaliningrad', theme: 'fresh', fish: 'spb',
    center: [54.706, 20.512], sea: [54.95, 20.2], note: 'Pregolya by the cathedral',
    ru: ['Калининград', 'Калининграде', 'Калининграда'], en: 'Kaliningrad', ka: ['კალინინგრადი', 'კალინინგრადში', 'კალინინგრადის'],
    b: ['Балтика, заливы, Преголя и озёра Калининграда и окрестностей', 'The Baltic, the lagoons, the Pregolya and the lakes of Kaliningrad and around', 'ბალტიკა, ყურეები, პრეგოლია და კალინინგრადისა და შემოგარენის ტბები'],
  },
  kutaisi: {
    country: 'ge', tz: 'Asia/Tbilisi', theme: 'fresh', fish: 'tbilisi',
    center: [42.271, 42.704], sea: null, note: 'Rioni in the centre',
    ru: ['Кутаиси', 'Кутаиси', 'Кутаиси'], en: 'Kutaisi', ka: ['ქუთაისი', 'ქუთაისში', 'ქუთაისის'],
    b: ['Риони, Цхалцитела и озёра Кутаиси и окрестностей', 'The Rioni, the Tskaltsitela and the lakes of Kutaisi and around', 'რიონი, წყალწითელა და ქუთაისისა და შემოგარენის ტბები'],
  },
  ...META23,
  // Волна 5 (14.12.2026): города вокруг Москвы.
  tula: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [54.197, 37.62], sea: null, note: 'Upa by the kremlin',
    ru: ['Тула', 'Туле', 'Тулы'], en: 'Tula', ka: ['ტულა', 'ტულაში', 'ტულის'],
    b: ['Упа, Воронка и озёра Тулы и окрестностей', 'The Upa, the Voronka and the lakes of Tula and around', 'ტულისა და შემოგარენის უპა, ვორონკა და ტბები'],
  },
  kaluga: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [54.507, 36.255], sea: null, note: 'Oka embankment',
    ru: ['Калуга', 'Калуге', 'Калуги'], en: 'Kaluga', ka: ['კალუგა', 'კალუგაში', 'კალუგის'],
    b: ['Ока, Угра и озёра Калуги и окрестностей', 'The Oka, the Ugra and the lakes of Kaluga and around', 'კალუგისა და შემოგარენის ოკა, უგრა და ტბები'],
  },
  tver: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [56.862, 35.905], sea: null, note: 'Volga embankment',
    ru: ['Тверь', 'Твери', 'Твери'], en: 'Tver', ka: ['ტვერი', 'ტვერში', 'ტვერის'],
    b: ['Волга, Тверца и озёра Твери и окрестностей', 'The Volga, the Tvertsa and the lakes of Tver and around', 'ტვერისა და შემოგარენის ვოლგა, ტვერცა და ტბები'],
  },
  yaroslavl: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [57.621, 39.903], sea: null, note: 'Strelka, Volga and Kotorosl',
    ru: ['Ярославль', 'Ярославле', 'Ярославля'], en: 'Yaroslavl', ka: ['იაროსლავლი', 'იაროსლავლში', 'იაროსლავლის'],
    b: ['Волга, Которосль и озёра Ярославля и окрестностей', 'The Volga, the Kotorosl and the lakes of Yaroslavl and around', 'იაროსლავლისა და შემოგარენის ვოლგა, კოტოროსლი და ტბები'],
  },
  ivanovo: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [57.0, 40.975], sea: null, note: 'Uvod in the centre',
    ru: ['Иваново', 'Иванове', 'Иванова'], en: 'Ivanovo', ka: ['ივანოვო', 'ივანოვოში', 'ივანოვოს'],
    b: ['Уводь, Талка и озёра Иванова и окрестностей', 'The Uvod, the Talka and the lakes of Ivanovo and around', 'ივანოვოსა და შემოგარენის უვოდი, ტალკა და ტბები'],
  },
  vladimir: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [56.12, 40.41], sea: null, note: 'Klyazma',
    ru: ['Владимир', 'Владимире', 'Владимира'], en: 'Vladimir', ka: ['ვლადიმირი', 'ვლადიმირში', 'ვლადიმირის'],
    b: ['Клязьма, Нерль и озёра Владимира и окрестностей', 'The Klyazma, the Nerl and the lakes of Vladimir and around', 'ვლადიმირისა და შემოგარენის კლიაზმა, ნერლი და ტბები'],
  },
  ryazan: {
    country: 'ru', tz: 'Europe/Moscow', theme: 'fresh', fish: 'moscow',
    center: [54.637, 39.75], sea: null, note: 'Trubezh by the kremlin',
    ru: ['Рязань', 'Рязани', 'Рязани'], en: 'Ryazan', ka: ['რიაზანი', 'რიაზანში', 'რიაზანის'],
    b: ['Ока, Трубеж и озёра Рязани и окрестностей', 'The Oka, the Trubezh and the lakes of Ryazan and around', 'რიაზანისა და შემოგარენის ოკა, ტრუბეჟი და ტბები'],
  },
  // Волна 6 (14.12.2026): 176 городов, данные в wave6/list.mjs.
  ...META6,
  ...META7, // волна 7
}
