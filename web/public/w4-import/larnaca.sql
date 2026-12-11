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
