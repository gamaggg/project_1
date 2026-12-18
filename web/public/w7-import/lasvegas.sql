-- Сектора города «lasvegas» (112 штук, id DOB001…DOB112), 18.12.2026.
-- Построены tools/fishing-hex (build_hex_city.mjs lasvegas, предпросмотр map_lasvegas.html) по правилам городов:
-- только берег, настоящие реки, без мелких ручьёв, без заповедников, военных зон, аэродромов и портов.
-- Углы в базу не пишутся (corners = null): приложение строит шестиугольник по центру (hexGrid.ts).
-- Каждая запись: вид воды (s — море, r — река, l — озеро, p — пруд) и узел сетки gx,gy. Центр и углы считаются
-- здесь по формулам сетки приложения (web/lib/data/hexGrid.ts, рамка {"s":35.85,"w":-115.75,"n":36.68,"e":-114.72}):
-- 0.0038638123488534534° по долготе, 0.0031153371245044451° по широте, шаг 0.0057957185232801797 / 0.0053959221823472276.
-- В конце — сверка: число секторов и сумма координат должны совпасть с посчитанными в tools/fishing-hex.
-- Откат: 04_territories_lasvegas_ROLLBACK.sql (пока на секторах нет уловов и владельцев).
insert into public.territories (id, kind, lat, lng, corners, is_deleted)
select c.id, c.kind::public.territory_kind, c.lat, c.lng,
  null::jsonb,
  false
from (
  select 'DOB' || lpad((0 + p.n)::text, 3, '0') as id,
    case p.k when 's' then 'sea' when 'r' then 'river' when 'l' then 'lake' else 'pond' end as kind,
    p.gy * 0.0053959221823472276::float8 + 35.840000000000003::float8 + 0.0041180697769134245::float8
      - case when ((p.gx % 2) + 2) % 2 = 1 then 0.0026979610911736138::float8 else 0 end as lat,
    p.gx * 0.0057957185232801797::float8 + -115.76000000000001::float8 + 0.0062831921664295897::float8 as lng
  from (
    select p.n, left(p.s, 1) as k, split_part(substr(p.s, 2), ',', 1)::int as gx, split_part(substr(p.s, 2), ',', 2)::int as gy
    from unnest(string_to_array(replace(replace('
  l80,54;l80,55;l81,54;l81,55;p82,68;p83,67;p83,68;l83,69;l84,67;l84,68;p84,69;p98,62;
  l121,36;l121,37;l142,48;l143,49;l143,50;l143,51;l144,49;l144,50;l144,51;l144,52;l145,50;l145,51;
  l145,52;l145,53;l146,50;l146,51;l146,52;l158,50;l158,51;l159,50;l159,51;l159,52;l160,48;l160,49;
  l160,50;l160,51;l160,52;l161,47;l161,48;l161,49;l161,50;l161,51;l161,52;l162,46;l162,47;l162,48;
  l162,49;l162,50;l163,46;l163,49;l163,50;l163,51;l164,44;l164,45;l164,46;l164,48;l164,49;l164,50;
  l164,51;l165,39;l165,40;l165,41;l165,42;l165,43;l165,45;l165,51;l166,37;l166,38;l166,42;l166,43;
  l166,44;l166,49;l166,50;l167,37;l167,38;l167,44;l167,45;l167,49;l167,50;l167,51;l168,36;l168,37;
  l168,46;l168,47;l168,48;l168,49;l168,50;l169,35;l169,36;l169,47;l169,48;l169,50;l170,47;l170,48;
  l170,49;l171,49;l171,50;l171,51;l172,50;l172,52;l173,50;l173,51;l173,52;l173,53;l174,52;l174,53;
  l175,52;l175,53;l176,51;l176,52
', E'\n', ''), ' ', ''), ';')) with ordinality as p(s, n)
  ) p
) c
on conflict (id) do nothing;

do $chk$
declare v_n int; v_lat float8; v_lng float8;
begin
  select count(*), sum(lat), sum(lng) into v_n, v_lat, v_lng from public.territories
  where id >= 'DOB001' and id <= 'DOB112' and length(id) = 6;
  if v_n <> 112 or abs(v_lat - 4044.178326) > 0.001 or abs(v_lng - -12864.758902) > 0.001 then
    raise exception 'lasvegas: сверка не сошлась: % шт., сумма lat %, lng %', v_n, v_lat, v_lng;
  end if;
end $chk$;
-- Контрольные числа: 112 шт.: море 0, река 0, озеро 107, пруд 5;
-- сумма lat 4044.178326, сумма lng -12864.758902.
