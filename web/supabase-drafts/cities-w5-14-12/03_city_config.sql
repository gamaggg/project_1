-- Новые города (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (7).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и пресная вода: нет.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
  ('tula', 'DL', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Туле'),
  ('kaluga', 'DG', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Калуге'),
  ('tver', 'DV', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Твери'),
  ('yaroslavl', 'DY', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Ярославле'),
  ('ivanovo', 'DI', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Иванове'),
  ('vladimir', 'DW', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Владимире'),
  ('ryazan', 'DR', 'Europe/Moscow', 'fresh', 'frame_som', array['river','lake','pond'], 'Рязани')
on conflict (id) do nothing;
