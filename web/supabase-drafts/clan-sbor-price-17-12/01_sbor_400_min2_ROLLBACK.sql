-- Откат 01: цена «Сбора» 300, порог «иду» 3. Та же оговорка про запланированные сборы.
update public.clan_economy set buff_price = 300, buff_min_rsvp = 3 where id = 1;
