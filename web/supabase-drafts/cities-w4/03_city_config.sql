-- Волна 4 (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (55).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и пресная вода: crimea, novoross, rostov, makhachkala, kaliningrad, aktau, atyrau, riga, klaipeda, tallinn, narva, budva, istanbul, antalya, larnaca, limassol.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('crimea', 'CR', 'Europe/Simferopol', 'sea', 'frame_katran', array['sea','river','lake'], 'Крыму'),
  ('novoross', 'CN', 'Europe/Moscow', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Новороссийске/Геленджике'),
  ('rostov', 'CD', 'Europe/Moscow', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ростове-на-Дону'),
  ('stavropol', 'CS', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Ставрополе'),
  ('makhachkala', 'CM', 'Europe/Moscow', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Махачкале'),
  ('astrakhan', 'CA', 'Europe/Astrakhan', 'fresh', 'frame_som', array['river','lake','pond'], 'Астрахани'),
  ('volgograd', 'CV', 'Europe/Volgograd', 'fresh', 'frame_som', array['river','lake','pond'], 'Волгограде'),
  ('saratov', 'CT', 'Europe/Saratov', 'fresh', 'frame_som', array['river','lake','pond'], 'Саратове'),
  ('samara', 'CY', 'Europe/Samara', 'fresh', 'frame_som', array['river','lake','pond'], 'Самаре/Тольятти'),
  ('ulyanovsk', 'CU', 'Europe/Ulyanovsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Ульяновске'),
  ('cheboksary', 'CC', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Чебоксарах'),
  ('voronezh', 'CW', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Воронеже'),
  ('ufa', 'DU', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Уфе'),
  ('perm', 'DP', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Перми'),
  ('ekb', 'DE', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Екатеринбурге'),
  ('chelyabinsk', 'DC', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Челябинске'),
  ('tyumen', 'DT', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Тюмени'),
  ('petrozavodsk', 'DK', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Петрозаводске'),
  ('kaliningrad', 'DB', 'Europe/Kaliningrad', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Калининграде'),
  ('kutaisi', 'FK', 'Asia/Tbilisi', 'fresh', 'frame_som', array['river','lake'], 'Кутаиси'),
  ('omsk', 'HO', 'Asia/Omsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Омске'),
  ('novosibirsk', 'HN', 'Asia/Novosibirsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Новосибирске'),
  ('krasnoyarsk', 'HK', 'Asia/Krasnoyarsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Красноярске'),
  ('irkutsk', 'HI', 'Asia/Irkutsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Иркутске/на Байкале'),
  ('ulaanbaatar', 'HU', 'Asia/Ulaanbaatar', 'fresh', 'frame_som', array['river','lake','pond'], 'Улан-Баторе'),
  ('almaty', 'JA', 'Asia/Almaty', 'fresh', 'frame_som', array['river','lake','pond'], 'Алматы'),
  ('astana', 'JN', 'Asia/Almaty', 'fresh', 'frame_som', array['river','lake','pond'], 'Астане'),
  ('pavlodar', 'JP', 'Asia/Almaty', 'fresh', 'frame_som', array['river','lake','pond'], 'Павлодаре'),
  ('ustkam', 'JU', 'Asia/Almaty', 'fresh', 'frame_som', array['river','lake','pond'], 'Усть-Каменогорске'),
  ('shymkent', 'JS', 'Asia/Almaty', 'fresh', 'frame_som', array['river','lake','pond'], 'Шымкенте'),
  ('aktau', 'JK', 'Asia/Aqtau', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Актау'),
  ('atyrau', 'JT', 'Asia/Atyrau', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Атырау'),
  ('bishkek', 'LB', 'Asia/Bishkek', 'fresh', 'frame_som', array['river','lake','pond'], 'Бишкеке'),
  ('issykkul', 'LI', 'Asia/Bishkek', 'fresh', 'frame_som', array['river','lake'], 'Иссык-Куле'),
  ('tashkent', 'LT', 'Asia/Tashkent', 'fresh', 'frame_som', array['river','lake','pond'], 'Ташкенте'),
  ('samarkand', 'LS', 'Asia/Samarkand', 'fresh', 'frame_som', array['river','lake','pond'], 'Самарканде'),
  ('dushanbe', 'LD', 'Asia/Dushanbe', 'fresh', 'frame_som', array['river','lake','pond'], 'Душанбе'),
  ('ashgabat', 'LA', 'Asia/Ashgabat', 'fresh', 'frame_som', array['river','lake','pond'], 'Ашхабаде'),
  ('minsk', 'WM', 'Europe/Minsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Минске'),
  ('gomel', 'WG', 'Europe/Minsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Гомеле'),
  ('brest', 'WB', 'Europe/Minsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Бресте'),
  ('chisinau', 'WC', 'Europe/Chisinau', 'fresh', 'frame_som', array['river','lake','pond'], 'Кишинёве'),
  ('lviv', 'WL', 'Europe/Kyiv', 'fresh', 'frame_som', array['river','lake','pond'], 'Львове'),
  ('dnipro', 'WD', 'Europe/Kyiv', 'fresh', 'frame_som', array['river','lake','pond'], 'Днепре'),
  ('kharkiv', 'WK', 'Europe/Kyiv', 'fresh', 'frame_som', array['river','lake','pond'], 'Харькове'),
  ('riga', 'XR', 'Europe/Riga', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Риге/Юрмале'),
  ('klaipeda', 'XK', 'Europe/Vilnius', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Клайпеде'),
  ('tallinn', 'XT', 'Europe/Tallinn', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Таллине'),
  ('narva', 'XN', 'Europe/Tallinn', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Нарве'),
  ('belgrade', 'ZB', 'Europe/Belgrade', 'fresh', 'frame_som', array['river','lake','pond'], 'Белграде'),
  ('budva', 'ZM', 'Europe/Podgorica', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Будве/Баре'),
  ('istanbul', 'ZI', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Стамбуле'),
  ('antalya', 'ZA', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Анталье'),
  ('larnaca', 'ZL', 'Asia/Nicosia', 'sea', 'frame_katran', array['sea','lake','pond'], 'Ларнаке'),
  ('limassol', 'ZP', 'Asia/Nicosia', 'sea', 'frame_katran', array['sea','river','lake'], 'Лимасоле/Пафосе')
on conflict (id) do nothing;

insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order)
select c.id || '_' || s.city, c.tier, c.name, c.description, c.metric, c.target, c.params, c.coin_reward, s.city, c.sort_order
from public.challenges c, unnest(array['crimea', 'novoross', 'rostov', 'makhachkala', 'kaliningrad', 'aktau', 'atyrau', 'riga', 'klaipeda', 'tallinn', 'narva', 'budva', 'istanbul', 'antalya', 'larnaca', 'limassol']) as s(city)
where c.id = 'dvustihiynik'
on conflict (id) do nothing;
