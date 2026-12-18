-- Сектора города «marsaalam» (170 штук, id DOD001…DOD170), 18.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs marsaalam, предпросмотр map_marsaalam.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":24.75,"w":34.54,"n":25.39,"e":35.24}):
-- 0.0034393602318170142° по долготе, 0.0031153371245044447° по широте, шаг 0.0051590403477255213 / 0.0053959221823472268.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_marsaalam_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'DOD' || lpad((0 + p.n)::text, 3, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472268::float8 + 24.739999999999998::float8 + 0.0035467079679946112::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736134::float8 else 0 end as lat,
    p.gx * 0.0051590403477255213::float8 + 34.530000000000001::float8 + 0.0040262160069384767::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  l30,37;l30,38;l30,40;l30,41;l31,38;l31,39;l31,40;l31,41;l32,37;l32,38;l32,39;l32,40;
  l32,41;l33,40;l33,41;s39,111;s39,113;s40,109;s40,110;s40,111;s40,112;s40,113;s41,107;s41,108;
  s41,109;s41,110;s42,103;s42,104;s42,105;s42,106;s43,103;s43,104;s44,102;s45,101;s45,102;s46,100;
  s47,99;s47,100;s48,97;s48,98;s49,96;s49,97;s50,93;s50,94;s50,95;s51,88;s51,91;s51,92;
  s51,93;s51,94;s52,87;s52,88;s52,89;s52,90;s53,86;s53,87;s53,88;s54,86;s55,85;s55,86;
  s56,83;s56,84;s57,83;s58,82;s59,80;s59,81;s59,82;s60,79;s60,80;s61,77;s61,78;s61,79;
  s61,80;s62,75;s62,76;s62,77;s62,78;s63,74;s63,75;s64,72;s64,73;s64,74;s65,71;s65,72;
  s66,67;s66,68;s66,69;s66,70;s67,65;s67,66;s67,67;s67,68;s68,63;s68,64;s69,62;s69,63;
  s69,64;s70,61;s70,62;s71,60;s71,61;s72,57;s72,58;s72,59;s73,55;s73,56;s73,57;s74,53;
  s74,54;s74,55;s75,52;s75,53;s76,50;s76,51;s77,49;s77,50;s78,39;s78,40;s78,41;s78,42;
  s78,48;s78,49;s79,38;s79,39;s79,40;s79,42;s79,43;s79,44;s79,47;s79,48;s80,36;s80,37;
  s80,43;s80,44;s80,45;s80,46;s80,47;s81,36;s81,37;s82,35;s83,34;s83,35;s84,32;s84,33;
  s84,34;s85,31;s85,32;s86,29;s86,30;s87,29;s87,30;s88,22;s88,23;s88,24;s88,25;s88,26;
  s88,27;s88,28;s89,16;s89,17;s89,18;s89,19;s89,20;s89,21;s89,22;s89,23;s90,14;s90,15;
  s91,14;s92,13
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'DOD001' and id <= 'DOD170' and length(id) = 6;
  if v_n <> 170 or abs(v_lat - 4263.095197) > 0.001 or abs(v_lng - 5926.672341) > 0.001 then
    raise exception 'marsaalam: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 170 шт.: море 155, река 0, озеро 15, пруд 0;
-- сумма lat 4263.095197, сумма lng 5926.672341.
