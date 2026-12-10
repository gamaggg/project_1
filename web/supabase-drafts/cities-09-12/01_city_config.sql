-- Новые города (09.12.2026): Краснодар, Баку, Гянджа, Кусары/Куба. Новая страна в приложении — Азербайджан.
-- Строка в city_config — всё, что нужно функциям базы (префикс секторов, часовой пояс, тема видов,
-- рамка джекпота, виды воды, название в предложном падеже).
--   Краснодар (R) — как Москва (fresh, рамка «Сом»), Europe/Moscow.
--   Баку (U)      — как Батуми (sea, рамка «Катран»): Каспий и реки, озёр нет. Asia/Baku (UTC+4, как Тбилиси).
--   Гянджа (G), «Кусары/Куба» (Q) — как Тбилиси (fresh, рамка «Сом», пресноводные виды). Asia/Baku.
-- Баку — та же карточка «Двустихийник» (улов в море и на реке), что у других морских городов.
-- Откат: 01_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('krasnodar', 'R', 'Europe/Moscow', 'fresh', 'frame_som',    array['river','lake','pond'], 'Краснодаре'),
  ('baku',      'U', 'Asia/Baku',     'sea',   'frame_katran', array['sea','river'],         'Баку'),
  ('ganja',     'G', 'Asia/Baku',     'fresh', 'frame_som',    array['river','lake','pond'], 'Гяндже'),
  ('qusar',     'Q', 'Asia/Baku',     'fresh', 'frame_som',    array['river','lake','pond'], 'Кусарах/Кубе')
on conflict (id) do nothing;

insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order)
select c.id || '_baku', c.tier, c.name, c.description, c.metric, c.target, c.params, c.coin_reward, 'baku', c.sort_order
from public.challenges c
where c.id = 'dvustihiynik'
on conflict (id) do nothing;
