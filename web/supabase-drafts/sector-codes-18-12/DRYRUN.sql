-- Пробный прогон 01 (откат исключением): пробный город DXAA и DXAB по 3 сектора, проверки, в конце всё отменяется.
-- Результат приходит текстом ошибки «DRYRUN OK …» или «DRYRUN FAIL …».
do $$
declare r text := ''; n int; s text; dh_before int; dh_after int; ok boolean := true;
begin
  select count(*) into dh_before from public.territories where id >= 'DH' and id < 'DI';

  alter table public.city_config drop constraint city_config_prefix_check;
  alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{0,3}[A-Y]$');

  insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
    select 'dryrun_dxaa', 'DXAA', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';
  insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
    select 'dryrun_dxab', 'DXAB', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';

  insert into public.territories
    select (jsonb_populate_record(null::public.territories,
            to_jsonb(t) || jsonb_build_object('id', x.id, 'owner_id', null))).*
    from public.territories t,
         (values ('DXAA0001'), ('DXAA0002'), ('DXAA0003'), ('DXAB0001'), ('DXAB0002'), ('DXAB0003')) x(id)
    where t.id = (select min(id) from public.territories where id >= 'M' and id < 'N');

  -- 1. Проверка длины и последней буквы.
  begin insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
          select 'dryrun_z', 'DXAZ', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';
        ok := false; r := r || ' DXAZ принят!';
  exception when check_violation or raise_exception then r := r || ' DXAZ отклонён;'; end;
  begin insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
          select 'dryrun_5', 'DXAAA', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';
        ok := false; r := r || ' DXAAA принят!';
  exception when check_violation or raise_exception then r := r || ' DXAAA отклонён;'; end;
  -- 2. Код не может быть началом чужого (и наоборот).
  begin insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
          select 'dryrun_dx', 'DX', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';
        ok := false; r := r || ' DX принят!';
  exception when raise_exception then r := r || ' DX отклонён;'; end;
  begin insert into public.city_config (id, prefix, tz, theme, jackpot_frame, water_kinds, name_in)
          select 'dryrun_dha', 'DHA', tz, theme, jackpot_frame, water_kinds, name_in from public.city_config where id = 'moscow';
        ok := false; r := r || ' DHA принят!';
  exception when raise_exception then r := r || ' DHA отклонён;'; end;

  -- 3. Диапазон города, как его просит приложение (sectorIdRange): ровно свои 3.
  select count(*) into n from public.territories where id >= 'DXAA' and id < 'DXAB';
  r := r || ' диапазон DXAA=' || n || ';'; if n <> 3 then ok := false; end if;
  select count(*) into n from public.territories where id >= 'DXAB' and id < 'DXAC';
  r := r || ' DXAB=' || n || ';'; if n <> 3 then ok := false; end if;
  -- 4. Поиск по индексу городов.
  select count(*) into n from public.territories where substring(id, '^[A-Z]+') = 'DXAA';
  r := r || ' по индексу=' || n || ';'; if n <> 3 then ok := false; end if;
  -- 5. Город и код по номеру сектора.
  s := public._sector_city('DXAA0002') || '/' || public._sector_prefix('DXAB0003') || '/' || public._prefix_city('DXAA') || '/' || public._city_prefix('dryrun_dxab');
  r := r || ' ' || s || ';'; if s <> 'dryrun_dxaa/DXAB/dryrun_dxaa/DXAB' then ok := false; end if;
  -- 6. Представление карты.
  select count(*) into n from public.territories_with_stats where id >= 'DXAA' and id < 'DXAB';
  r := r || ' карта=' || n || ';'; if n <> 3 then ok := false; end if;
  -- 7. Соседи по букве D не задеты.
  select count(*) into dh_after from public.territories where id >= 'DH' and id < 'DI';
  r := r || ' DH ' || dh_before || '→' || dh_after || ';'; if dh_before <> dh_after then ok := false; end if;
  -- 8. Порядок строк в сортировке базы.
  r := r || ' порядок ' || ('DXAA9999' < 'DXAB' and 'DXAB0001' > 'DXAA' and 'DX' < 'DXAA0001')::text || ';';

  raise exception 'DRYRUN % %', case when ok then 'OK' else 'FAIL' end, r;
end $$;
