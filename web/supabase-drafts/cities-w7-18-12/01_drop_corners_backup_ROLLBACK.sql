-- Откат 01: таблицу с данными не вернуть (это была копия углов). Углы любого сектора однозначно
-- считаются по его центру и сетке города (web/lib/data/hexGrid.ts, hexCorners); приложение так и делает.
-- Если углы снова понадобятся в базе, их пишут заново этой формулой, а не из резерва.
-- Пустая таблица той же формы (для скриптов, которые её ждут):
create table if not exists public._corners_backup_2026_12_15 (id text primary key, corners jsonb);
alter table public._corners_backup_2026_12_15 enable row level security;
revoke all on public._corners_backup_2026_12_15 from anon, authenticated;
