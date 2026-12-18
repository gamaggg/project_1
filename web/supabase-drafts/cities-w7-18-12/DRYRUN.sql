-- Пробный прогон волны 7 (18.12.2026): 01 резерв углов, 02 коды до 4 букв, 03 настройки 214 городов, сектора Мале (DOC, короткий код)
-- (длинный код DX проверен прогоном sector-codes-18-12); замер карты Москвы до/после, проверки; в конце откат исключением. Ничего не остаётся.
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
-- Волна 7 (18.12.2026), до загрузки секторов: убрать резерв углов секторов (46 МБ из 211).
-- Резерв сделан 15.12.2026 (perf-15-12-b/01): с тех пор углов в базе нет ни у одного сектора
-- (проверено 18.12: territories.corners is not null — 0 строк), приложение и файлы секторов считают
-- углы по центру формулой сетки (hexCorners). На резерв не ссылается ни одна функция и ни один объект.
-- Владелец 18.12.2026: удалить до 7-й волны.
-- Откат: 01_drop_corners_backup_ROLLBACK.sql (возвращать нечего: углы считаются заново, см. там).
drop table if exists public._corners_backup_2026_12_15;
-- Коды секторов: до 4 заглавных букв (18.12.2026, подготовка к 7-й волне городов).
-- Свободных двухбуквенных кодов осталось 4 (DO DQ DS DX): заняты все 26 первых букв.
-- Новые города получают коды DX + две буквы (DXAA, DXAB … DXZY, 650 мест), сектора DXAA0001 и т. д.
-- Последняя буква не Z: диапазон города в приложении — [код, код с последней буквой +1),
-- а после Z идёт «[», и такой диапазон в сортировке en_US пуст (см. sectorIdRange в web/lib/data/city.ts).
-- Что код одного города не начинается с кода другого, уже проверяет триггер city_config_prefix_guard.
alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{0,3}[A-Y]$');
-- Новые города (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (214).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и река: sydney, melbourne, brisbane, goldcoast, perth, adelaide, cairns, darwin, hobart, ushuaia, mardelplata, nassau, belizecity, rio, florianopolis, salvador, recife, fortaleza, liverpool, edinburgh, glasgow, aberdeen, inverness, cardiff, plymouth, brighton, belfast, caracas, dili, portauprince, roatan, puntacana, santodomingo, telaviv, haifa, jakarta, bali, lombok, rajaampat, dublin, galway, cork, reykjavik, laspalmas, sansebastian, ibiza, vancouver, halifax, doha, cartagena, tamarindo, havana, varadero, nosybe, casablanca, agadir, tangier, essaouira, puertovallarta, playadelcarmen, auckland, wellington, christchurch, dubai, abudhabi, fujairah, muscat, panama, portmoresby, lima, sanjuan, kyrenia, paramaribo, newyork, miami, losangeles, sanfrancisco, seattle, boston, houston, neworleans, sandiego, anchorage, honolulu, tampa, charleston, tunis, sousse, montevideo, puntadeleste, manila, cebu, elnido, boracay, marseille, brestfr, ajaccio, valparaiso, puertomontt, puntaarenas, colombo, galle, trincomalee, guayaquil, capetown, durban, portelizabeth, montegobay, tokyo, osaka, sapporo, fukuoka, hakodate, naha, hiroshima, stanley, georgetown, taipei, halong, phanthiet, chania, alexandria, mumbai, goa, hongkong, shenzhen, macau, shanghai, qingdao, dalian, sanya, kotakinabalu, busan, jeju.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('sydney', 'DXAA', 'Australia/Sydney', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сиднее'),
  ('melbourne', 'DXAB', 'Australia/Melbourne', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Мельбурне'),
  ('brisbane', 'DXAC', 'Australia/Brisbane', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Брисбене'),
  ('goldcoast', 'DXAD', 'Australia/Brisbane', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Голд-Косте'),
  ('perth', 'DXAE', 'Australia/Perth', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Перте'),
  ('adelaide', 'DXAF', 'Australia/Adelaide', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Аделаиде'),
  ('cairns', 'DSJ', 'Australia/Brisbane', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Кэрнсе'),
  ('darwin', 'DXAH', 'Australia/Darwin', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дарвине'),
  ('hobart', 'DXAI', 'Australia/Hobart', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Хобарте'),
  ('buenosaires', 'DXAJ', 'America/Argentina/Buenos_Aires', 'fresh', 'frame_som', array['river','lake','pond'], 'Буэнос-Айресе'),
  ('ushuaia', 'DSO', 'America/Argentina/Ushuaia', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ушуае'),
  ('bariloche', 'DXAL', 'America/Argentina/Salta', 'fresh', 'frame_som', array['river','lake'], 'Барилоче'),
  ('mardelplata', 'DOV', 'America/Argentina/Buenos_Aires', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Мар-дель-Плате'),
  ('rosario', 'DXAN', 'America/Argentina/Buenos_Aires', 'fresh', 'frame_som', array['river','lake','pond'], 'Росарио'),
  ('mendoza', 'DOP', 'America/Argentina/Mendoza', 'fresh', 'frame_som', array['river','lake','pond'], 'Мендосе'),
  ('nassau', 'DOY', 'America/Nassau', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Нассау'),
  ('manama', 'DSI', 'Asia/Bahrain', 'sea', 'frame_katran', array['sea','lake','pond'], 'Манаме'),
  ('belizecity', 'DXAR', 'America/Belize', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Белиз-Сити'),
  ('lapazbo', 'DSE', 'America/La_Paz', 'fresh', 'frame_som', array['river','lake','pond'], 'Ла-Пасе'),
  ('rio', 'DXAT', 'America/Sao_Paulo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Рио-де-Жанейро'),
  ('saopaulo', 'DXAU', 'America/Sao_Paulo', 'fresh', 'frame_som', array['river','lake','pond'], 'Сан-Паулу'),
  ('manaus', 'DXAV', 'America/Manaus', 'fresh', 'frame_som', array['river','lake','pond'], 'Манаусе'),
  ('florianopolis', 'DXAW', 'America/Sao_Paulo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Флорианополисе'),
  ('salvador', 'DXAX', 'America/Bahia', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Салвадоре'),
  ('recife', 'DXAY', 'America/Recife', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Ресифи'),
  ('fortaleza', 'DXBA', 'America/Fortaleza', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Форталезе'),
  ('fozdoiguacu', 'DXBB', 'America/Sao_Paulo', 'fresh', 'frame_som', array['river','lake','pond'], 'Фос-ду-Игуасу'),
  ('portoalegre', 'DXBC', 'America/Sao_Paulo', 'fresh', 'frame_som', array['river','lake','pond'], 'Порту-Алегри'),
  ('brasilia', 'DXBD', 'America/Sao_Paulo', 'fresh', 'frame_som', array['river','lake','pond'], 'Бразилиа'),
  ('london', 'DXBE', 'Europe/London', 'fresh', 'frame_som', array['river','lake','pond'], 'Лондоне'),
  ('manchester', 'DXBF', 'Europe/London', 'fresh', 'frame_som', array['river','lake','pond'], 'Манчестере'),
  ('liverpool', 'DXBG', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ливерпуле'),
  ('birmingham', 'DXBH', 'Europe/London', 'fresh', 'frame_som', array['river','lake','pond'], 'Бирмингеме'),
  ('edinburgh', 'DXBI', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Эдинбурге'),
  ('glasgow', 'DXBJ', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Глазго'),
  ('aberdeen', 'DST', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Абердине'),
  ('inverness', 'DXBL', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Инвернессе'),
  ('cardiff', 'DXBM', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Кардиффе'),
  ('plymouth', 'DXBN', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Плимуте'),
  ('brighton', 'DSS', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Брайтоне'),
  ('belfast', 'DXBP', 'Europe/London', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Белфасте'),
  ('caracas', 'DXBQ', 'America/Caracas', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Каракасе'),
  ('dili', 'DXBR', 'Asia/Dili', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дили'),
  ('portauprince', 'DXBS', 'America/Port-au-Prince', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Порт-о-Пренсе'),
  ('guatemala', 'DXBT', 'America/Guatemala', 'fresh', 'frame_som', array['river','lake','pond'], 'Гватемале'),
  ('roatan', 'DQT', 'America/Tegucigalpa', 'sea', 'frame_katran', array['sea','river','lake'], 'Роатане'),
  ('puntacana', 'DQK', 'America/Santo_Domingo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пунта-Кане'),
  ('santodomingo', 'DXBW', 'America/Santo_Domingo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Санто-Доминго'),
  ('telaviv', 'DOK', 'Asia/Jerusalem', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Тель-Авиве'),
  ('haifa', 'DOS', 'Asia/Jerusalem', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Хайфе'),
  ('eilat', 'DOA', 'Asia/Jerusalem', 'sea', 'frame_katran', array['sea','lake','pond'], 'Эйлате'),
  ('tiberias', 'DQF', 'Asia/Jerusalem', 'fresh', 'frame_som', array['river','lake'], 'Тверии'),
  ('jakarta', 'DXCC', 'Asia/Jakarta', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Джакарте'),
  ('bali', 'DSP', 'Asia/Makassar', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Бали'),
  ('lombok', 'DXCE', 'Asia/Makassar', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Ломбоке'),
  ('rajaampat', 'DXCF', 'Asia/Jayapura', 'sea', 'frame_katran', array['sea','river'], 'Раджа-Ампате'),
  ('dublin', 'DXCG', 'Europe/Dublin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Дублине'),
  ('galway', 'DXCH', 'Europe/Dublin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Голуэе'),
  ('cork', 'DXCI', 'Europe/Dublin', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Корке'),
  ('reykjavik', 'DXCJ', 'Atlantic/Reykjavik', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Рейкьявике'),
  ('tenerife', 'DOO', 'Atlantic/Canary', 'sea', 'frame_katran', array['sea','pond'], 'Тенерифе'),
  ('laspalmas', 'DOU', 'Atlantic/Canary', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Лас-Пальмасе'),
  ('sansebastian', 'DXCM', 'Europe/Madrid', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Сан-Себастьяне'),
  ('ibiza', 'DQM', 'Europe/Madrid', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Ибице'),
  ('zaragoza', 'DXCO', 'Europe/Madrid', 'fresh', 'frame_som', array['river','lake','pond'], 'Сарагосе'),
  ('toronto', 'DXCP', 'America/Toronto', 'fresh', 'frame_som', array['river','lake','pond'], 'Торонто'),
  ('vancouver', 'DXCQ', 'America/Vancouver', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Ванкувере'),
  ('montreal', 'DXCR', 'America/Toronto', 'fresh', 'frame_som', array['river','lake','pond'], 'Монреале'),
  ('calgary', 'DXCS', 'America/Edmonton', 'fresh', 'frame_som', array['river','lake','pond'], 'Калгари'),
  ('halifax', 'DXCT', 'America/Halifax', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Галифаксе'),
  ('ottawa', 'DXCU', 'America/Toronto', 'fresh', 'frame_som', array['river','lake','pond'], 'Оттаве'),
  ('quebec', 'DXCV', 'America/Toronto', 'fresh', 'frame_som', array['river','lake','pond'], 'Квебеке'),
  ('winnipeg', 'DXCW', 'America/Winnipeg', 'fresh', 'frame_som', array['river','lake','pond'], 'Виннипеге'),
  ('edmonton', 'DXCX', 'America/Edmonton', 'fresh', 'frame_som', array['river','lake','pond'], 'Эдмонтоне'),
  ('doha', 'DQH', 'Asia/Qatar', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дохе'),
  ('bogota', 'DXDA', 'America/Bogota', 'fresh', 'frame_som', array['river','lake','pond'], 'Боготе'),
  ('cartagena', 'DXDB', 'America/Bogota', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Картахене'),
  ('medellin', 'DXDC', 'America/Bogota', 'fresh', 'frame_som', array['river','lake','pond'], 'Медельине'),
  ('sanjose', 'DXDD', 'America/Costa_Rica', 'fresh', 'frame_som', array['river','lake'], 'Сан-Хосе'),
  ('tamarindo', 'DXDE', 'America/Costa_Rica', 'sea', 'frame_katran', array['sea','river','lake'], 'Тамариндо'),
  ('havana', 'DSH', 'America/Havana', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Гаване'),
  ('varadero', 'DQW', 'America/Havana', 'sea', 'frame_katran', array['sea','river','lake'], 'Варадеро'),
  ('antananarivo', 'DXDH', 'Indian/Antananarivo', 'fresh', 'frame_som', array['river','lake','pond'], 'Антананариву'),
  ('nosybe', 'DXDI', 'Indian/Antananarivo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Нуси-Бе'),
  ('casablanca', 'DOT', 'Africa/Casablanca', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Касабланке'),
  ('marrakesh', 'DOM', 'Africa/Casablanca', 'fresh', 'frame_som', array['river','lake','pond'], 'Марракеше'),
  ('agadir', 'DOR', 'Africa/Casablanca', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Агадире'),
  ('tangier', 'DSA', 'Africa/Casablanca', 'sea', 'frame_katran', array['sea','river','lake'], 'Танжере'),
  ('essaouira', 'DOI', 'Africa/Casablanca', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Эс-Сувейре'),
  ('mexicocity', 'DSR', 'America/Mexico_City', 'fresh', 'frame_som', array['river','lake','pond'], 'Мехико'),
  ('cancun', 'DQI', 'America/Cancun', 'sea', 'frame_katran', array['sea','lake','pond'], 'Канкуне'),
  ('loscabos', 'DOE', 'America/Mazatlan', 'sea', 'frame_katran', array['sea','lake'], 'Лос-Кабосе'),
  ('puertovallarta', 'DQX', 'America/Mexico_City', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пуэрто-Вальярте'),
  ('playadelcarmen', 'DQB', 'America/Cancun', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Плайя-дель-Кармене'),
  ('lapazmx', 'DOW', 'America/Mazatlan', 'sea', 'frame_katran', array['sea','lake','pond'], 'Ла-Пасе (Мексика)'),
  ('granada', 'DSM', 'America/Managua', 'fresh', 'frame_som', array['river','lake'], 'Гранаде'),
  ('auckland', 'DXDV', 'Pacific/Auckland', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Окленде'),
  ('wellington', 'DXDW', 'Pacific/Auckland', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Веллингтоне'),
  ('christchurch', 'DXDX', 'Pacific/Auckland', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Крайстчерче'),
  ('queenstown', 'DXDY', 'Pacific/Auckland', 'fresh', 'frame_som', array['river','lake'], 'Квинстауне'),
  ('taupo', 'DSN', 'Pacific/Auckland', 'fresh', 'frame_som', array['river','lake'], 'Таупо'),
  ('dubai', 'DXEB', 'Asia/Dubai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дубае'),
  ('abudhabi', 'DXEC', 'Asia/Dubai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Абу-Даби'),
  ('fujairah', 'DOH', 'Asia/Dubai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фуджейре'),
  ('rasalkhaimah', 'DQD', 'Asia/Dubai', 'sea', 'frame_katran', array['sea','lake','pond'], 'Рас-эль-Хайме'),
  ('muscat', 'DOL', 'Asia/Muscat', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Маскате'),
  ('salalah', 'DOF', 'Asia/Muscat', 'sea', 'frame_katran', array['sea','lake','pond'], 'Салале'),
  ('panama', 'DXEH', 'America/Panama', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Панаме'),
  ('portmoresby', 'DXEI', 'Pacific/Port_Moresby', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Порт-Морсби'),
  ('asuncion', 'DXEJ', 'America/Asuncion', 'fresh', 'frame_som', array['river','lake','pond'], 'Асунсьоне'),
  ('lima', 'DQP', 'America/Lima', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Лиме'),
  ('iquitos', 'DXEL', 'America/Lima', 'fresh', 'frame_som', array['river','lake','pond'], 'Икитосе'),
  ('puno', 'DXEM', 'America/Lima', 'fresh', 'frame_som', array['river','lake'], 'Пуно'),
  ('sanjuan', 'DXEN', 'America/Puerto_Rico', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сан-Хуане'),
  ('sansalvador', 'DXEO', 'America/El_Salvador', 'fresh', 'frame_som', array['river','lake','pond'], 'Сан-Сальвадоре'),
  ('kyrenia', 'DOG', 'Asia/Famagusta', 'sea', 'frame_katran', array['sea','river','lake'], 'Кирении'),
  ('famagusta', 'DOJ', 'Asia/Famagusta', 'sea', 'frame_katran', array['sea','lake'], 'Фамагусте'),
  ('paramaribo', 'DXER', 'America/Paramaribo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Парамарибо'),
  ('newyork', 'DXES', 'America/New_York', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Нью-Йорке'),
  ('miami', 'DXET', 'America/New_York', 'sea', 'frame_katran', array['sea','river','lake'], 'Майами'),
  ('losangeles', 'DSY', 'America/Los_Angeles', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Лос-Анджелесе'),
  ('sanfrancisco', 'DXEV', 'America/Los_Angeles', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Сан-Франциско'),
  ('seattle', 'DXEW', 'America/Los_Angeles', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Сиэтле'),
  ('chicago', 'DXEX', 'America/Chicago', 'fresh', 'frame_som', array['river','lake','pond'], 'Чикаго'),
  ('boston', 'DXEY', 'America/New_York', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Бостоне'),
  ('houston', 'DXFA', 'America/Chicago', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Хьюстоне'),
  ('neworleans', 'DXFB', 'America/Chicago', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Новом Орлеане'),
  ('sandiego', 'DXFC', 'America/Los_Angeles', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сан-Диего'),
  ('anchorage', 'DXFD', 'America/Anchorage', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Анкоридже'),
  ('honolulu', 'DQS', 'Pacific/Honolulu', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Гонолулу'),
  ('tampa', 'DXFF', 'America/New_York', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Тампе'),
  ('keywest', 'DQR', 'America/New_York', 'sea', 'frame_katran', array['sea','lake','pond'], 'Ки-Уэсте'),
  ('lasvegas', 'DOB', 'America/Los_Angeles', 'fresh', 'frame_som', array['lake','pond'], 'Лас-Вегасе'),
  ('denver', 'DXFI', 'America/Denver', 'fresh', 'frame_som', array['river','lake','pond'], 'Денвере'),
  ('minneapolis', 'DXFJ', 'America/Chicago', 'fresh', 'frame_som', array['river','lake','pond'], 'Миннеаполисе'),
  ('portland', 'DXFK', 'America/Los_Angeles', 'fresh', 'frame_som', array['river','lake','pond'], 'Портленде'),
  ('dallas', 'DXFL', 'America/Chicago', 'fresh', 'frame_som', array['river','lake','pond'], 'Далласе'),
  ('detroit', 'DXFM', 'America/Detroit', 'fresh', 'frame_som', array['river','lake','pond'], 'Детройте'),
  ('washington', 'DXFN', 'America/New_York', 'fresh', 'frame_som', array['river','lake','pond'], 'Вашингтоне'),
  ('atlanta', 'DXFO', 'America/New_York', 'fresh', 'frame_som', array['river','lake','pond'], 'Атланте'),
  ('nashville', 'DXFP', 'America/Chicago', 'fresh', 'frame_som', array['river','lake','pond'], 'Нэшвилле'),
  ('charleston', 'DXFQ', 'America/New_York', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Чарлстоне'),
  ('saltlake', 'DXFR', 'America/Denver', 'fresh', 'frame_som', array['river','lake','pond'], 'Солт-Лейк-Сити'),
  ('phoenix', 'DQC', 'America/Phoenix', 'fresh', 'frame_som', array['river','lake','pond'], 'Финиксе'),
  ('tunis', 'DSV', 'Africa/Tunis', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Тунисе'),
  ('sousse', 'DQA', 'Africa/Tunis', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Сусе'),
  ('djerba', 'DSB', 'Africa/Tunis', 'sea', 'frame_katran', array['sea','lake'], 'Джербе'),
  ('montevideo', 'DXFW', 'America/Montevideo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Монтевидео'),
  ('puntadeleste', 'DSD', 'America/Montevideo', 'sea', 'frame_katran', array['sea','river','lake'], 'Пунта-дель-Эсте'),
  ('manila', 'DXFY', 'Asia/Manila', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Маниле'),
  ('cebu', 'DXGA', 'Asia/Manila', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Себу'),
  ('elnido', 'DXGB', 'Asia/Manila', 'sea', 'frame_katran', array['sea','river'], 'Эль-Нидо'),
  ('boracay', 'DQQ', 'Asia/Manila', 'sea', 'frame_katran', array['sea','river','lake'], 'Боракае'),
  ('marseille', 'DXGD', 'Europe/Paris', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Марселе'),
  ('brestfr', 'DXGE', 'Europe/Paris', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Бресте (Франция)'),
  ('toulouse', 'DXGF', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Тулузе'),
  ('lille', 'DXGG', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Лилле'),
  ('annecy', 'DSC', 'Europe/Paris', 'fresh', 'frame_som', array['river','lake','pond'], 'Анси'),
  ('ajaccio', 'DSU', 'Europe/Paris', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Аяччо'),
  ('santiago', 'DSQ', 'America/Santiago', 'fresh', 'frame_som', array['river','lake','pond'], 'Сантьяго'),
  ('valparaiso', 'DQY', 'America/Santiago', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Вальпараисо'),
  ('puertomontt', 'DXGL', 'America/Santiago', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Пуэрто-Монте'),
  ('puntaarenas', 'DQO', 'America/Santiago', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Пунта-Аренасе'),
  ('colombo', 'DXGN', 'Asia/Colombo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Коломбо'),
  ('galle', 'DQL', 'Asia/Colombo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Галле'),
  ('trincomalee', 'DXGP', 'Asia/Colombo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Тринкомали'),
  ('guayaquil', 'DXGQ', 'America/Guayaquil', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Гуаякиле'),
  ('galapagos', 'DQE', 'Pacific/Galapagos', 'sea', 'frame_katran', array['sea','pond'], 'Галапагосах'),
  ('capetown', 'DSW', 'Africa/Johannesburg', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Кейптауне'),
  ('durban', 'DXGT', 'Africa/Johannesburg', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Дурбане'),
  ('johannesburg', 'DSL', 'Africa/Johannesburg', 'fresh', 'frame_som', array['river','lake','pond'], 'Йоханнесбурге'),
  ('portelizabeth', 'DSG', 'Africa/Johannesburg', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Порт-Элизабете'),
  ('montegobay', 'DQN', 'America/Jamaica', 'sea', 'frame_katran', array['sea','river','pond'], 'Монтего-Бее'),
  ('tokyo', 'DXGX', 'Asia/Tokyo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Токио'),
  ('osaka', 'DXGY', 'Asia/Tokyo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Осаке'),
  ('sapporo', 'DXHA', 'Asia/Tokyo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Саппоро'),
  ('fukuoka', 'DXHB', 'Asia/Tokyo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фукуоке'),
  ('hakodate', 'DXHC', 'Asia/Tokyo', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Хакодате'),
  ('naha', 'DSX', 'Asia/Tokyo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Нахе'),
  ('kyoto', 'DXHE', 'Asia/Tokyo', 'fresh', 'frame_som', array['river','lake','pond'], 'Киото'),
  ('hiroshima', 'DXHF', 'Asia/Tokyo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Хиросиме'),
  ('stanley', 'DXHG', 'Atlantic/Stanley', 'fresh', 'frame_som', array['sea','river','lake','pond'], 'Стэнли'),
  ('georgetown', 'DQJ', 'America/Guyana', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Джорджтауне'),
  ('male', 'DOC', 'Indian/Maldives', 'sea', 'frame_katran', array['sea'], 'Мале'),
  ('taipei', 'DXHJ', 'Asia/Taipei', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Тайбэе'),
  ('halong', 'DXHK', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Халонге'),
  ('phanthiet', 'DSF', 'Asia/Ho_Chi_Minh', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Фантхьете'),
  ('chania', 'DQV', 'Europe/Athens', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Ханье'),
  ('alexandria', 'DXHN', 'Africa/Cairo', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Александрии'),
  ('cairo', 'DSK', 'Africa/Cairo', 'fresh', 'frame_som', array['river','lake'], 'Каире'),
  ('hurghada', 'DQG', 'Africa/Cairo', 'sea', 'frame_katran', array['sea','lake','pond'], 'Хургаде'),
  ('sharm', 'DON', 'Africa/Cairo', 'sea', 'frame_katran', array['sea','lake'], 'Шарм-эш-Шейхе'),
  ('marsaalam', 'DOD', 'Africa/Cairo', 'sea', 'frame_katran', array['sea','lake'], 'Марса-Аламе'),
  ('mumbai', 'DXHS', 'Asia/Kolkata', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Мумбаи'),
  ('goa', 'DXHT', 'Asia/Kolkata', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Гоа'),
  ('hongkong', 'DXHU', 'Asia/Hong_Kong', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Гонконге'),
  ('shenzhen', 'DXHV', 'Asia/Shanghai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Шэньчжэне'),
  ('guangzhou', 'DXHW', 'Asia/Shanghai', 'fresh', 'frame_som', array['river','lake','pond'], 'Гуанчжоу'),
  ('macau', 'DXHX', 'Asia/Macau', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Макао'),
  ('hangzhou', 'DXHY', 'Asia/Shanghai', 'fresh', 'frame_som', array['river','lake','pond'], 'Ханчжоу'),
  ('shanghai', 'DXIA', 'Asia/Shanghai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Шанхае'),
  ('qingdao', 'DXIB', 'Asia/Shanghai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Циндао'),
  ('beijing', 'DXIC', 'Asia/Shanghai', 'fresh', 'frame_som', array['river','lake','pond'], 'Пекине'),
  ('dalian', 'DXID', 'Asia/Shanghai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Даляне'),
  ('harbin', 'DXIE', 'Asia/Shanghai', 'fresh', 'frame_som', array['river','lake','pond'], 'Харбине'),
  ('sanya', 'DXIF', 'Asia/Shanghai', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Санье'),
  ('kotakinabalu', 'DXIG', 'Asia/Kuching', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Кота-Кинабалу'),
  ('yangon', 'DXIH', 'Asia/Yangon', 'fresh', 'frame_som', array['river','lake','pond'], 'Янгоне'),
  ('pontadelgada', 'DOX', 'Atlantic/Azores', 'sea', 'frame_katran', array['sea','lake','pond'], 'Понта-Делгаде'),
  ('funchal', 'DOQ', 'Atlantic/Madeira', 'sea', 'frame_katran', array['sea','pond'], 'Фуншале'),
  ('busan', 'DXIK', 'Asia/Seoul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Пусане'),
  ('seoul', 'DXIL', 'Asia/Seoul', 'fresh', 'frame_som', array['river','lake','pond'], 'Сеуле'),
  ('jeju', 'DQU', 'Asia/Seoul', 'sea', 'frame_katran', array['sea','river','lake','pond'], 'Чеджу'),
  ('katowice', 'DXIN', 'Europe/Warsaw', 'fresh', 'frame_som', array['river','lake','pond'], 'Катовице')
on conflict (id) do nothing;

insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order)
select c.id || '_' || s.city, c.tier, c.name, c.description, c.metric, c.target, c.params, c.coin_reward, s.city, c.sort_order
from public.challenges c, unnest(array['sydney', 'melbourne', 'brisbane', 'goldcoast', 'perth', 'adelaide', 'cairns', 'darwin', 'hobart', 'ushuaia', 'mardelplata', 'nassau', 'belizecity', 'rio', 'florianopolis', 'salvador', 'recife', 'fortaleza', 'liverpool', 'edinburgh', 'glasgow', 'aberdeen', 'inverness', 'cardiff', 'plymouth', 'brighton', 'belfast', 'caracas', 'dili', 'portauprince', 'roatan', 'puntacana', 'santodomingo', 'telaviv', 'haifa', 'jakarta', 'bali', 'lombok', 'rajaampat', 'dublin', 'galway', 'cork', 'reykjavik', 'laspalmas', 'sansebastian', 'ibiza', 'vancouver', 'halifax', 'doha', 'cartagena', 'tamarindo', 'havana', 'varadero', 'nosybe', 'casablanca', 'agadir', 'tangier', 'essaouira', 'puertovallarta', 'playadelcarmen', 'auckland', 'wellington', 'christchurch', 'dubai', 'abudhabi', 'fujairah', 'muscat', 'panama', 'portmoresby', 'lima', 'sanjuan', 'kyrenia', 'paramaribo', 'newyork', 'miami', 'losangeles', 'sanfrancisco', 'seattle', 'boston', 'houston', 'neworleans', 'sandiego', 'anchorage', 'honolulu', 'tampa', 'charleston', 'tunis', 'sousse', 'montevideo', 'puntadeleste', 'manila', 'cebu', 'elnido', 'boracay', 'marseille', 'brestfr', 'ajaccio', 'valparaiso', 'puertomontt', 'puntaarenas', 'colombo', 'galle', 'trincomalee', 'guayaquil', 'capetown', 'durban', 'portelizabeth', 'montegobay', 'tokyo', 'osaka', 'sapporo', 'fukuoka', 'hakodate', 'naha', 'hiroshima', 'stanley', 'georgetown', 'taipei', 'halong', 'phanthiet', 'chania', 'alexandria', 'mumbai', 'goa', 'hongkong', 'shenzhen', 'macau', 'shanghai', 'qingdao', 'dalian', 'sanya', 'kotakinabalu', 'busan', 'jeju']) as s(city)
where c.id = 'dvustihiynik'
on conflict (id) do nothing;
-- Сектора города «male» (154 штук, id DOC001…DOC154), 18.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs male, предпросмотр map_male.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":3.89,"w":73.18,"n":4.52,"e":73.83}):
-- 0.0031237460876719033° по долготе, 0.0031153371245044455° по широте, шаг 0.0046856191315078552 / 0.0053959221823472285.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_male_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'DOC' || lpad((0 + p.n)::text, 3, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472285::float8 + 3.8800000000000003::float8 + 0.0039426301503394101::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736143::float8 else 0 end as lat,
    p.gx * 0.0046856191315078552::float8 + 73.170000000000002::float8 + 0.0046638512286970449::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  s47,59;s47,60;s48,58;s48,59;s48,60;s49,58;s49,59;s49,60;s50,56;s50,57;s50,58;s50,59;
  s51,56;s51,57;s52,55;s52,56;s52,57;s53,56;s53,57;s54,55;s54,56;s55,56;s55,57;s56,55;
  s56,56;s57,55;s57,56;s57,57;s58,54;s58,55;s58,56;s59,55;s59,56;s60,54;s60,55;s60,56;
  s61,54;s61,55;s61,56;s62,54;s62,55;s62,56;s63,54;s63,56;s63,57;s64,53;s64,54;s64,55;
  s64,56;s65,54;s65,55;s66,8;s66,9;s66,10;s67,9;s67,10;s67,11;s67,12;s68,10;s68,11;
  s68,12;s69,54;s70,53;s70,54;s70,55;s71,53;s71,55;s71,56;s72,21;s72,22;s72,53;s72,55;
  s73,20;s73,21;s73,22;s73,23;s73,24;s73,25;s73,53;s73,54;s73,55;s74,20;s74,21;s74,22;
  s74,23;s74,24;s74,25;s74,26;s74,54;s75,22;s75,23;s75,25;s75,26;s75,27;s75,28;s75,29;
  s75,30;s75,31;s75,32;s75,33;s75,55;s75,57;s75,58;s75,59;s75,60;s75,61;s76,23;s76,24;
  s76,25;s76,26;s76,27;s76,28;s76,29;s76,30;s76,31;s76,32;s76,33;s76,54;s76,62;s76,63;
  s77,26;s77,27;s77,28;s77,30;s77,31;s77,32;s77,33;s77,56;s77,61;s77,62;s77,63;s77,64;
  s77,65;s78,28;s78,29;s78,57;s78,58;s78,59;s78,60;s78,62;s78,63;s78,65;s78,66;s79,60;
  s79,61;s79,62;s79,63;s79,66;s79,67;s80,63;s80,64;s80,65;s80,66;s81,66
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'DOC001' and id <= 'DOC154' and length(id) = 6;
  if v_n <> 154 or abs(v_lat - 635.585657) > 0.001 or abs(v_lng - 11318.378371) > 0.001 then
    raise exception 'male: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 154 шт.: море 154, река 0, озеро 0, пруд 0;
-- сумма lat 635.585657, сумма lng 11318.378371.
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
  select format('cities=%s; w7_cfg=%s; DOC=%s corners_null=%s; bytes_new=%s bytes_old=%s; moscow_ms before=%s after=%s; sector_city(DOC001)=%s (DOA001)=%s; prefix_city(DXCE)=%s; backup_gone=%s; check=%s; dvust_male=%s; map_DOC=%s',
    (select count(*) from public.city_config),
    (select count(*) from public.city_config where prefix ~ '^D[OQSX]'),
    (select count(*) from public.territories t where substring(t.id,'^[A-Z]+')='DOC'),
    (select count(*) from public.territories t where substring(t.id,'^[A-Z]+')='DOC' and t.corners is null),
    (select round(avg(pg_column_size(t.*))) from public.territories t where substring(t.id,'^[A-Z]+')='DOC'),
    (select round(avg(pg_column_size(t.*))) from public.territories t where substring(t.id,'^[A-Z]+')='K'),
    (select ms from _dry_t where k='before'), (select ms from _dry_t where k='after'),
    public._sector_city('DOC001'), public._sector_city('DOA001'),
    public._prefix_city('DXCE'),
    to_regclass('public._corners_backup_2026_12_15') is null,
    (select pg_get_constraintdef(oid) from pg_constraint where conname='city_config_prefix_check'),
    (select count(*) from public.challenges where id = 'dvustihiynik_male'),
    (select count(*) from public.territories_with_stats where id >= 'DOC' and id < 'DOD')) into v;
  raise exception 'DRYRUN OK (откат): %', v;
end $dry$;
