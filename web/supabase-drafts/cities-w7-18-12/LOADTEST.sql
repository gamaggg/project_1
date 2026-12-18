-- Нагрузочный тест 7-й волны (18.12.2026): +214 городов и 339917 пробных секторов на живой базе.
-- Всё в одном блоке DO, который в конце бросает исключение: база откатывается целиком.
-- Замеры до и после (лучший из 2): карта города, как её просит приложение (гость и игрок со своими секторами),
-- удалённые сектора, задачи cron, частые RPC. Сайд-эффекты каждого замера откатываются (подтранзакция).
do $all$
declare v_uid uuid; t0 timestamptz; v_rows0 bigint; v_size0 bigint; v_ins_ms numeric; v_an_ms numeric; v_cfg_ms numeric; l text; v_seq text := ''; v_out jsonb; v_cnt jsonb;
begin
  perform set_config('statement_timeout', '0', true);
  create temp table _lt(phase text, name text, ms numeric, err text) on commit drop;
  create temp table _lq(name text, grp text, q text) on commit drop;
  insert into _lq values
  ('map_M_anon', 'a', $q$select count(*) from (select id from public.territories_with_stats where id >= 'M' and id < 'N' and (touched or created_at > '2026-12-15') order by id limit 1000) x$q$),
  ('map_M_user', 'a', $q$select count(*) from (select id from public.territories_with_stats where ((id >= 'M' and id < 'N' and (touched or created_at > '2026-12-15')) or owner_id = '%UID%') order by id limit 1000) x$q$),
  ('del_M', 'a', $q$select count(*) from (select id from public.territories_with_stats where is_deleted and id >= 'M' and id < 'N' order by id limit 1000) x$q$),
  ('map_tokyo_anon', 'a', $q$select count(*) from (select id from public.territories_with_stats where id >= 'DXGX' and id < 'DXGY' and (touched or created_at > '2026-12-19') order by id limit 1000) x$q$),
  ('map_tokyo_user', 'a', $q$select count(*) from (select id from public.territories_with_stats where ((id >= 'DXGX' and id < 'DXGY' and (touched or created_at > '2026-12-19')) or owner_id = '%UID%') order by id limit 1000) x$q$),
  ('map_male_anon', 'a', $q$select count(*) from (select id from public.territories_with_stats where id >= 'DOC' and id < 'DOD' and (touched or created_at > '2026-12-19') order by id limit 1000) x$q$),
  ('legends15', 'a', $q$select public.refresh_sector_legends(15)$q$),
  ('legends_daily', 'a', $q$select public.refresh_sector_legends(null)$q$),
  ('city_cron_tick', 'c', $q$select public.city_cron_tick()$q$),
  ('rating_moscow', 'a', $q$select public.rating_tick('moscow')$q$),
  ('clan_race_moscow', 'a', $q$select public.clan_race_tick('moscow')$q$),
  ('clan_rent', 'a', $q$select public.clan_rent_tick()$q$),
  ('settle_hot', 'a', $q$select public.settle_hot_sectors()$q$),
  ('abuse_scan', 'a', $q$select public.abuse_scan()$q$),
  ('health', 'c', $q$select public.system_health_tick()$q$),
  ('partner_expiry', 'a', $q$select public.partner_points_expiry_tick()$q$),
  ('remind_daily', 'a', $q$select public.remind_daily_rewards()$q$),
  ('clan_hq', 'a', $q$select public.clan_hq_tick()$q$),
  ('clan_build', 'a', $q$select public.clan_build_tick()$q$),
  ('clan_buff', 'a', $q$select public.clan_buff_tick()$q$),
  ('feed_moscow', 'a', $q$select count(*) from public.get_city_feed('moscow')$q$),
  ('clan_bases', 'a', $q$select count(*) from public.get_clan_bases('moscow')$q$),
  ('leaderboard_M', 'a', $q$select count(*) from public.get_weekly_leaderboard(false, 10, 0, 'M', 'Europe/Moscow')$q$),
  ('week_recap', 'a', $q$select public.get_city_week_recap('moscow')$q$),
  ('sector_counts_M', 'a', $q$select count(*) from public._weekly_sector_counts(now() - interval '7 days', now(), 'M')$q$),
  ('insights', 'a', $q$select public.get_sector_insights('M0001')$q$),
  ('onboarding_due', 'a', $q$select count(*) from public.onboarding_due()$q$),
  ('perf_watch', 'a', $q$select public._perf_watch()$q$),
  ('prefix_city', 'c', $q$select public._prefix_city('DXCE')$q$);
  create function pg_temp.lt_run(p_phase text, p_uid uuid, p_grp text) returns void language plpgsql as $f$
  declare r record; t0 timestamptz; best numeric; e text; i int;
  begin
    for r in select name, replace(q, '%UID%', p_uid::text) q from _lq where p_grp = '*' or grp = p_grp loop
      best := 1e9; e := null;
      for i in 1..2 loop
        begin
          t0 := clock_timestamp();
          execute r.q;
          best := least(best, extract(epoch from clock_timestamp() - t0) * 1000);
          raise exception 'lt_undo';
        exception when others then
          if sqlerrm <> 'lt_undo' then e := left(sqlerrm, 120); best := least(best, extract(epoch from clock_timestamp() - t0) * 1000); end if;
        end;
      end loop;
      insert into _lt values (p_phase, r.name, round(best, 1), e);
    end loop;
  end $f$;
  select owner_id into v_uid from public.territories t where substring(t.id, '^[A-Z]+') = 'M' and owner_id is not null group by owner_id order by count(*) desc limit 1;
  select count(*) into v_rows0 from public.territories; v_size0 := pg_total_relation_size('public.territories');
  perform pg_temp.lt_run('before', v_uid, '*');
  t0 := clock_timestamp();
  insert into public.territories (id, kind, lat, lng, corners, is_deleted)
  select c.p || lpad(j::text, c.w, '0'),
    (case when j <= c.s then 'sea' when j <= c.s + c.r then 'river' when j <= c.s + c.r + c.l then 'lake' else 'pond' end)::public.territory_kind,
    c.lat + (random() - 0.5) * 0.3, c.lng + (random() - 0.5) * 0.3, null, false
  from (values ('DXAA',4,1927,601,1007,287,-33.87,151.21),('DXAB',4,1009,206,530,241,-37.81,144.96),('DXAC',4,2103,563,1160,361,-27.47,153.03),('DXAD',4,1984,623,1041,287,-28.02,153.4),('DXAE',4,1027,312,380,290,-31.95,115.86),('DXAF',4,1022,284,432,295,-34.93,138.6),('DSJ',3,796,369,277,146,-16.92,145.77),('DXAH',4,1199,1081,82,29,-12.46,130.84),('DXAI',4,1574,1004,535,31,-42.88,147.33),('DXAJ',4,1437,0,1159,259,-34.6,-58.38),('DSO',3,834,197,251,383,-54.8,-68.3),('DXAL',4,1549,0,738,811,-41.13,-71.31),('DOV',3,366,194,77,93,-38.005,-57.543),('DXAN',4,2751,0,1733,1014,-32.946,-60.639),('DOP',3,326,0,271,50,-32.889,-68.845),('DOY',3,375,244,29,86,25.048,-77.355),('DSI',3,774,765,0,6,26.23,50.59),('DXAR',4,1439,613,345,471,17.5,-88.2),('DSE',3,729,0,557,171,-16.5,-68.15),('DXAT',4,2009,571,1221,211,-22.91,-43.17),('DXAU',4,2745,0,1521,1182,-23.55,-46.63),('DXAV',4,2792,0,1809,964,-3.12,-60.02),('DXAW',4,2416,859,1415,130,-27.6,-48.55),('DXAX',4,2235,1495,411,268,-12.97,-38.5),('DXAY',4,2559,311,1816,410,-8.048,-34.877),('DXBA',4,1328,206,550,463,-3.732,-38.527),('DXBB',4,1718,0,531,1180,-25.547,-54.588),('DXBC',4,2358,0,1419,923,-30.035,-51.218),('DXBD',4,969,0,654,301,-15.794,-47.882),('DXBE',4,2545,0,2164,228,51.51,-0.13),('DXBF',4,1998,0,1588,401,53.48,-2.24),('DXBG',4,1440,498,856,70,53.41,-2.98),('DXBH',4,2023,0,1839,146,52.49,-1.89),('DXBI',4,1815,397,1167,209,55.95,-3.19),('DXBJ',4,2718,269,1968,471,55.86,-4.25),('DST',3,866,201,632,20,57.15,-2.09),('DXBL',4,2065,442,1216,401,57.48,-4.22),('DXBM',4,2077,491,1496,78,51.48,-3.18),('DXBN',4,1739,510,1101,123,50.38,-4.14),('DSS',3,860,199,610,40,50.82,-0.14),('DXBP',4,1704,564,794,331,54.597,-5.93),('DXBQ',4,970,254,659,46,10.48,-66.9),('DXBR',4,1324,305,989,27,-8.56,125.57),('DXBS',4,2165,474,1519,168,18.54,-72.34),('DXBT',4,973,0,888,83,14.63,-90.51),('DQT',3,640,465,170,5,16.32,-86.54),('DQK',3,497,226,228,27,18.58,-68.4),('DXBW',4,965,189,708,61,18.49,-69.93),('DOK',3,273,152,62,53,32.08,34.78),('DOS',3,348,167,91,89,32.79,34.99),('DOA',3,88,62,0,20,29.56,34.95),('DQF',3,451,0,236,215,32.79,35.53),('DXCC',4,2297,263,1800,216,-6.21,106.85),('DSP',3,836,473,350,8,-8.65,115.22),('DXCE',4,942,467,377,97,-8.583,116.117),('DXCF',4,1124,1102,22,0,-0.43,130.82),('DXCG',4,2119,449,1481,152,53.35,-6.26),('DXCH',4,1852,491,743,613,53.27,-9.05),('DXCI',4,1937,645,1163,121,51.9,-8.47),('DXCJ',4,2240,992,691,534,64.15,-21.94),('DOO',3,309,300,0,0,28.47,-16.25),('DOU',3,357,305,14,29,28.12,-15.43),('DXCM',4,1157,200,927,29,43.318,-1.981),('DQM',3,520,478,5,23,38.909,1.433),('DXCO',4,1541,0,1429,87,41.649,-0.889),('DXCP',4,1441,0,1029,379,43.65,-79.38),('DXCQ',4,1823,842,798,171,49.28,-123.12),('DXCR',4,3579,0,2883,668,45.5,-73.57),('DXCS',4,1570,0,977,386,51.05,-114.07),('DXCT',4,3268,921,132,2164,44.65,-63.58),('DXCU',4,2330,0,1557,756,45.42,-75.7),('DXCV',4,3414,0,2934,435,46.813,-71.208),('DXCW',4,1345,0,1133,112,49.895,-97.138),('DXCX',4,1585,0,650,787,53.546,-113.494),('DQH',3,464,450,1,12,25.29,51.53),('DXDA',4,1572,0,1333,212,4.71,-74.07),('DXDB',4,2348,820,375,1093,10.39,-75.51),('DXDC',4,1454,0,1316,127,6.244,-75.581),('DXDD',4,3686,0,3635,51,9.93,-84.08),('DXDE',4,1079,220,850,9,10.3,-85.84),('DSH',3,746,214,199,330,23.11,-82.37),('DQW',3,654,485,89,80,23.15,-81.25),('DXDH',4,1133,0,1030,93,-18.88,47.51),('DXDI',4,1323,960,222,132,-13.33,48.27),('DOT',3,354,235,66,48,33.57,-7.59),('DOM',3,285,0,254,28,31.63,-8),('DOR',3,347,156,187,3,30.43,-9.6),('DSA',3,692,234,291,167,35.76,-5.83),('DOI',3,251,194,4,48,31.513,-9.77),('DSR',3,855,0,688,122,19.43,-99.13),('DQI',3,491,358,0,127,21.16,-86.85),('DOE',3,207,196,0,11,22.89,-109.91),('DQX',3,679,259,397,12,20.65,-105.23),('DQB',3,394,338,2,50,20.629,-87.073),('DOW',3,366,355,0,9,24.142,-110.313),('DSM',3,824,0,406,418,11.93,-85.96),('DXDV',4,2528,2147,282,88,-36.85,174.76),('DXDW',4,1190,645,437,102,-41.29,174.78),('DXDX',4,1618,565,812,217,-43.53,172.64),('DXDY',4,1177,0,719,458,-45.03,168.66),('DSN',3,828,0,437,391,-38.686,176.07),('DXEB',4,994,872,9,75,25.2,55.27),('DXEC',4,1952,1847,84,17,24.45,54.38),('DOH',3,223,192,2,26,25.13,56.33),('DQD',3,411,390,0,19,25.79,55.94),('DOL',3,283,245,6,23,23.59,58.41),('DOF',3,212,190,0,21,17.02,54.09),('DXEH',4,1783,334,881,555,8.98,-79.52),('DXEI',4,1127,435,511,179,-9.44,147.18),('DXEJ',4,1355,0,1124,218,-25.264,-57.576),('DQP',3,603,293,292,12,-12.05,-77.04),('DXEL',4,1761,0,1527,210,-3.75,-73.25),('DXEM',4,965,0,263,702,-15.84,-70.02),('DXEN',4,1766,247,1323,194,18.466,-66.106),('DXEO',4,2956,0,2485,467,13.69,-89.19),('DOG',3,222,198,20,4,35.34,33.32),('DOJ',3,260,259,0,1,35.12,33.94),('DXER',4,1320,210,848,205,5.85,-55.2),('DXES',4,4393,2185,1406,698,40.71,-74.01),('DXET',4,2179,463,646,1070,25.76,-80.19),('DSY',3,935,295,462,150,34.05,-118.24),('DXEV',4,1977,1201,342,411,37.77,-122.42),('DXEW',4,2842,1507,702,617,47.61,-122.33),('DXEX',4,1936,0,1170,718,41.88,-87.63),('DXEY',4,2668,619,1160,877,42.36,-71.06),('DXFA',4,3624,182,2742,679,29.76,-95.37),('DXFB',4,7707,486,2534,4597,29.95,-90.07),('DXFC',4,1211,388,406,367,32.72,-117.16),('DXFD',4,1760,628,464,619,61.22,-149.9),('DQS',3,626,455,112,45,21.31,-157.86),('DXFF',4,3232,1503,624,1007,27.95,-82.46),('DQR',3,613,580,0,32,24.56,-81.78),('DOB',3,112,0,0,107,36.17,-115.14),('DXFI',4,1115,0,517,542,39.74,-104.99),('DXFJ',4,3003,0,973,2000,44.98,-93.27),('DXFK',4,2093,0,1748,312,45.505,-122.675),('DXFL',4,3142,0,2250,865,32.777,-96.797),('DXFM',4,2067,0,1204,853,42.331,-83.046),('DXFN',4,1634,0,1317,313,38.907,-77.037),('DXFO',4,1324,0,690,596,33.749,-84.388),('DXFP',4,1839,0,1074,745,36.163,-86.781),('DXFQ',4,3246,370,2011,821,32.777,-79.931),('DXFR',4,1398,0,599,765,40.761,-111.891),('DQC',3,405,0,243,138,33.448,-112.074),('DSV',3,881,319,193,362,36.81,10.18),('DQA',3,380,201,91,82,35.83,10.64),('DSB',3,692,691,0,1,33.81,10.85),('DXFW',4,1247,323,861,46,-34.901,-56.165),('DSD',3,719,203,325,191,-34.962,-54.951),('DXFY',4,3209,311,2630,261,14.6,120.98),('DXGA',4,1723,706,967,45,10.32,123.89),('DXGB',4,1319,1290,29,0,11.18,119.39),('DQQ',3,604,452,150,2,11.967,121.925),('DXGD',4,1584,476,993,107,43.3,5.37),('DXGE',4,1245,993,222,26,48.39,-4.49),('DXGF',4,1485,0,1219,252,43.6,1.44),('DXGG',4,1776,0,1620,85,50.63,3.06),('DSC',3,695,0,551,143,45.9,6.13),('DSU',3,877,432,431,13,41.919,8.739),('DSQ',3,847,0,797,37,-33.45,-70.67),('DQY',3,688,312,259,106,-33.05,-71.62),('DXGL',4,1633,515,837,275,-41.47,-72.94),('DQO',3,598,396,133,67,-53.163,-70.917),('DXGN',4,1004,264,662,74,6.93,79.86),('DQL',3,504,192,139,170,6.03,80.22),('DXGP',4,1406,320,179,898,8.587,81.215),('DXGQ',4,3151,1237,1539,356,-2.17,-79.92),('DQE',3,445,444,0,0,-0.743,-90.313),('DSW',3,897,410,365,101,-33.92,18.42),('DXGT',4,1320,202,969,144,-29.86,31.02),('DSL',3,820,0,574,203,-26.2,28.05),('DSG',3,735,246,425,60,-33.96,25.6),('DQN',3,520,246,272,0,18.471,-77.919),('DXGX',4,6270,766,5290,145,35.68,139.69),('DXGY',4,5805,622,5047,117,34.69,135.5),('DXHA',4,3725,272,3166,266,43.06,141.35),('DXHB',4,3893,534,3207,120,33.59,130.4),('DXHC',4,991,383,536,71,41.77,140.73),('DSX',3,907,735,164,7,26.21,127.68),('DXHE',4,6800,0,6466,285,35.012,135.768),('DXHF',4,8359,1275,6949,128,34.385,132.455),('DXHG',4,1246,1083,73,86,-51.69,-57.86),('DQJ',3,494,172,310,11,6.8,-58.16),('DOC',3,154,154,0,0,4.18,73.51),('DXHJ',4,2862,390,2239,183,25.033,121.565),('DXHK',4,2279,1368,537,358,20.95,107.08),('DSF',3,730,193,379,155,10.933,108.1),('DQV',3,647,569,61,13,35.514,24.018),('DXHN',4,961,328,173,454,31.2,29.92),('DSK',3,806,0,729,77,30.04,31.24),('DQG',3,456,414,0,36,27.26,33.81),('DON',3,287,285,0,2,27.92,34.33),('DOD',3,170,155,0,15,25.07,34.89),('DXHS',4,2297,578,1314,325,19.08,72.88),('DXHT',4,2056,278,1381,362,15.5,73.83),('DXHU',4,1598,1405,33,131,22.32,114.17),('DXHV',4,2405,504,970,823,22.54,114.06),('DXHW',4,4790,0,4042,628,23.13,113.26),('DXHX',4,1872,762,887,208,22.199,113.544),('DXHY',4,3934,0,3287,624,30.274,120.155),('DXIA',4,5585,578,4007,835,31.23,121.47),('DXIB',4,1470,559,612,283,36.07,120.38),('DXIC',4,3378,0,2946,348,39.9,116.4),('DXID',4,1122,760,109,238,38.91,121.6),('DXIE',4,1828,0,1281,502,45.8,126.53),('DXIF',4,1000,331,297,359,18.25,109.51),('DXIG',4,1419,337,881,184,5.98,116.073),('DXIH',4,1610,0,1358,202,16.84,96.173),('DOX',3,367,316,0,37,37.742,-25.676),('DOQ',3,326,320,0,0,32.65,-16.91),('DXIK',4,1432,572,769,75,35.18,129.08),('DXIL',4,2959,0,2326,557,37.57,126.98),('DQU',3,642,453,169,17,33.5,126.53),('DXIN',4,1682,0,1325,319,50.26,19.02)) as c(p, w, n, s, r, l, lat, lng), generate_series(1, c.n) j;
  v_ins_ms := round(extract(epoch from clock_timestamp() - t0) * 1000);
  t0 := clock_timestamp();
  analyze public.territories;
  v_an_ms := round(extract(epoch from clock_timestamp() - t0) * 1000);
  perform pg_temp.lt_run('after', v_uid, 'a');
  -- Последние секунды: города и правило кодов (блокирует city_config до отката, поэтому только быстрые замеры).
  perform set_config('lock_timeout', '3s', true);
  t0 := clock_timestamp();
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
-- Нужно: 02_prefix_up_to_4_letters.sql этой папки (коды до 4 букв; без него вставка упадёт на проверке кода), cities-prep-11-12/02 (общий cron).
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

  perform set_config('lock_timeout', '0', true);
  perform pg_temp.lt_run('after', v_uid, 'c');
  v_cfg_ms := round(extract(epoch from clock_timestamp() - t0) * 1000);
  for l in execute 'explain select id from public.territories_with_stats where ((id >= ''M'' and id < ''N'' and (touched or created_at > ''2026-12-15'')) or owner_id = ''' || v_uid || ''') order by id limit 1000' loop
    if l ~* 'seq scan on territories' then v_seq := v_seq || ' map_M_user:' || trim(l); end if;
  end loop;
  for l in execute 'explain select id from public.territories_with_stats where ((id >= ''DXGX'' and id < ''DXGY'' and (touched or created_at > ''2026-12-19'')) or owner_id = ''' || v_uid || ''') order by id limit 1000' loop
    if l ~* 'seq scan on territories' then v_seq := v_seq || ' map_tokyo_user:' || trim(l); end if;
  end loop;
  select jsonb_object_agg(b.name, jsonb_build_array(b.ms, a.ms) || case when coalesce(a.err, b.err) is null then '[]'::jsonb else jsonb_build_array(coalesce(a.err, b.err)) end) into v_out
  from _lt b join _lt a on a.name = b.name and a.phase = 'after' where b.phase = 'before';
  select jsonb_build_object('cities', (select count(*) from public.city_config), 'tokyo_range', (select count(*) from public.territories where id >= 'DXGX' and id < 'DXGY'),
    'male_range', (select count(*) from public.territories where id >= 'DOC' and id < 'DOD')) into v_cnt;
  raise exception 'LOADTEST (откат) rows % -> %, size % -> % MB, insert % ms, analyze % ms, city_config locked % ms, seq_scans:%, counts %, ms [до, после]: %',
    v_rows0, (select count(*) from public.territories), round(v_size0 / 1048576.0), round(pg_total_relation_size('public.territories') / 1048576.0),
    v_ins_ms, v_an_ms, v_cfg_ms, coalesce(nullif(v_seq, ''), ' нет'), v_cnt, v_out;
end $all$;
