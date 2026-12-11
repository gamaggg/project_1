// Волна 4, части 2 и 3: то же, что meta.mjs (см. там поля). Подпись зоны b собирается из списка вод:
// w = [ru «Иртыш и озёра», en «The Irtysh and the lakes», ka «ირტიში და ტბები»] → «… Омска и окрестностей».
const C = (country, tz, theme, fish, center, sea, ru, en, ka, w, near = true) => ({
  country, tz, theme, fish, center, sea, note: '', ru, en, ka,
  b: [
    `${w[0]} ${ru[2]}${near ? ' и окрестностей' : ''}`,
    `${w[1]} of ${en}${near ? ' and around' : ''}`,
    `${ka[2]}${near ? 'ა და შემოგარენის' : ''} ${w[2]}`,
  ],
});
const RL = ['Реки и озёра', 'The rivers and lakes', 'მდინარეები და ტბები'];
const SRL = ['Море, реки и озёра', 'The sea, rivers and lakes', 'ზღვა, მდინარეები და ტბები'];
export const META23 = {
  // Часть 2
  omsk: C('ru', 'Asia/Omsk', 'fresh', 'moscow', [54.985, 73.37], null, ['Омск', 'Омске', 'Омска'], 'Omsk', ['ომსკი', 'ომსკში', 'ომსკის'], ['Иртыш, Омь и озёра', 'The Irtysh, the Om and the lakes', 'ირტიში, ომი და ტბები']),
  novosibirsk: C('ru', 'Asia/Novosibirsk', 'fresh', 'moscow', [55.015, 82.925], null, ['Новосибирск', 'Новосибирске', 'Новосибирска'], 'Novosibirsk', ['ნოვოსიბირსკი', 'ნოვოსიბირსკში', 'ნოვოსიბირსკის'], ['Обь, Обское море и озёра', 'The Ob, the Ob Sea and the lakes', 'ობი, ობის ზღვა და ტბები']),
  krasnoyarsk: C('ru', 'Asia/Krasnoyarsk', 'fresh', 'moscow', [56.01, 92.87], null, ['Красноярск', 'Красноярске', 'Красноярска'], 'Krasnoyarsk', ['კრასნოიარსკი', 'კრასნოიარსკში', 'კრასნოიარსკის'], ['Енисей, Мана и озёра', 'The Yenisei, the Mana and the lakes', 'ენისეი, მანა და ტბები']),
  irkutsk: C('ru', 'Asia/Irkutsk', 'fresh', 'moscow', [52.28, 104.28], null, ['Иркутск/Байкал', 'Иркутске/на Байкале', 'Иркутска и Байкала'], 'Irkutsk/Baikal', ['ირკუტსკი/ბაიკალი', 'ირკუტსკში/ბაიკალზე', 'ირკუტსკისა და ბაიკალის'], ['Ангара, Иркутское водохранилище и Байкал у Листвянки', 'The Angara, the Irkutsk reservoir and Baikal by Listvyanka', 'ანგარა, ირკუტსკის წყალსაცავი და ბაიკალი ლისტვიანკასთან'], false),
  ulaanbaatar: C('mn', 'Asia/Ulaanbaatar', 'fresh', 'moscow', [47.885, 106.915], null, ['Улан-Батор', 'Улан-Баторе', 'Улан-Батора'], 'Ulaanbaatar', ['ულან-ბატორი', 'ულან-ბატორში', 'ულან-ბატორის'], ['Туул, Тэрэлж и озёра', 'The Tuul, the Terelj and the lakes', 'ტუული, ტერელჯი და ტბები']),
  almaty: C('kz', 'Asia/Almaty', 'fresh', 'tbilisi', [43.235, 76.875], null, ['Алматы', 'Алматы', 'Алматы'], 'Almaty', ['ალმათი', 'ალმათიში', 'ალმათის'], RL),
  astana: C('kz', 'Asia/Almaty', 'fresh', 'moscow', [51.16, 71.43], null, ['Астана', 'Астане', 'Астаны'], 'Astana', ['ასტანა', 'ასტანაში', 'ასტანის'], ['Ишим и озёра', 'The Ishim and the lakes', 'იშიმი და ტბები']),
  pavlodar: C('kz', 'Asia/Almaty', 'fresh', 'moscow', [52.29, 76.96], null, ['Павлодар', 'Павлодаре', 'Павлодара'], 'Pavlodar', ['პავლოდარი', 'პავლოდარში', 'პავლოდარის'], ['Иртыш, протоки и озёра', 'The Irtysh, its channels and the lakes', 'ირტიში, ტოტები და ტბები']),
  ustkam: C('kz', 'Asia/Almaty', 'fresh', 'moscow', [49.95, 82.61], null, ['Усть-Каменогорск', 'Усть-Каменогорске', 'Усть-Каменогорска'], 'Oskemen', ['უსტ-კამენოგორსკი', 'უსტ-კამენოგორსკში', 'უსტ-კამენოგორსკის'], ['Иртыш, Ульба и водохранилища', 'The Irtysh, the Ulba and the reservoirs', 'ირტიში, ულბა და წყალსაცავები']),
  shymkent: C('kz', 'Asia/Almaty', 'fresh', 'tbilisi', [42.315, 69.59], null, ['Шымкент', 'Шымкенте', 'Шымкента'], 'Shymkent', ['შიმკენტი', 'შიმკენტში', 'შიმკენტის'], RL),
  aktau: C('kz', 'Asia/Aqtau', 'sea', 'caspian', [43.65, 51.15], [43.6, 51.05], ['Актау', 'Актау', 'Актау'], 'Aktau', ['აქტაუ', 'აქტაუში', 'აქტაუს'], ['Каспий у Актау', 'The Caspian by Aktau', 'კასპია აქტაუსთან'], false),
  atyrau: C('kz', 'Asia/Atyrau', 'fresh', 'moscow', [47.11, 51.9], null, ['Атырау', 'Атырау', 'Атырау'], 'Atyrau', ['ატირაუ', 'ატირაუში', 'ატირაუს'], ['Урал, протоки, озёра и Каспий', 'The Ural, its channels, the lakes and the Caspian', 'ურალი, ტოტები, ტბები და კასპია']),
  bishkek: C('kg', 'Asia/Bishkek', 'fresh', 'tbilisi', [42.87, 74.6], null, ['Бишкек', 'Бишкеке', 'Бишкека'], 'Bishkek', ['ბიშკეკი', 'ბიშკეკში', 'ბიშკეკის'], RL),
  issykkul: C('kg', 'Asia/Bishkek', 'fresh', 'tbilisi', [42.645, 77.08], null, ['Иссык-Куль', 'Иссык-Куле', 'Иссык-Куля'], 'Issyk-Kul', ['ისიკ-კული', 'ისიკ-კულზე', 'ისიკ-კულის'], ['Берег озера и реки', 'The lake shore and the rivers', 'ტბის სანაპირო და მდინარეები'], false),
  tashkent: C('uz', 'Asia/Tashkent', 'fresh', 'tbilisi', [41.31, 69.28], null, ['Ташкент', 'Ташкенте', 'Ташкента'], 'Tashkent', ['ტაშკენტი', 'ტაშკენტში', 'ტაშკენტის'], ['Чирчик, каналы и озёра', 'The Chirchiq, the canals and the lakes', 'ჩირჩიკი, არხები და ტბები']),
  samarkand: C('uz', 'Asia/Samarkand', 'fresh', 'tbilisi', [39.65, 66.96], null, ['Самарканд', 'Самарканде', 'Самарканда'], 'Samarkand', ['სამარყანდი', 'სამარყანდში', 'სამარყანდის'], ['Зеравшан, каналы и озёра', 'The Zeravshan, the canals and the lakes', 'ზერავშანი, არხები და ტბები']),
  dushanbe: C('tj', 'Asia/Dushanbe', 'fresh', 'tbilisi', [38.57, 68.77], null, ['Душанбе', 'Душанбе', 'Душанбе'], 'Dushanbe', ['დუშანბე', 'დუშანბეში', 'დუშანბეს'], ['Варзоб, Кафирниган и озёра', 'The Varzob, the Kofarnihon and the lakes', 'ვარზობი, კაფირნიგანი და ტბები']),
  ashgabat: C('tm', 'Asia/Ashgabat', 'fresh', 'tbilisi', [37.95, 58.38], null, ['Ашхабад', 'Ашхабаде', 'Ашхабада'], 'Ashgabat', ['აშხაბადი', 'აშხაბადში', 'აშხაბადის'], ['Каракумский канал и озёра', 'The Karakum Canal and the lakes', 'ყარაყუმის არხი და ტბები']),
  // Часть 3
  minsk: C('by', 'Europe/Minsk', 'fresh', 'moscow', [53.905, 27.555], null, ['Минск', 'Минске', 'Минска'], 'Minsk', ['მინსკი', 'მინსკში', 'მინსკის'], ['Свислочь, водохранилища и озёра', 'The Svislach, the reservoirs and the lakes', 'სვისლოჩი, წყალსაცავები და ტბები']),
  gomel: C('by', 'Europe/Minsk', 'fresh', 'moscow', [52.425, 31.02], null, ['Гомель', 'Гомеле', 'Гомеля'], 'Gomel', ['გომელი', 'გომელში', 'გომელის'], ['Сож и озёра', 'The Sozh and the lakes', 'სოჟი და ტბები']),
  brest: C('by', 'Europe/Minsk', 'fresh', 'moscow', [52.08, 23.65], null, ['Брест', 'Бресте', 'Бреста'], 'Brest', ['ბრესტი', 'ბრესტში', 'ბრესტის'], ['Буг, Мухавец и озёра', 'The Bug, the Mukhavets and the lakes', 'ბუგი, მუხავეცი და ტბები']),
  chisinau: C('md', 'Europe/Chisinau', 'fresh', 'moscow', [47.03, 28.81], null, ['Кишинёв', 'Кишинёве', 'Кишинёва'], 'Chișinău', ['კიშინიოვი', 'კიშინიოვში', 'კიშინიოვის'], ['Бык, озёра и водохранилища', 'The Bîc, the lakes and the reservoirs', 'ბიკი, ტბები და წყალსაცავები']),
  lviv: C('ua', 'Europe/Kyiv', 'fresh', 'moscow', [49.83, 24.03], null, ['Львов', 'Львове', 'Львова'], 'Lviv', ['ლვოვი', 'ლვოვში', 'ლვოვის'], ['Реки, озёра и пруды', 'The rivers, lakes and ponds', 'მდინარეები, ტბები და გუბურები']),
  dnipro: C('ua', 'Europe/Kyiv', 'fresh', 'moscow', [48.47, 35.04], null, ['Днепр', 'Днепре', 'Днепра'], 'Dnipro', ['დნიპრო', 'დნიპროში', 'დნიპროს'], ['Днепр, Самара и озёра', 'The Dnipro, the Samara and the lakes', 'დნეპრი, სამარა და ტბები']),
  kharkiv: C('ua', 'Europe/Kyiv', 'fresh', 'moscow', [49.99, 36.23], null, ['Харьков', 'Харькове', 'Харькова'], 'Kharkiv', ['ხარკოვი', 'ხარკოვში', 'ხარკოვის'], ['Реки, водохранилища и озёра', 'The rivers, reservoirs and lakes', 'მდინარეები, წყალსაცავები და ტბები']),
  riga: C('lv', 'Europe/Riga', 'fresh', 'spb', [56.95, 24.1], [57.1, 23.9], ['Рига/Юрмала', 'Риге/Юрмале', 'Риги и Юрмалы'], 'Riga/Jūrmala', ['რიგა/იურმალა', 'რიგაში/იურმალაში', 'რიგისა და იურმალის'], ['Рижский залив, Даугава, Лиелупе и озёра', 'The Gulf of Riga, the Daugava, the Lielupe and the lakes', 'რიგის ყურე, დაუგავა, ლიელუპე და ტბები'], false),
  klaipeda: C('lt', 'Europe/Vilnius', 'fresh', 'spb', [55.71, 21.13], [55.72, 21.0], ['Клайпеда', 'Клайпеде', 'Клайпеды'], 'Klaipėda', ['კლაიპედა', 'კლაიპედაში', 'კლაიპედის'], ['Балтика, Куршский залив и реки', 'The Baltic, the Curonian Lagoon and the rivers', 'ბალტიკა, კურშის ყურე და მდინარეები']),
  tallinn: C('ee', 'Europe/Tallinn', 'fresh', 'spb', [59.44, 24.76], [59.5, 24.75], ['Таллин', 'Таллине', 'Таллина'], 'Tallinn', ['ტალინი', 'ტალინში', 'ტალინის'], ['Финский залив, реки и озёра', 'The Gulf of Finland, the rivers and lakes', 'ფინეთის ყურე, მდინარეები და ტბები']),
  narva: C('ee', 'Europe/Tallinn', 'fresh', 'spb', [59.375, 28.2], [59.5, 27.95], ['Нарва', 'Нарве', 'Нарвы'], 'Narva', ['ნარვა', 'ნარვაში', 'ნარვის'], ['Нарва, водохранилище и залив', 'The Narva, the reservoir and the gulf', 'ნარვა, წყალსაცავი და ყურე']),
  belgrade: C('rs', 'Europe/Belgrade', 'fresh', 'moscow', [44.82, 20.45], null, ['Белград', 'Белграде', 'Белграда'], 'Belgrade', ['ბელგრადი', 'ბელგრადში', 'ბელგრადის'], ['Дунай, Сава и озёра', 'The Danube, the Sava and the lakes', 'დუნაი, სავა და ტბები']),
  budva: C('me', 'Europe/Podgorica', 'sea', 'blacksea', [42.28, 18.84], [42.25, 18.85], ['Будва/Бар', 'Будве/Баре', 'Будвы и Бара'], 'Budva/Bar', ['ბუდვა/ბარი', 'ბუდვაში/ბარში', 'ბუდვისა და ბარის'], ['Адриатика и реки побережья', 'The Adriatic and the coast’s rivers', 'ადრიატიკა და სანაპიროს მდინარეები'], false),
  istanbul: C('tr', 'Europe/Istanbul', 'sea', 'blacksea', [41.02, 28.98], [40.95, 28.95], ['Стамбул', 'Стамбуле', 'Стамбула'], 'Istanbul', ['სტამბოლი', 'სტამბოლში', 'სტამბოლის'], ['Босфор, Мраморное море и озёра', 'The Bosphorus, the Sea of Marmara and the lakes', 'ბოსფორი, მარმარილოს ზღვა და ტბები']),
  antalya: C('tr', 'Europe/Istanbul', 'sea', 'blacksea', [36.885, 30.7], [36.83, 30.7], ['Анталья', 'Анталье', 'Антальи'], 'Antalya', ['ანტალია', 'ანტალიაში', 'ანტალიის'], SRL),
  larnaca: C('cy', 'Asia/Nicosia', 'sea', 'blacksea', [34.91, 33.64], [34.88, 33.66], ['Ларнака', 'Ларнаке', 'Ларнаки'], 'Larnaca', ['ლარნაკა', 'ლარნაკაში', 'ლარნაკის'], ['Море и водохранилища', 'The sea and the reservoirs', 'ზღვა და წყალსაცავები']),
  limassol: C('cy', 'Asia/Nicosia', 'sea', 'blacksea', [34.67, 33.04], [34.63, 33.05], ['Лимасол/Пафос', 'Лимасоле/Пафосе', 'Лимасола и Пафоса'], 'Limassol/Paphos', ['ლიმასოლი/პაფოსი', 'ლიმასოლში/პაფოსში', 'ლიმასოლისა და პაფოსის'], ['Море и водохранилища', 'The sea and the reservoirs', 'ზღვა და წყალსაცავები'], false),
};
