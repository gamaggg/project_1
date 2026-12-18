-- Сектора города «eilat» (88 штук, id DOA001…DOA088), 18.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs eilat, предпросмотр map_eilat.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":29.21,"w":34.55,"n":30.04,"e":35.34}):
-- 0.0035838232637452963° по долготе, 0.0031153371245044455° по широте, шаг 0.0053757348956179445 / 0.0053959221823472285.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_eilat_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'DOA' || lpad((0 + p.n)::text, 3, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472285::float8 + 29.199999999999999::float8 + 0.0041180697769168662::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736143::float8 else 0 end as lat,
    p.gx * 0.0053757348956179445::float8 + 34.539999999999999::float8 + 0.0045077502764642712::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  s50,36;s50,37;s50,38;s51,37;s51,38;s51,39;s51,40;s52,40;s53,41;s53,42;s53,43;s54,41;
  s54,42;s55,43;s56,43;s56,44;s57,44;s57,45;s57,46;s58,45;s58,46;s58,47;s58,48;s58,49;
  s59,50;s60,50;s60,51;s61,52;s62,52;s63,53;s64,53;s65,53;s66,53;s69,56;s70,57;s71,58;
  s71,59;s72,58;s72,59;s73,60;s73,61;s74,60;s74,62;s75,63;s76,63;s76,64;s77,64;s77,65;
  s78,64;s78,65;s79,64;s79,65;p79,66;p79,68;p79,69;s80,63;s80,64;p80,65;p80,66;s81,63;
  l81,64;l81,65;l81,66;s82,62;l82,63;l82,64;l82,65;s83,62;l83,63;l83,64;l83,65;p83,75;
  s84,60;s84,61;l84,78;l84,79;s85,59;s85,60;s85,61;l85,78;l85,79;l85,80;l86,79;l86,80;
  l88,102;l88,103;l89,103;l89,104
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'DOA001' and id <= 'DOA088' and length(id) = 6;
  if v_n <> 88 or abs(v_lat - 2597.986112) > 0.001 or abs(v_lng - 3073.627916) > 0.001 then
    raise exception 'eilat: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 88 шт.: море 62, река 0, озеро 20, пруд 6;
-- сумма lat 2597.986112, сумма lng 3073.627916.
