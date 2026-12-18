-- Коды секторов: до 4 заглавных букв (18.12.2026, подготовка к 7-й волне городов).
-- Свободных двухбуквенных кодов осталось 4 (DO DQ DS DX): заняты все 26 первых букв.
-- Новые города получают коды DX + две буквы (DXAA, DXAB … DXZY, 650 мест), сектора DXAA0001 и т. д.
-- Последняя буква не Z: диапазон города в приложении — [код, код с последней буквой +1),
-- а после Z идёт «[», и такой диапазон в сортировке en_US пуст (см. sectorIdRange в web/lib/data/city.ts).
-- Что код одного города не начинается с кода другого, уже проверяет триггер city_config_prefix_guard.
begin;
alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{0,3}[A-Y]$');
commit;
