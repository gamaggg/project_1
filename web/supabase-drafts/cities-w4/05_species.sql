-- Виды рыб новых городов волны 4 (12.12.2026). Картинки владелец прислал 12.12 (fish_illustrations/fish_set_15 2),
-- в приложении: public/fish/<ключ без окончания>.webp и hd/.
-- Строки *_w4 видят только города из EXTRA_SPECIES (web/lib/data/species.ts); *_w4b — та же рыба в другой паре
-- категорий (пиленгас: морской в Крыму, мирный в Ростове). Кроме них города берут готовые строки других городов
-- (sazan_krd, chekhon_krd, rybets_krd, khramulya_az) — их в базе не трогаем.
-- Монеты — предложение Claude по образцу похожих рыб, владелец утверждает.
-- Применять после выкладки кода: старый speciesOfCity показал бы новые строки по категории всем городам.
-- Откат: 05_species_ROLLBACK.sql
insert into public.species (key, name, category, sort_order, coin_value) values
  ('pilengas_w4',  'Пиленгас',               'marine',     0,  40),
  ('pilengas_w4b', 'Пиленгас',               'peaceful',   31, 40),
  ('glossa_w4',    'Глосса',                 'marine',     0,  50),
  ('dorada_w4',    'Дорада',                 'marine',     0,  100),
  ('sarg_w4',      'Сарг',                   'marine',     0,  50),
  ('barrakuda_w4', 'Барракуда',              'marine',     0,  100),
  ('skumbriya_w4', 'Скумбрия',               'marine',     0,  25),
  ('kharius_w4',   'Хариус',                 'predator',   32, 100),
  ('lenok_w4',     'Ленок',                  'predator',   33, 100),
  ('treska_w4',    'Треска',                 'predator',   34, 75),
  ('pelyad_w4',    'Пелядь',                 'peaceful',   35, 50),
  ('ripus_w4',     'Рипус',                  'peaceful',   36, 25),
  ('omul_w4',      'Омуль',                  'peaceful',   37, 75),
  ('vobla_w4',     'Вобла',                  'peaceful',   38, 10),
  ('marinka_w4',   'Маринка',                'freshwater', 0,  50),
  ('zmeegolov_w4', 'Змееголов',              'freshwater', 0,  100),
  ('chebachok_w4', 'Чебачок иссык-кульский', 'freshwater', 0,  5),
  ('sig_w4',       'Сиг',                    'freshwater', 0,  75)
on conflict (key) do nothing;
