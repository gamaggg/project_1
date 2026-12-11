-- Пробный прогон: 01 (двухбуквенные префиксы) + 03 (55 городов) + 04 Ларнака, проверки, откат исключением.
-- Cities prep (11.12.2026), part 1 of 2: sector ids may start with a one- or two-letter city prefix.
-- 16 cities use one letter (A B E G K M N O P Q R S T U V Y); new cities get two letters, the first one
-- from the letters no city uses (C D F H I J L W X Z), e.g. CR0001. No prefix is the start of another,
-- so «id like prefix || '%'» names exactly one city.
--  * _sector_city(id) / _sector_prefix(id) replace _prefix_city(left(id, 1)) / left(id, 1);
--  * 16 functions rewritten in place (only the listed snippets, each count checked);
--  * city_config.prefix: 1–2 capital letters, and a guard that no prefix starts another;
--  * the rating-tick cron job's key range works for two letters.
-- Rollback: 01_two_letter_prefix_ROLLBACK.sql.

create or replace function public._sector_city(p_id text)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select coalesce((select c.id from public.city_config c where p_id like c.prefix || '%' order by length(c.prefix) desc limit 1), 'batumi')
$function$;

create or replace function public._sector_prefix(p_id text)
 returns text
 language sql
 stable
 set search_path to 'public'
as $function$
  select coalesce((select c.prefix from public.city_config c where p_id like c.prefix || '%' order by length(c.prefix) desc limit 1), left(p_id, 1))
$function$;

alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{1,2}$');

create or replace function public._city_config_prefix_guard()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if exists (select 1 from public.city_config c
             where c.id <> new.id and (new.prefix like c.prefix || '%' or c.prefix like new.prefix || '%')) then
    raise exception 'city prefix % overlaps another city''s prefix', new.prefix;
  end if;
  return new;
end
$function$;
revoke execute on function public._city_config_prefix_guard() from public, anon, authenticated;

create trigger city_config_prefix_guard
  before insert or update of prefix on public.city_config
  for each row execute function public._city_config_prefix_guard();

do $rewrite$
declare
  r record; v_fn text := null; v_def text; v_n int;
