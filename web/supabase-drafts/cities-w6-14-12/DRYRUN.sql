-- Пробный прогон волн 5 и 6 (сгенерировано 14.12.2026): настройки 7 + 184 городов, сектора Читы (w6; Иваново из w5 тем же генератором),
-- проверки, замер карты Москвы до/после, размер строки без контура; в конце откат исключением.

create temp table _dry_t(k text, ms numeric) on commit drop;
do $t$
declare i int; t0 timestamptz; best numeric := 1e9; n int;
begin
  for i in 1..5 loop
    t0 := clock_timestamp();
    select count(*) into n from (select id from public.territories_with_stats where id >= 'M' and id < 'N'
      and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or legend_id is not null or capturer_id is not null) order by id) x;
    best := least(best, extract(epoch from clock_timestamp() - t0) * 1000);
  end loop;
  insert into _dry_t values ('before', round(best, 1));
end $t$;

-- Новые города (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (7).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и пресная вода: нет.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('tula', 'DL', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Туле'),
  ('kaluga', 'DG', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Калуге'),
  ('tver', 'DV', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Твери'),
  ('yaroslavl', 'DY', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Ярославле'),
  ('ivanovo', 'DI', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Иванове'),
  ('vladimir', 'DW', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Владимире'),
  ('ryazan', 'DR', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Рязани')
on conflict (id) do nothing;
-- Новые города (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (184).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и пресная вода: kamchatka, magadan, sakhalin, murmansk, arkhangelsk, lankaran, durres, sarande, vlore, danang, nhatrang, phuquoc, kiel, rostock, corfu, thessaloniki, athens, patras, heraklion, copenhagen, aarhus, bilbao, barcelona, valencia, alicante, malaga, palma, genoa, venice, rome, naples, catania, palermo, cagliari, rimini, sihanoukville, beirut, penang, langkawi, amsterdam, rotterdam, oslo, trondheim, bergen, stavanger, bodo, tromso, gdansk, szczecin, faro, lisbon, porto, constanta, singapore, piran, pattaya, bangkok, samui, phuket, krabi, trabzon, samsun, sinop, izmir, bodrum, fethiye, alanya, mersin, hopa, rize, ordu, kemer, finike, demre, kas, marmaris, oulu, turku, helsinki, nice, dubrovnik, split, zadar, rijeka, pula, ulcinj, stockholm, malmo, gothenburg.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('kamchatka', 'IA', 'Asia/Kamchatka', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Петропавловске-Камчатском'),
  ('magadan', 'IB', 'Asia/Magadan', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Магадане'),
  ('yakutsk', 'IC', 'Asia/Yakutsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Якутске'),
  ('khabarovsk', 'ID', 'Asia/Vladivostok', 'fresh', 'frame_som', array['river','lake','pond'], 'Хабаровске'),
  ('sakhalin', 'IE', 'Asia/Sakhalin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Южно-Сахалинске'),
  ('murmansk', 'IF', 'Europe/Moscow', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Мурманске'),
  ('arkhangelsk', 'IG', 'Europe/Moscow', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Архангельске'),
  ('blagoveshchensk', 'IH', 'Asia/Yakutsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Благовещенске'),
  ('chita', 'II', 'Asia/Chita', 'fresh', 'frame_som', array['river','lake','pond'], 'Чите'),
  ('ulanude', 'IJ', 'Asia/Irkutsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Улан-Удэ'),
  ('tomsk', 'IK', 'Asia/Tomsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Томске'),
  ('barnaul', 'IL', 'Asia/Barnaul', 'fresh', 'frame_som', array['river','lake','pond'], 'Барнауле'),
  ('novokuznetsk', 'IM', 'Asia/Novokuznetsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Новокузнецке'),
  ('surgut', 'IN', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Сургуте'),
  ('nizhnevartovsk', 'IO', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Нижневартовске'),
  ('khmansiysk', 'IP', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Ханты-Мансийске'),
  ('salekhard', 'IQ', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Салехарде'),
  ('orenburg', 'IR', 'Asia/Yekaterinburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Оренбурге'),
  ('chelny', 'IS', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Набережных Челнах'),
  ('kirov', 'IT', 'Europe/Kirov', 'fresh', 'frame_som', array['river','lake','pond'], 'Кирове'),
  ('syktyvkar', 'IU', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Сыктывкаре'),
  ('vologda', 'IV', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Вологде'),
  ('cherepovets', 'IW', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake'], 'Череповце'),
  ('rybinsk', 'IX', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Рыбинске'),
  ('kostroma', 'IY', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Костроме'),
  ('orel', 'LY', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Орле'),
  ('bryansk', 'HA', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Брянске'),
  ('kursk', 'HB', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Курске'),
  ('lipetsk', 'HC', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Липецке'),
  ('tambov', 'HD', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Тамбове'),
  ('penza', 'HE', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Пензе'),
  ('saransk', 'HF', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Саранске'),
  ('pyatigorsk', 'HG', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Пятигорске'),
  ('nalchik', 'HH', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Нальчике'),
  ('vladikavkaz', 'HJ', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Владикавказе'),
  ('grozny', 'HL', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Грозном'),
  ('vienna', 'HM', 'Europe/Vienna', 'fresh', 'frame_som', array['river','lake','pond'], 'Вене'),
  ('salzburg', 'HP', 'Europe/Vienna', 'fresh', 'frame_som', array['river','lake','pond'], 'Зальцбурге'),
  ('innsbruck', 'HQ', 'Europe/Vienna', 'fresh', 'frame_som', array['river','lake','pond'], 'Инсбруке'),
  ('graz', 'HR', 'Europe/Vienna', 'fresh', 'frame_som', array['river','lake','pond'], 'Граце'),
  ('lankaran', 'HS', 'Asia/Baku', 'sea', 'frame_katran', array['sea','river','lake'], 'Ленкорани'),
  ('durres', 'HT', 'Europe/Tirane', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дурресе'),
  ('tirana', 'HV', 'Europe/Tirane', 'fresh', 'frame_som', array['river','lake','pond'], 'Тиране'),
  ('shkoder', 'HW', 'Europe/Tirane', 'fresh', 'frame_som', array['river','lake'], 'Шкодере'),
  ('sarande', 'HX', 'Europe/Tirane', 'sea', 'frame_katran', array['sea','river','lake'], 'Саранде'),
  ('vlore', 'HY', 'Europe/Tirane', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Влёре'),
  ('gyumri', 'DA', 'Asia/Yerevan', 'fresh', 'frame_som', array['river','lake'], 'Гюмри'),
  ('mogilev', 'FA', 'Europe/Minsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Могилёве'),
  ('vitebsk', 'FB', 'Europe/Minsk', 'fresh', 'frame_som', array['river','lake','pond'], 'Витебске'),
  ('brussels', 'FC', 'Europe/Brussels', 'fresh', 'frame_som', array['river','lake','pond'], 'Брюсселе'),
  ('plovdiv', 'FD', 'Europe/Sofia', 'fresh', 'frame_som', array['river','lake','pond'], 'Пловдиве'),
  ('sofia', 'FE', 'Europe/Sofia', 'fresh', 'frame_som', array['river','lake','pond'], 'Софии'),
  ('sarajevo', 'FF', 'Europe/Sarajevo', 'fresh', 'frame_som', array['river','lake','pond'], 'Сараеве'),
  ('budapest', 'FG', 'Europe/Budapest', 'fresh', 'frame_som', array['river','lake','pond'], 'Будапеште'),
  ('debrecen', 'FH', 'Europe/Budapest', 'fresh', 'frame_som', array['river','lake','pond'], 'Дебрецене'),
  ('szeged', 'FI', 'Europe/Budapest', 'fresh', 'frame_som', array['river','lake','pond'], 'Сегеде'),
  ('danang', 'FJ', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дананге'),
  ('hanoi', 'FL', 'Asia/Ho_Chi_Minh', 'fresh', 'frame_som', array['river','lake','pond'], 'Ханое'),
  ('nhatrang', 'FM', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Нячанге'),
  ('hcmc', 'FN', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['river','lake','pond'], 'Хошимине'),
  ('phuquoc', 'FO', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фукуоке'),
  ('berlin', 'FP', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Берлине'),
  ('cologne', 'FQ', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Кёльне'),
  ('dusseldorf', 'FR', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Дюссельдорфе'),
  ('frankfurt', 'FS', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Франкфурте-на-Майне'),
  ('stuttgart', 'FT', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Штутгарте'),
  ('munich', 'FU', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Мюнхене'),
  ('hamburg', 'FV', 'Europe/Berlin', 'fresh', 'frame_som', array['river','lake','pond'], 'Гамбурге'),
  ('kiel', 'FW', 'Europe/Berlin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Киле'),
  ('rostock', 'FX', 'Europe/Berlin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ростоке'),
  ('rhodes', 'FY', 'Europe/Athens', 'sea', 'frame_katran', array['sea'], 'Родосе'),
  ('corfu', 'DD', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Корфу'),
  ('thessaloniki', 'WA', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake'], 'Салониках'),
  ('athens', 'WE', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake'], 'Афинах'),
  ('patras', 'WF', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Патрах'),
  ('heraklion', 'WH', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake'], 'Ираклионе'),
  ('copenhagen', 'WI', 'Europe/Copenhagen', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Копенгагене'),
  ('aarhus', 'WJ', 'Europe/Copenhagen', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Орхусе'),
  ('bilbao', 'WN', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Бильбао'),
  ('barcelona', 'WO', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Барселоне'),
  ('valencia', 'WP', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Валенсии'),
  ('alicante', 'WQ', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Аликанте'),
  ('malaga', 'WR', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Малаге'),
  ('seville', 'WS', 'Europe/Madrid', 'fresh', 'frame_som', array['river','lake','pond'], 'Севилье'),
  ('madrid', 'WT', 'Europe/Madrid', 'fresh', 'frame_som', array['river','lake','pond'], 'Мадриде'),
  ('palma', 'WU', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','lake','pond'], 'Пальме-де-Майорке'),
  ('milan', 'WV', 'Europe/Rome', 'fresh', 'frame_som', array['river','lake','pond'], 'Милане'),
  ('turin', 'WW', 'Europe/Rome', 'fresh', 'frame_som', array['river','lake','pond'], 'Турине'),
  ('genoa', 'WX', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Генуе'),
  ('florence', 'WY', 'Europe/Rome', 'fresh', 'frame_som', array['river','lake','pond'], 'Флоренции'),
  ('venice', 'DF', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Венеции'),
  ('rome', 'XA', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Риме'),
  ('naples', 'XB', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Неаполе'),
  ('bari', 'XC', 'Europe/Rome', 'sea', 'frame_katran', array['sea'], 'Бари'),
  ('catania', 'XD', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Катании'),
  ('palermo', 'XE', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake'], 'Палермо'),
  ('cagliari', 'XF', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Кальяри'),
  ('rimini', 'XG', 'Europe/Rome', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Римини'),
  ('sihanoukville', 'XH', 'Asia/Phnom_Penh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сиануквиле'),
  ('osh', 'XI', 'Asia/Bishkek', 'fresh', 'frame_som', array['river','lake'], 'Оше'),
  ('daugavpils', 'XJ', 'Europe/Riga', 'fresh', 'frame_som', array['river','lake','pond'], 'Даугавпилсе'),
  ('beirut', 'XL', 'Asia/Beirut', 'sea', 'frame_katran', array['sea','river','lake'], 'Бейруте'),
  ('vilnius', 'XM', 'Europe/Vilnius', 'fresh', 'frame_som', array['river','lake','pond'], 'Вильнюсе'),
  ('kaunas', 'XO', 'Europe/Vilnius', 'fresh', 'frame_som', array['river','lake','pond'], 'Каунасе'),
  ('luxembourg', 'XP', 'Europe/Luxembourg', 'fresh', 'frame_som', array['river','lake','pond'], 'Люксембурге'),
  ('kualalumpur', 'XQ', 'Asia/Kuala_Lumpur', 'fresh', 'frame_som', array['river','lake','pond'], 'Куала-Лумпуре'),
  ('penang', 'XS', 'Asia/Kuala_Lumpur', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пенанге'),
  ('langkawi', 'XU', 'Asia/Kuala_Lumpur', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Лангкави'),
  ('amsterdam', 'XV', 'Europe/Amsterdam', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Амстердаме'),
  ('rotterdam', 'XW', 'Europe/Amsterdam', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Роттердаме'),
  ('oslo', 'XX', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Осло'),
  ('trondheim', 'XY', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Тронхейме'),
  ('bergen', 'DH', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Бергене'),
  ('stavanger', 'ZC', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ставангере'),
  ('bodo', 'ZD', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Будё'),
  ('tromso', 'ZE', 'Europe/Oslo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Тромсё'),
  ('warsaw', 'ZF', 'Europe/Warsaw', 'fresh', 'frame_som', array['river','lake','pond'], 'Варшаве'),
  ('krakow', 'ZG', 'Europe/Warsaw', 'fresh', 'frame_som', array['river','lake','pond'], 'Кракове'),
  ('gdansk', 'ZH', 'Europe/Warsaw', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Гданьске'),
  ('szczecin', 'ZJ', 'Europe/Warsaw', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Щецине'),
  ('faro', 'ZK', 'Europe/Lisbon', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фару'),
  ('lisbon', 'ZN', 'Europe/Lisbon', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Лиссабоне'),
  ('porto', 'ZO', 'Europe/Lisbon', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Порту'),
  ('constanta', 'ZQ', 'Europe/Bucharest', 'sea', 'frame_katran', array['sea','river','lake'], 'Констанце'),
  ('bucharest', 'ZR', 'Europe/Bucharest', 'fresh', 'frame_som', array['river','lake','pond'], 'Бухаресте'),
  ('timisoara', 'ZS', 'Europe/Bucharest', 'fresh', 'frame_som', array['river','lake','pond'], 'Тимишоаре'),
  ('singapore', 'ZT', 'Asia/Singapore', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сингапуре'),
  ('bratislava', 'ZU', 'Europe/Bratislava', 'fresh', 'frame_som', array['river','lake','pond'], 'Братиславе'),
  ('kosice', 'ZV', 'Europe/Bratislava', 'fresh', 'frame_som', array['river','lake','pond'], 'Кошице'),
  ('piran', 'ZW', 'Europe/Ljubljana', 'sea', 'frame_katran', array['sea','river','pond'], 'Пиране'),
  ('ljubljana', 'ZX', 'Europe/Ljubljana', 'fresh', 'frame_som', array['river','lake','pond'], 'Любляне'),
  ('pattaya', 'ZY', 'Asia/Bangkok', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Паттайе'),
  ('bangkok', 'DJ', 'Asia/Bangkok', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Бангкоке'),
  ('samui', 'CB', 'Asia/Bangkok', 'sea', 'frame_katran', array['sea','river','lake'], 'Самуи'),
  ('phuket', 'CE', 'Asia/Bangkok', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пхукете'),
  ('krabi', 'CF', 'Asia/Bangkok', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Краби'),
  ('chiangmai', 'CG', 'Asia/Bangkok', 'fresh', 'frame_som', array['river','lake','pond'], 'Чиангмае'),
  ('trabzon', 'CH', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Трабзоне'),
  ('samsun', 'CI', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Самсуне'),
  ('sinop', 'CJ', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Синопе'),
  ('bursa', 'CK', 'Europe/Istanbul', 'fresh', 'frame_som', array['river','lake','pond'], 'Бурсе'),
  ('izmir', 'CL', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Измире'),
  ('bodrum', 'CO', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Бодруме'),
  ('fethiye', 'CP', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фетхие'),
  ('alanya', 'CQ', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Алании'),
  ('mersin', 'CX', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Мерсине'),
  ('hopa', 'LO', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Хопе'),
  ('rize', 'LP', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river'], 'Ризе'),
  ('ordu', 'LQ', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Орду'),
  ('kemer', 'LR', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','pond'], 'Кемере'),
  ('finike', 'LU', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Финике'),
  ('demre', 'LV', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Демре'),
  ('kas', 'LW', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river'], 'Каше'),
  ('marmaris', 'LX', 'Europe/Istanbul', 'sea', 'frame_katran', array['sea','river','lake'], 'Мармарисе'),
  ('ankara', 'DM', 'Europe/Istanbul', 'fresh', 'frame_som', array['river','lake','pond'], 'Анкаре'),
  ('bukhara', 'JB', 'Asia/Tashkent', 'fresh', 'frame_som', array['river','lake','pond'], 'Бухаре'),
  ('rovaniemi', 'JC', 'Europe/Helsinki', 'fresh', 'frame_som', array['river','lake','pond'], 'Рованиеми'),
  ('oulu', 'JD', 'Europe/Helsinki', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Оулу'),
  ('turku', 'JE', 'Europe/Helsinki', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Турку'),
  ('helsinki', 'JF', 'Europe/Helsinki', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Хельсинки'),
  ('strasbourg', 'JG', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Страсбурге'),
  ('paris', 'JH', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Париже'),
  ('lyon', 'JI', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Лионе'),
  ('nice', 'JJ', 'Europe/Paris', 'sea', 'frame_katran', array['sea','river','lake'], 'Ницце'),
  ('bordeaux', 'JL', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Бордо'),
  ('nantes', 'JM', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Нанте'),
  ('dubrovnik', 'JO', 'Europe/Zagreb', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дубровнике'),
  ('split', 'JQ', 'Europe/Zagreb', 'sea', 'frame_katran', array['sea','river','lake'], 'Сплите'),
  ('zadar', 'JR', 'Europe/Zagreb', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Задаре'),
  ('rijeka', 'JV', 'Europe/Zagreb', 'sea', 'frame_katran', array['sea','river','lake'], 'Риеке'),
  ('pula', 'JW', 'Europe/Zagreb', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пуле'),
  ('zagreb', 'JX', 'Europe/Zagreb', 'fresh', 'frame_som', array['river','lake','pond'], 'Загребе'),
  ('podgorica', 'JY', 'Europe/Podgorica', 'fresh', 'frame_som', array['river','lake'], 'Подгорице'),
  ('ulcinj', 'DN', 'Europe/Podgorica', 'sea', 'frame_katran', array['sea','river','lake'], 'Ульцине'),
  ('brno', 'LC', 'Europe/Prague', 'fresh', 'frame_som', array['river','lake','pond'], 'Брно'),
  ('prague', 'LE', 'Europe/Prague', 'fresh', 'frame_som', array['river','lake','pond'], 'Праге'),
  ('geneva', 'LF', 'Europe/Zurich', 'fresh', 'frame_som', array['river','lake','pond'], 'Женеве'),
  ('bern', 'LG', 'Europe/Zurich', 'fresh', 'frame_som', array['river','lake','pond'], 'Берне'),
  ('zurich', 'LH', 'Europe/Zurich', 'fresh', 'frame_som', array['river','lake','pond'], 'Цюрихе'),
  ('lugano', 'LJ', 'Europe/Zurich', 'fresh', 'frame_som', array['river','lake','pond'], 'Лугано'),
  ('stockholm', 'LK', 'Europe/Stockholm', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Стокгольме'),
  ('malmo', 'LL', 'Europe/Stockholm', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Мальмё'),
  ('gothenburg', 'LM', 'Europe/Stockholm', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Гётеборге'),
  ('kiruna', 'LN', 'Europe/Stockholm', 'fresh', 'frame_som', array['river','lake','pond'], 'Кируне')
on conflict (id) do nothing;

insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order)
select c.id || '_' || s.city, c.tier, c.name, c.description, c.metric, c.target, c.params, c.coin_reward, s.city, c.sort_order
from public.challenges c, unnest(array['kamchatka', 'magadan', 'sakhalin', 'murmansk', 'arkhangelsk', 'lankaran', 'durres', 'sarande', 'vlore', 'danang', 'nhatrang', 'phuquoc', 'kiel', 'rostock', 'corfu', 'thessaloniki', 'athens', 'patras', 'heraklion', 'copenhagen', 'aarhus', 'bilbao', 'barcelona', 'valencia', 'alicante', 'malaga', 'genoa', 'venice', 'rome', 'naples', 'catania', 'palermo', 'cagliari', 'rimini', 'sihanoukville', 'beirut', 'penang', 'langkawi', 'amsterdam', 'rotterdam', 'oslo', 'trondheim', 'bergen', 'stavanger', 'bodo', 'tromso', 'gdansk', 'szczecin', 'faro', 'lisbon', 'porto', 'constanta', 'singapore', 'piran', 'pattaya', 'bangkok', 'samui', 'phuket', 'krabi', 'trabzon', 'samsun', 'sinop', 'izmir', 'bodrum', 'fethiye', 'alanya', 'mersin', 'hopa', 'rize', 'ordu', 'finike', 'demre', 'kas', 'marmaris', 'oulu', 'turku', 'helsinki', 'nice', 'dubrovnik', 'split', 'zadar', 'rijeka', 'pula', 'ulcinj', 'stockholm', 'malmo', 'gothenburg']) as s(city)
where c.id = 'dvustihiynik'
on conflict (id) do nothing;
-- Сектора города «chita» (1489 штук, id II0001…II1489), 14.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs chita, предпросмотр map_chita.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":51.61,"w":112.69,"n":52.45,"e":114.11}):
-- 0.0050636232614670621° по долготе, 0.0031153371245044455° по широте, шаг 0.0075954348922005928 / 0.0053959221823472285.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_chita_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'II' || lpad((0 + p.n)::text, 4, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472285::float8 + 51.600000000000001::float8 + 0.0037221475945686811::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736143::float8 else 0 end as lat,
    p.gx * 0.0075954348922005928::float8 + 112.67999999999999::float8 + 0.0060291201331502883::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  l5,93;l6,95;l7,96;l8,96;l8,97;l9,98;l9,99;l10,98;l10,99;l11,99;l11,100;l12,100;
  l12,101;l12,102;l13,102;l13,103;l13,104;l13,105;l13,109;l14,101;l14,102;l14,104;l14,105;l14,106;
  l14,107;l14,108;l16,107;l16,108;l16,109;l17,104;l17,105;l17,106;l17,107;l17,110;l17,111;l18,104;
  l18,105;l18,106;l18,111;l18,112;l19,105;l19,113;l19,114;l19,115;r20,36;l20,104;l20,114;l20,115;
  l20,116;r21,36;l21,104;l21,117;l21,118;r22,36;l22,104;l22,117;r23,37;l23,104;l23,118;r24,36;
  l24,104;l24,118;r25,37;l25,104;l25,119;r26,37;l26,104;l26,119;r27,37;l27,105;l27,120;r28,36;
  l28,105;l28,106;l28,120;r29,31;r29,37;l29,107;l29,108;l29,121;r30,30;r30,36;l30,107;l30,108;
  l30,120;r31,31;r31,36;l31,109;l31,110;l31,111;l31,119;l31,120;r32,30;r32,34;r32,35;l32,110;
  l32,111;l32,112;l32,113;l32,114;l32,115;l32,116;l32,117;l32,118;r33,31;r33,33;r33,34;l33,110;
  l33,111;l33,114;l33,115;l33,116;l33,117;r34,30;r34,32;r35,31;r35,32;l35,114;l35,115;l35,116;
  l35,117;l35,118;r36,31;l36,115;l36,116;l36,118;r37,31;r37,32;l37,116;l37,119;r38,31;l38,115;
  l38,119;l38,120;r39,31;l39,116;l39,121;r40,30;l40,115;l40,121;l40,122;r41,30;r41,31;l41,116;
  l41,122;l41,123;r42,23;r42,29;r42,30;l42,116;l42,123;r43,23;r43,30;l43,117;l43,124;r44,22;
  r44,29;r44,30;l44,117;l44,118;l44,119;l44,123;r45,30;l45,119;l45,120;l45,121;l45,122;l45,123;
  r46,22;r46,29;l46,124;r47,23;r47,29;r47,30;l47,123;l47,124;l47,125;r48,22;r48,29;l48,123;
  l48,124;l48,125;l48,126;r49,21;r49,22;r49,23;r49,29;l49,123;l49,126;l49,127;l49,128;r50,21;
  r50,22;r50,29;r50,36;r50,39;r50,44;l50,123;l50,124;l50,125;l50,127;l50,128;l50,129;r51,22;
  r51,23;r51,36;r51,37;r51,38;r51,39;r51,40;r51,44;l51,125;l51,130;r52,22;r52,29;r52,34;
  r52,35;r52,37;r52,38;r52,40;r52,43;l52,125;l52,130;l52,131;r53,22;r53,23;r53,24;r53,25;
  r53,26;r53,27;r53,29;r53,30;r53,31;r53,34;r53,35;r53,39;r53,40;r53,42;r53,43;l53,126;
  l53,131;r54,24;r54,25;r54,26;r54,27;r54,28;r54,30;r54,31;r54,32;r54,33;r54,34;r54,38;
  r54,39;r54,42;l54,126;l54,131;r55,31;r55,33;r55,34;r55,39;r55,40;r55,41;r55,42;r55,43;
  r55,44;r55,45;l55,127;l55,132;r56,39;r56,41;r56,42;r56,43;r56,44;r56,45;r56,46;r56,47;
  l56,127;l56,128;l56,132;r57,42;r57,44;r57,46;r57,47;r57,48;r57,49;l57,129;l57,133;r58,42;
  r58,43;r58,47;r58,48;r58,49;r58,50;l58,62;l58,63;l58,129;l58,130;l58,131;l58,132;r59,42;
  r59,48;r59,49;r59,50;r59,51;l59,63;r59,130;l59,131;l59,132;l59,133;r60,41;r60,42;r60,49;
  r60,50;r60,129;l60,131;l60,132;r61,42;r61,50;r61,51;r61,52;r61,53;r61,130;r62,41;r62,42;
  r62,51;r62,53;r62,130;r63,41;r63,54;r63,131;r63,134;r64,40;r64,54;r64,55;r64,131;r64,132;
  r64,133;r64,134;r64,135;r65,39;r65,40;r65,55;r65,56;r65,136;r65,137;r66,38;r66,55;r66,56;
  r66,137;r66,138;r67,38;r67,56;r67,57;r67,58;r67,59;r67,60;r67,139;r67,140;r68,37;r68,57;
  r68,58;r68,59;r68,60;r68,139;r68,140;r69,37;r69,58;r69,59;r69,60;r69,61;r69,62;r69,140;
  r70,36;r70,59;r70,60;r70,62;r70,140;r71,35;r71,36;r71,37;r71,62;r71,64;r71,65;r71,140;
  r72,32;r72,33;r72,34;r72,35;r72,61;r72,62;r72,63;r72,64;r72,65;l72,68;l72,69;l72,70;
  l72,71;p72,72;r72,140;r72,141;r72,143;r73,32;r73,33;r73,62;r73,63;r73,65;l73,69;l73,70;
  l73,71;p73,72;l73,73;l73,74;l73,75;r73,141;r73,142;r73,143;r73,144;r74,29;r74,30;r74,31;
  r74,64;r74,65;r74,66;l74,72;l74,73;l74,75;r74,124;r74,125;r74,141;r74,142;r74,144;r74,145;
  r74,146;r74,147;r75,29;r75,30;r75,65;r75,66;r75,67;l75,73;l75,74;l75,75;r75,125;r75,126;
  r75,127;r75,140;r75,141;r75,142;r75,145;r75,146;r75,147;r75,148;r75,149;r76,28;r76,29;r76,67;
  l76,73;l76,74;r76,126;r76,127;r76,139;r76,140;r76,147;r76,149;r77,27;r77,28;r77,29;r77,67;
  r77,68;r77,128;r77,129;r77,130;r77,131;r77,132;r77,139;r77,140;r77,150;r78,12;r78,13;r78,14;
  r78,15;r78,26;r78,66;r78,67;p78,94;r78,131;r78,132;l78,136;l78,137;r78,138;r78,139;r78,150;
  r78,151;r78,152;r79,11;r79,12;r79,14;r79,16;r79,26;r79,67;r79,68;l79,84;l79,85;p79,94;
  r79,133;r79,134;r79,135;l79,136;r79,137;r79,138;r79,151;r79,152;r79,153;r79,154;r80,10;r80,21;
  r80,22;r80,23;r80,24;r80,25;r80,67;r80,68;r80,69;l80,83;l80,84;l80,85;l80,86;l80,87;
  r80,134;r80,135;r80,136;r80,153;r80,154;r81,10;r81,21;r81,67;r81,68;r81,69;r81,70;l81,84;
  l81,85;l81,87;l81,135;l81,136;r82,9;r82,65;r82,66;r82,67;r82,69;r82,70;r82,71;l82,83;
  l82,84;r83,9;r83,65;r83,68;r83,69;r83,70;r83,71;r83,72;r83,73;p83,75;r84,8;r84,64;
  r84,68;r84,69;r84,72;r84,73;l84,74;l84,75;p84,96;r85,8;r85,64;r85,69;r85,70;r85,73;
  r85,74;l85,75;p85,97;r86,7;r86,63;r86,69;r86,70;r86,73;r86,74;l86,79;r87,7;r87,63;
  r87,70;r87,71;r87,74;l87,79;l87,80;l87,81;l87,82;r88,6;r88,62;r88,70;r88,72;r88,73;
  l88,78;l88,80;l88,81;l88,82;l88,83;r89,7;r89,62;r89,63;r89,74;r89,75;l89,78;l89,83;
  l89,84;r90,6;r90,61;r90,74;r90,75;l90,77;l90,83;p90,84;r91,6;r91,61;r91,74;r91,75;
  l91,78;l91,84;p91,94;r92,6;r92,59;r92,60;r92,73;l92,74;l92,78;l92,83;p92,94;r93,6;
  r93,59;r93,73;r93,74;l93,75;l93,79;l93,84;p93,94;r94,5;r94,57;r94,58;r94,72;r94,73;
  l94,74;l94,79;l94,84;r95,5;r95,73;r95,74;l95,80;l95,85;r96,4;r96,72;r96,73;l96,80;
  l96,81;l96,83;l96,84;r97,4;r97,72;r97,73;l97,81;l97,82;l97,83;r98,71;r98,72;r99,71;
  r99,72;r99,73;l99,114;r100,3;r100,72;r100,94;r100,96;l100,113;r101,72;r101,94;r101,95;r101,96;
  r101,97;r101,98;r102,71;r102,72;r102,82;r102,83;r102,84;r102,89;r102,90;r102,91;r102,93;r102,98;
  r102,99;r102,100;r102,103;r103,72;r103,73;r103,81;r103,82;r103,83;r103,85;r103,86;r103,87;r103,88;
  r103,89;r103,90;r103,91;r103,92;r103,93;r103,94;r103,100;r103,101;r103,102;r103,103;r103,104;r103,105;
  r103,106;r103,107;r104,72;r104,73;r104,80;r104,81;r104,92;r104,93;r104,99;r104,100;r104,101;r104,102;
  r104,103;r104,104;r104,105;r104,106;r104,107;r105,73;r105,74;r105,75;r105,76;r105,79;r105,80;r105,81;
  r105,86;r105,99;r105,100;r105,102;r105,103;r105,104;r105,105;r105,106;r105,107;r105,108;r105,109;r106,74;
  r106,75;r106,76;r106,77;r106,78;r106,79;r106,80;r106,86;r106,98;r106,99;r106,104;r106,106;r106,107;
  r106,108;r106,109;r106,110;r107,76;r107,77;r107,78;r107,79;r107,86;r107,99;r107,110;r107,111;r107,112;
  r107,113;r107,114;r108,75;r108,76;r108,77;p108,78;r108,86;r108,98;r108,112;r108,114;r108,115;r109,43;
  r109,74;r109,75;r109,76;r109,77;r109,86;r109,99;r109,116;r109,117;r110,20;r110,39;r110,43;r110,73;
  r110,74;r110,75;r110,76;r110,85;r110,99;r110,116;r110,117;r110,118;r110,119;r111,3;r111,20;r111,40;
  r111,44;p111,55;r111,73;r111,85;r111,86;r111,100;r111,118;r111,119;r111,120;r111,121;r111,122;r112,3;
  r112,19;r112,20;r112,39;r112,44;r112,45;r112,70;r112,71;r112,72;r112,85;r112,99;r112,122;r113,4;
  r113,19;r113,20;r113,40;r113,45;r113,70;r113,86;r113,100;r113,122;r113,123;r114,4;r114,18;r114,19;
  r114,40;r114,45;r114,69;r114,70;r114,85;r114,99;r114,100;r114,123;r115,5;r115,18;r115,19;r115,41;
  r115,45;r115,46;r115,68;r115,69;r115,85;r115,86;r115,100;r115,101;r115,124;r115,125;r116,5;r116,17;
  r116,40;r116,45;r116,67;r116,68;r116,85;r116,100;r116,123;r116,124;r116,125;r116,126;r117,6;r117,17;
  r117,18;r117,41;r117,42;r117,46;r117,68;r117,69;r117,124;r117,125;r117,126;r117,127;r117,128;r117,129;
  r118,6;r118,16;r118,17;r118,41;r118,45;r118,46;r118,68;r118,69;r118,125;r118,126;r118,127;r118,128;
  r118,129;r118,130;r119,6;r119,7;r119,16;r119,17;r119,42;r119,46;r119,47;r119,68;r119,69;r119,126;
  r119,127;r119,128;r119,129;r119,130;r119,131;r120,3;r120,4;r120,5;r120,6;r120,7;r120,8;r120,9;
  r120,13;r120,14;r120,15;r120,16;r120,41;r120,46;r120,64;r120,65;r120,66;r120,67;r120,68;r120,129;
  r120,130;r120,131;r121,9;r121,12;r121,13;r121,41;r121,47;r121,63;r121,64;r121,67;r121,68;r121,131;
  r121,132;r122,9;r122,10;r122,11;r122,12;r122,40;r122,41;r122,47;r122,61;r122,62;r122,63;r122,131;
  r122,132;r123,10;r123,41;r123,48;r123,59;r123,60;r123,61;r123,62;r123,63;p123,73;p123,74;r123,132;
  r123,133;r124,10;r124,11;r124,41;r124,48;r124,55;r124,56;r124,58;r124,63;r124,64;r124,65;r124,132;
  r124,133;r124,134;r125,12;r125,13;r125,42;r125,43;r125,49;r125,54;r125,55;r125,56;r125,57;r125,58;
  r125,59;r125,65;r125,66;r125,67;r125,68;r125,69;r125,134;r125,135;r125,136;r125,137;r125,138;r126,12;
  r126,13;r126,43;r126,49;r126,52;r126,53;r126,54;r126,57;r126,58;r126,59;r126,68;r126,69;r126,135;
  r126,136;r126,137;r127,13;r127,14;r127,44;r127,50;r127,51;r127,52;r127,53;r127,70;r127,71;r127,138;
  r127,139;r127,140;r128,13;r128,14;r128,15;r128,16;r128,44;r128,45;r128,50;r128,70;r128,71;r128,139;
  r128,140;r128,141;r129,17;r129,45;r129,46;r129,50;r129,72;r129,73;r129,142;r130,17;r130,46;r130,47;
  r130,48;r130,49;r130,73;r130,74;r130,75;r130,142;r131,17;r131,47;r131,48;r131,74;r131,75;r131,76;
  r131,77;r131,78;r131,79;r131,143;r132,16;r132,17;r132,18;r132,48;r132,79;r132,142;r133,17;r133,18;
  r133,19;r133,47;r133,48;r133,80;r133,142;r134,19;r134,45;r134,46;r134,47;r134,80;r134,81;r134,142;
  r135,19;r135,20;r135,45;r135,46;r135,82;r135,83;r135,84;r135,142;r136,19;r136,20;r136,21;r136,22;
  r136,23;r136,45;r136,46;r136,81;r136,82;r136,83;r136,84;r136,85;r137,22;r137,23;r137,24;r137,45;
  r137,46;r137,47;r137,48;r137,49;r137,84;r137,85;r137,86;r138,24;r138,25;r138,26;r138,27;r138,32;
  r138,33;r138,39;r138,40;r138,44;r138,45;r138,49;r138,50;r138,85;r138,86;r138,87;r139,25;r139,26;
  r139,27;r139,28;r139,32;r139,33;r139,34;r139,35;r139,39;r139,40;r139,41;r139,44;r139,45;r139,51;
  r139,52;r139,87;r139,88;r140,26;r140,27;r140,28;r140,29;r140,31;r140,32;r140,34;r140,35;r140,36;
  r140,37;r140,39;r140,41;r140,42;r140,43;r140,45;r140,46;r140,51;r140,52;r140,87;r140,88;r141,28;
  r141,29;r141,30;r141,31;r141,32;r141,35;r141,36;r141,38;r141,39;r141,45;r141,46;r141,53;r141,54;
  r141,88;r142,29;r142,30;r142,31;r142,44;r142,45;r142,87;r143,30;r143,31;r143,44;r143,45;r143,88;
  r143,89;r143,90;r144,30;r144,31;r144,43;r144,89;r145,30;r145,31;r145,44;r145,45;r145,46;r145,47;
  r145,90;r146,28;r146,29;r146,30;r146,46;r146,90;r147,28;r147,29;r147,30;r147,31;r147,47;r147,48;
  r147,49;r147,90;r147,91;r147,92;r147,93;r148,27;r148,47;r148,48;r148,49;r148,92;r148,93;r149,28;
  r149,49;r149,92;r149,93;r150,27;r150,28;r150,48;r150,49;r150,92;r150,93;r150,94;r151,27;r151,28;
  r151,48;r151,94;r151,95;r151,96;r151,99;r152,24;r152,25;r152,26;r152,27;r152,47;r152,48;r152,49;
  r152,50;r152,95;r152,96;r152,98;r152,99;r152,111;r153,23;r153,24;r153,25;r153,51;r153,52;r153,53;
  r153,97;r153,98;r153,99;r153,100;r153,111;r153,112;r153,113;r154,23;r154,51;r154,52;r154,53;r154,54;
  r154,55;r154,56;r154,97;r154,100;r154,101;r154,102;r154,103;r154,104;r154,108;r154,109;r154,110;r154,112;
  r154,113;r154,114;r155,23;r155,24;r155,55;r155,56;r155,57;r155,58;r155,100;r155,101;r155,105;r155,106;
  r155,107;r155,108;r155,115;r156,23;r156,24;r156,57;r156,58;r156,105;r156,115;r156,116;r157,24;r157,25;
  r157,58;r157,59;r157,117;r158,25;r158,26;r158,58;r158,59;r158,117;r159,26;r159,27;r159,28;r159,59;
  r159,60;r159,118;r160,27;r160,59;r160,60;r160,117;r161,27;r161,28;r161,60;r161,61;r161,118;r162,26;
  r162,27;r162,61;r162,62;r162,118;r163,26;r163,27;r163,62;r163,118;r164,61;r164,62;r164,117;r165,62;
  r165,63;r165,118;r166,62;r166,117;r167,62;r167,63;r167,118;r168,62;r168,63;r168,64;r168,65;r168,69;
  r168,118;r169,65;r169,66;r169,67;r169,68;r169,69;r169,70;r169,71;r169,72;r169,73;r169,119;r169,120;
  r170,65;r170,66;r170,67;r170,68;r170,70;r170,72;r170,73;r170,119;r171,65;r171,74;r171,75;r172,65;
  r172,74;r172,75;r172,76;r172,77;r173,65;r173,75;r173,76;r173,77;r174,65;r174,76;r174,77;r175,65;
  r175,75;r175,76;r176,65;r176,75;r177,65;r177,66;r177,74;r177,75;r178,65;r178,73;r178,74;r178,75;
  r178,99;r178,100;r179,65;r179,66;r179,75;r179,76;r179,96;r179,97;r179,98;r179,99;r180,65;r180,66;
  r180,75;r180,94;r180,95;r180,96;r181,65;r181,66;r181,75;r181,92;r181,93;r181,94;r182,64;r182,65;
  r182,74;r182,75;r182,88;r182,89;r182,90;r182,91;r183,65;r183,66;r183,76;r183,77;r183,87;r183,88;
  l184,70;l184,71;l184,72;r184,76;r184,77;r184,78;r184,83;r184,84;r184,85;r184,86;r184,87;l185,70;
  l185,71;l185,72;r185,78;r185,82;r185,83;r185,84;r185,85;r185,86;r186,78;r186,79;r186,80;r186,81;
  r186,82
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'II0001' and id <= 'II1489' and length(id) = 6;
  if v_n <> 1489 or abs(v_lat - 77426.194922) > 0.001 or abs(v_lng - 168938.732232) > 0.001 then
    raise exception 'chita: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 1489 шт.: море 0, река 1221, озеро 253, пруд 15;
-- сумма lat 77426.194922, сумма lng 168938.732232.

do $t$
declare i int; t0 timestamptz; best numeric := 1e9; n int;
begin
  for i in 1..5 loop
    t0 := clock_timestamp();
    select count(*) into n from (select id from public.territories_with_stats where id >= 'M' and id < 'N'
      and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or legend_id is not null or capturer_id is not null) order by id) x;
    best := least(best, extract(epoch from clock_timestamp() - t0) * 1000);
  end loop;
  insert into _dry_t values ('after', round(best, 1));
end $t$;

do $dry$
declare v text;
begin
  select format('cities=%s; new_cfg=%s; II=%s corners_null=%s; bytes_new=%s bytes_old=%s; moscow_ms before=%s after=%s; sector_city(II0001)=%s (DI0001)=%s; dvust_new=%s',
    (select count(*) from public.city_config),
    (select count(*) from public.city_config where prefix in ('DI','II')),
    (select count(*) from public.territories t where substring(t.id,'^[A-Z]+')='II'),
    (select count(*) from public.territories t where substring(t.id,'^[A-Z]+') = 'II' and t.corners is null),
    (select round(avg(pg_column_size(t.*))) from public.territories t where substring(t.id,'^[A-Z]+')='II'),
    (select round(avg(pg_column_size(t.*))) from public.territories t where substring(t.id,'^[A-Z]+')='K'),
    (select ms from _dry_t where k='before'), (select ms from _dry_t where k='after'),
    public._sector_city('II0001'), public._sector_city('DI0001'),
    (select count(*) from public.challenges where id like 'dvustihiynik\_%' and city_scope in ('bergen','rome','singapore'))) into v;
  raise exception 'DRYRUN OK (откат): %', v;
end $dry$;
