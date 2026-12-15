-- 15.12.2026 · Таблица секторов легче: углы шестиугольника не храним, индекс по типу убираем.
--
-- territories.corners (jsonb, 35 МБ из 74 МБ таблицы) был заполнен у 146 817 секторов из 484 960. Сверено
-- запросом: у всех 146 817 углы совпадают с формулой приложения (lib/data/hexGrid.ts hexCorners по центру и
-- сетке города), расхождение не больше 1e-6° (округление). Приложение рисует углы по центру само: файлы
-- секторов углов не несут с 22.11.2026, строки из базы без углов берут hexCorners (territories.ts,
-- territoryMerge.ts), превью «поделиться» берёт форму из файла (GuestShareScreen.tsx). Столбец остаётся (его
-- отдаёт представление territories_with_stats и пишет admin_add_territory), в нём просто null.
--
-- territories_kind_idx (16 МБ): за всё время 6 использований, все из ручных запросов в SQL; запросы приложения
-- ищут сектора по коду города (territories_city_owner_idx) или по коду сектора.
--
-- Рассылка «сектор изменился» (триггер rt_update → _rt_send_sectors) на время обновления выключена: иначе
-- 262 города получили бы событие без причины.
--
-- Копия углов для точного отката: public._corners_backup_2026_12_15 (без доступа из приложения). Удалить
-- через неделю, если всё в порядке. Место на диске освободит только 02_VACUUM_FULL.sql (отдельно, ночью).
set local lock_timeout = '3s';

create table public._corners_backup_2026_12_15 (id text primary key, corners jsonb not null);
alter table public._corners_backup_2026_12_15 enable row level security;
revoke all on public._corners_backup_2026_12_15 from anon, authenticated;
insert into public._corners_backup_2026_12_15 (id, corners)
  select id, corners from public.territories where corners is not null;

alter table public.territories disable trigger rt_update;
update public.territories set corners = null where corners is not null;
alter table public.territories enable trigger rt_update;

drop index if exists public.territories_kind_idx;