begin
  for r in
    select fn, old_text, new_text, cnt from (
    select * from (values
    (1, '_city_week_recap_more', 'left(c.territory_id, 1) = pfx.v', 'c.territory_id like pfx.v || ''%''', 1),
    (2, '_city_week_recap_more', 'left(a.territory_id, 1) = pfx.v', 'a.territory_id like pfx.v || ''%''', 1),
    (3, '_city_week_recap_more', 'left(t.id, 1) = pfx.v', 't.id like pfx.v || ''%''', 1),
    (4, '_clan_hq_attacker_clan', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (5, '_clan_member_left_shares', 'public._prefix_city(left(t.id, 1)) = new.city', 't.id like public._city_prefix(new.city) || ''%''', 1),
    (6, '_clan_week_events', '(select left(k.territory_id, 1) from public.catches k', '(select public._sector_prefix(k.territory_id) from public.catches k', 1),
    (7, '_geo_catch_bonus', 'public._prefix_city(left(new.territory_id, 1))', 'public._sector_city(new.territory_id)', 1),
    (8, 'admin_move_catch', 'if left(v_from, 1) <> left(p_territory_id, 1) then', 'if public._sector_city(v_from) <> public._sector_city(p_territory_id) then', 1),
    (9, 'admin_move_catch', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (10, 'admin_set_territory_kind', 'v_prefix text := left(p_territory_id, 1);', 'v_prefix text := public._sector_prefix(p_territory_id);', 1),
    (11, 'announce_hot_sectors', 'left(h.territory_id, 1) = public._city_prefix(p_city)', 'h.territory_id like public._city_prefix(p_city) || ''%''', 1),
    (12, 'confirm_catch', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (13, 'get_catch_comments', 'public._prefix_city(left(ck.territory_id, 1))', 'public._sector_city(ck.territory_id)', 1),
    (14, 'get_city_feed', 'public._prefix_city(left(c.territory_id, 1)) = p_city', 'c.territory_id like public._city_prefix(p_city) || ''%''', 1),
    (15, 'get_city_week_recap', 'left(c.territory_id, 1) = v_prefix', 'c.territory_id like v_prefix || ''%''', 2),
    (16, 'get_city_week_recap', 'left(a.territory_id, 1) = v_prefix', 'a.territory_id like v_prefix || ''%''', 2),
    (17, 'get_city_week_recap', 'left(k.territory_id, 1) = v_prefix', 'k.territory_id like v_prefix || ''%''', 1),
    (18, 'get_sector_insights', 'public._prefix_city(left(p_territory_id, 1))', 'public._sector_city(p_territory_id)', 1),
    (19, 'onboarding_due', 'left(t.id, 1) = public._city_prefix(o.city)', 't.id like public._city_prefix(o.city) || ''%''', 1),
    (20, 'onboarding_due', 'left(c.territory_id, 1) = public._city_prefix(o.city)', 'c.territory_id like public._city_prefix(o.city) || ''%''', 2),
    (21, 'onboarding_due', 'left(c2.territory_id, 1) = public._city_prefix(o.city)', 'c2.territory_id like public._city_prefix(o.city) || ''%''', 1),
    (22, 'onboarding_due', 'left(c3.territory_id, 1) = public._city_prefix(o.city)', 'c3.territory_id like public._city_prefix(o.city) || ''%''', 1),
    (23, 'queue_sector_forecast', 'left(x.tid, 1) = public._city_prefix(p_city)', 'x.tid like public._city_prefix(p_city) || ''%''', 1),
    (24, 'submit_geo_guess', 'left(id, 1) = public._city_prefix(v_city)', 'id like public._city_prefix(v_city) || ''%''', 1)
    ) as t(ord, fn, old_text, new_text, cnt)
    union all select 999, '~end', '', '', 0
    order by 1
    ) x
  loop
    if v_fn is not null and r.fn <> v_fn then
      execute v_def;  -- CREATE OR REPLACE from pg_get_functiondef: defaults, SECURITY DEFINER, search_path and grants stay
    end if;
    exit when r.fn = '~end';
    if r.fn is distinct from v_fn then
      v_fn := r.fn;
      v_def := pg_get_functiondef(('public.' || quote_ident(r.fn))::regproc);
    end if;
    v_n := (length(v_def) - length(replace(v_def, r.old_text, ''))) / length(r.old_text);
    if v_n <> r.cnt then
      raise exception '%: expected % of «%», found %', r.fn, r.cnt, r.old_text, v_n;
    end if;
    v_def := replace(v_def, r.old_text, r.new_text);
  end loop;
end
$rewrite$;

select cron.alter_job(j.jobid, command := $cmd$select public.rating_tick(c.id) from public.city_config c where exists (select 1 from public.catches k where k.caught_at >= now() - interval '8 days' and k.territory_id >= c.prefix and k.territory_id < left(c.prefix, -1) || chr(ascii(right(c.prefix, 1)) + 1));$cmd$)
from cron.job j where j.jobname = 'rating-tick';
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
-- Сектора города «larnaca» (134 штук, id ZL0001…ZL0134), 11.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs larnaca, предпросмотр map_larnaca.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":34.66,"w":33.36,"n":35.14,"e":33.88}):
-- 0.0037984926823776176° по долготе, 0.0031153371245044455° по широте, шаг 0.0056977390235664269 / 0.0053959221823472285.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_larnaca_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  (select jsonb_agg(jsonb_build_array(
            round((c.lat + 0.0031153371245044455 * sin(radians(60 * i)))::numeric, 6),
            round((c.lng + 0.0037984926823776176 * cos(radians(60 * i)))::numeric, 6)) order by i)
   from generate_series(0, 5) as i),
  false
from (
  select 'ZL' || lpad((0 + p.n)::text, 4, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472285::float8 + 34.649999999999999::float8 + 0.0044855407032010908::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736143::float8 else 0 end as lat,
    p.gx * 0.0056977390235664269::float8 + 33.350000000000001::float8 + 0.0050551354041607263::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  s11,20;s12,19;s12,20;s13,21;s14,20;s14,21;s15,21;s16,21;s17,22;s18,22;s19,22;s19,23;
  s20,22;s20,23;s21,23;s22,23;s23,23;s24,23;s25,23;s25,24;s25,25;s26,25;s27,26;s28,25;
  s28,26;s29,27;l29,39;l29,40;s30,27;s31,28;s31,29;s32,28;s32,29;s33,30;s34,30;s35,31;
  s36,31;s37,31;s38,31;s39,31;s40,31;s41,31;s42,30;s43,30;s44,30;s44,31;s44,32;s44,33;
  s45,34;s45,35;s46,35;s47,36;s47,37;p47,38;p47,39;s48,37;s48,38;p48,39;s49,38;s49,39;
  s49,41;s49,44;s49,47;s50,39;s50,40;s50,41;s50,43;s50,44;s50,45;s50,46;s50,47;s50,48;
  s50,52;s51,49;s51,50;s51,51;s51,52;s51,53;s51,54;s51,55;s52,54;s52,55;s52,56;s53,57;
  s54,57;s54,58;s55,58;s55,59;s56,58;s56,59;s57,59;s57,60;s58,59;s59,60;s60,60;s61,61;
  s62,60;s64,60;s66,60;s67,61;s68,60;s68,61;s69,61;s70,61;s71,61;s72,60;s73,61;s74,60;
  s75,60;s75,61;s76,60;s77,60;l77,73;s78,59;l78,72;l78,73;l78,74;s79,59;s79,60;l79,72;
  l79,73;l79,74;s80,59;l80,73;l80,74;s81,59;l81,74;l81,75;s82,58;s83,57;s83,58;s84,56;
  s87,54;s88,53
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'ZL0001' and id <= 'ZL0134' and length(id) = 6;
  if v_n <> 134 or abs(v_lat - 4675.868853) > 0.001 or abs(v_lng - 4507.712355) > 0.001 then
    raise exception 'larnaca: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 134 шт.: море 118, река 0, озеро 13, пруд 3;
-- сумма lat 4675.868853, сумма lng 4507.712355.
do $dry$
declare v text;
begin
  select format('cities=%s new=%s; dvust=%s; larnaca=%s kinds=%s; sector_city(ZL0001)=%s, (CR0001)=%s, (M0001)=%s, (B0001)=%s; prefix(HI0005)=%s; prefix_ck=%s',
    (select count(*) from public.city_config),
    (select count(*) from public.city_config where length(prefix)=2),
    (select count(*) from public.challenges where id like 'dvustihiynik_%'),
    (select count(*) from public.territories where id like 'ZL%'),
    (select string_agg(distinct kind::text, ',') from public.territories where id like 'ZL%'),
    public._sector_city('ZL0001'), public._sector_city('CR0001'), public._sector_city('M0001'), public._sector_city('B0001'),
    public._sector_prefix('HI0005'),
    (select pg_get_constraintdef(oid) from pg_constraint where conname='city_config_prefix_check')) into v;
  raise exception 'DRYRUN OK (откат): %', v;
end $dry$;
