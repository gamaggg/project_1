// Волна 4: черновик строк city_config (+ «Двустихийник» у городов с морем и рекой) для всех городов из meta.mjs,
// у которых готов hex_<город>.geojson. Пишет web/supabase-drafts/cities-w4/03_city_config.sql и _ROLLBACK.sql.
// Нужен применённый cities-prep-11-12/01 (двухбуквенные префиксы).
import fs from 'fs';
import { META } from './meta.mjs';
import { W4 } from './spec.mjs';

// node wave4/gen_config_sql.mjs [папка черновиков относительно web/supabase-drafts] [город …] — по умолчанию cities-w4 и все города.
const [DIRARG, ...IDS] = process.argv.slice(2);
const OUT = new URL(`../../../web/supabase-drafts/${DIRARG || 'cities-w4'}/`, import.meta.url);
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const kindsOf = (id) => {
  const feats = JSON.parse(fs.readFileSync(`hex_${id}.geojson`, 'utf8')).features;
  return ['sea', 'river', 'lake', 'pond'].filter((k) => feats.some((f) => f.properties.kind === k));
};
const ids = IDS.length ? IDS : Object.keys(META).filter((id) => fs.existsSync(`hex_${id}.geojson`));
const rows = ids.map((id) => {
  const m = META[id];
  const kinds = kindsOf(id);
  return { id, kinds, sql: `  (${q(id)}, ${q(W4[id].prefix)}, ${q(m.tz)}, ${q(m.theme)}, ${q(m.theme === 'sea' ? 'frame_katran' : 'frame_som')}, array[${kinds.map(q).join(',')}], ${q(m.ru[1])})` };
});
// Задание просит улов в море и на реке (метрика sea_and_river): нужны оба. До 14.12.2026 брали «море + любая пресная»,
// и Ларнака, Пальма, Кемер (без рек) получили невыполнимое задание.
const sea = rows.filter((r) => r.kinds.includes('sea') && r.kinds.includes('river')).map((r) => r.id);
const list = ids.map(q).join(', ');
fs.writeFileSync(new URL('03_city_config.sql', OUT), `-- Новые города (сгенерировано wave4/gen_config_sql.mjs): строки city_config новых городов (${ids.length}).
-- Префикс секторов, часовой пояс, тема видов (sea/fresh), рамка джекпота, виды воды (по готовой сетке), «в …».
-- Нужно: cities-prep-11-12/01 (двухбуквенные префиксы) и 02 (общий cron: новым городам свои задания не нужны).
-- «Двустихийник» (улов в море и на реке) — городам, где есть и море, и река: ${sea.join(', ') || 'нет'}.
-- Откат: 03_city_config_ROLLBACK.sql
insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in) values
${rows.map((r) => r.sql).join(',\n')}
on conflict (id) do nothing;
${sea.length ? `
insert into public.challenges (id, tier, name, description, metric, target, params, coin_reward, city_scope, sort_order)
select c.id || '_' || s.city, c.tier, c.name, c.description, c.metric, c.target, c.params, c.coin_reward, s.city, c.sort_order
from public.challenges c, unnest(array[${sea.map(q).join(', ')}]) as s(city)
where c.id = 'dvustihiynik'
on conflict (id) do nothing;
` : ''}`);
fs.writeFileSync(new URL('03_city_config_ROLLBACK.sql', OUT), `-- Откат 03_city_config.sql. Сначала откатить сектора (04_territories_*); игроков и кланов в этих городах
-- быть не должно (внешний ключ не даст удалить строку — это и есть защита).
delete from public.challenges c where c.city_scope in (${list}) and c.id like 'dvustihiynik\\_%'
  and not exists (select 1 from public.user_challenges uc where uc.challenge_id = c.id);
delete from public.city_config where id in (${list});
`);
console.log('03_city_config.sql:', ids.join(', '), '| sea+fresh:', sea.join(', '));
