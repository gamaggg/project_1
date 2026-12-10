-- Виды рыб новых городов (09.12.2026). Строка вида принадлежит одному набору городов по окончанию ключа
-- (web/lib/data/species.ts: speciesOfCity, speciesBaseKey):
--   *_krd — Краснодар (кубанские виды, тихие: peaceful), к московскому набору;
--   *_az  — пресные воды Азербайджана (Баку, Гянджа, Кусары), freshwater;
--   *_csp — Каспий у Баку, marine.
-- Картинка и статистика игрока — по ключу без окончания: sazan_krd = sazan, chekhon_az = chekhon,
-- kutum_az и kutum_csp — один «Кутум». Рыбы, что уже есть у других городов (сазан, судак, окунь,
-- кефаль, морской бычок…), Азербайджан берёт теми же строками. Осетровых нет: в Азербайджане запрещены.
-- Монеты придумал Claude по просьбе владельца (09.12.2026). Картинки семи новых видов (тарань, рыбец, шемая,
-- храмуля, кутум, вобла, каспийская сельдь) владелец прислал 10.12: public/fish/<ключ>.webp и hd/.
-- Применять сразу после выкладки кода: старый speciesOfCity показывает виды по категории.
-- Откат: 02_species_ROLLBACK.sql
insert into public.species (key, name, category, sort_order, coin_value) values
  ('sazan_krd',             'Сазан',             'peaceful',   21, 100),
  ('chekhon_krd',           'Чехонь',            'peaceful',   22, 15),
  ('taran_krd',             'Тарань',            'peaceful',   23, 10),
  ('rybets_krd',            'Рыбец',             'peaceful',   24, 30),
  ('shemaya_krd',           'Шемая',             'peaceful',   25, 40),
  ('leshch_az',             'Лещ',               'freshwater', 0, 25),
  ('zherekh_az',            'Жерех',             'freshwater', 0, 75),
  ('chekhon_az',            'Чехонь',            'freshwater', 0, 15),
  ('khramulya_az',          'Храмуля',           'freshwater', 0, 30),
  ('shemaya_az',            'Шемая',             'freshwater', 0, 40),
  ('kutum_az',              'Кутум',             'freshwater', 0, 75),
  ('vobla_az',              'Вобла',             'freshwater', 0, 10),
  ('kutum_csp',             'Кутум',             'marine',     0, 75),
  ('vobla_csp',             'Вобла',             'marine',     0, 10),
  ('kaspiyskaya_selyd_csp', 'Каспийская сельдь', 'marine',     0, 15)
on conflict (key) do nothing;
