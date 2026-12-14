-- Сектора города «kemer» (84 штук, id LR0001…LR0084), 14.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs kemer, предпросмотр map_kemer.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":36.17,"w":30.06,"n":36.79,"e":30.93}):
-- 0.0038745006314865882° по долготе, 0.0031153371245044455° по широте, шаг 0.0058117509472298823 / 0.0053959221823472285.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_kemer_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'LR' || lpad((0 + p.n)::text, 4, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472285::float8 + 36.160000000000004::float8 + 0.0043385523326838760::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736143::float8 else 0 end as lat,
    p.gx * 0.0058117509472298823::float8 + 30.049999999999997::float8 + 0.0062128034841459484::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  p65,63;p71,61;s72,43;s72,44;s73,43;s73,44;s73,45;s73,46;s73,47;s73,50;s73,51;p73,63;
  s74,40;s74,41;s74,42;s74,46;s74,47;s74,48;s74,49;s74,50;s74,51;s75,39;s75,40;s75,48;
  s75,49;s75,51;s76,30;s76,37;s76,38;s76,50;s76,51;s77,30;s77,35;s77,36;s77,37;s77,38;
  s77,39;s77,51;s77,56;s77,57;s78,30;s78,31;s78,33;s78,34;s78,35;s78,36;s78,37;s78,51;
  s78,52;s78,53;s78,54;s78,55;s78,56;s78,57;s79,31;s79,34;s79,54;s79,55;s79,57;s79,58;
  s79,59;s80,31;s80,33;s80,57;s80,58;s80,59;s81,32;s81,33;s81,34;s81,60;s81,61;s82,32;
  s82,61;s82,62;s83,63;s83,64;s84,64;s84,65;s84,66;s85,66;s85,67;s86,66;s86,67;s88,68
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'LR0001' and id <= 'LR0084' and length(id) = 6;
  if v_n <> 84 or abs(v_lat - 3059.587776) > 0.001 or abs(v_lng - 2562.626115) > 0.001 then
    raise exception 'kemer: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 84 шт.: море 81, река 0, озеро 0, пруд 3;
-- сумма lat 3059.587776, сумма lng 2562.626115.
