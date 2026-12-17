-- 17.12.2026: «Сбор» клана — цена 400 монет общака (было 300), «иду» нужно минимум от 2 участников (было 3). Решение владельца.
-- Меняется только строка настроек; функции читают её при каждом вызове (clan_buff_launch — цену, clan_buff_tick,
-- _clan_buff_bonus, _clan_buff_on_at — порог). Схема, права, DEFAULT не меняются.
-- Осторожно: clan_buff_tick возвращает при отмене ТЕКУЩУЮ цену. Применять, когда нет запланированных сборов
-- (проверка ниже), иначе сбор за 300, отменённый после правки, вернёт 400.
do $$
begin
  if exists (select 1 from public.clan_buffs where ends_at > now()) then
    raise exception 'Есть запланированный или идущий сбор: применить позже';
  end if;
end $$;

update public.clan_economy set buff_price = 400, buff_min_rsvp = 2 where id = 1;
