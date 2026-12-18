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
