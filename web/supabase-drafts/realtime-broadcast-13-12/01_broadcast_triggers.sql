-- 13.12.2026: живые обновления — рассылка (Realtime Broadcast) вместо опроса (Postgres Changes).
-- Было: служба Realtime ~1,4 раза в секунду спрашивала базу «что поменялось?» (realtime.list_changes через wal2json),
-- 69 741 раз за 14 ч (549 с работы базы), хотя за это время было 22 улова и 25 изменений секторов.
-- Стало: при изменении база сама кладёт короткое сообщение в realtime.messages (realtime.send), Realtime забирает его
-- потоком (свой слот pgoutput, без опроса) и рассылает только подписанным на тему:
--   city:<префикс>  (открытые)  — сектор или улов этого города изменился: {ids:[до 50 кодов секторов]}
--   catch:<id>      (открытые)  — комментарии этого улова изменились
--   user:<uuid>     (закрытые)  — уведомления игрока: {kinds:[...], sectors:[...]}; слушать может только сам игрок
--   clan:<id>       (закрытые)  — чат клана изменился; слушать могут только члены клана
-- В сообщениях нет текстов, только «что-то изменилось» и коды секторов: приложение само перечитывает данные, как раньше.
-- Один оператор = одно сообщение на город / игрока / улов / клан (триггеры на оператор, не на строку): массовые правки
-- секторов дают одно сообщение, а не тысячи. Ошибка рассылки не ломает запись: realtime.send глотает её (WARNING).
-- Старые версии приложения слушают Postgres Changes ещё до обновления; публикацию supabase_realtime не трогаем
-- (убрать таблицы из неё — отдельно, через неделю, когда старых клиентов не останется).

set local lock_timeout = '5s';

create or replace function public._rt_send_sectors(p_ids text[], p_event text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  for r in
    select substring(i, '^[A-Z]+') as pfx, (array_agg(distinct i))[1:50] as ids
    from unnest(p_ids) i
    where i is not null and substring(i, '^[A-Z]+') is not null
    group by 1
  loop
    perform realtime.send(jsonb_build_object('ids', to_jsonb(r.ids)), p_event, 'city:' || r.pfx, false);
  end loop;
end;
$$;
revoke all on function public._rt_send_sectors(text[], text) from public, anon, authenticated;

-- Сектора (territories) и уловы (catches): тема города.
create or replace function public._rt_territories_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public._rt_send_sectors((select array_agg(n.id) from rt_new n), 'sector');
  elsif tg_op = 'UPDATE' then
    perform public._rt_send_sectors((select array_agg(n.id) from rt_new n), 'sector');
  else
    perform public._rt_send_sectors((select array_agg(o.id) from rt_old o), 'sector');
  end if;
  return null;
end;
$$;

create or replace function public._rt_catches_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public._rt_send_sectors((select array_agg(n.territory_id) from rt_new n), 'catch');
  elsif tg_op = 'UPDATE' then
    perform public._rt_send_sectors((select array_agg(x.t) from (select n.territory_id t from rt_new n union select o.territory_id from rt_old o) x), 'catch');
  else
    perform public._rt_send_sectors((select array_agg(o.territory_id) from rt_old o), 'catch');
  end if;
  return null;
end;
$$;

-- Таблица переходов есть только своя (rt_new у вставки, rt_old у удаления, обе у правки), поэтому ветки по tg_op.
-- Уведомления игрока: закрытая тема user:<uuid>.
create or replace function public._rt_notifications_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  if tg_op = 'DELETE' then
    for r in select o.user_id, array_agg(distinct o.kind) as kinds, array_remove(array_agg(distinct o.territory_id), null) as sectors
             from rt_old o where o.user_id is not null group by o.user_id loop
      perform realtime.send(jsonb_build_object('kinds', to_jsonb(r.kinds), 'sectors', to_jsonb(r.sectors[1:50])), 'notification', 'user:' || r.user_id, true);
    end loop;
  else
    for r in select n.user_id, array_agg(distinct n.kind) as kinds, array_remove(array_agg(distinct n.territory_id), null) as sectors
             from rt_new n where n.user_id is not null group by n.user_id loop
      perform realtime.send(jsonb_build_object('kinds', to_jsonb(r.kinds), 'sectors', to_jsonb(r.sectors[1:50])), 'notification', 'user:' || r.user_id, true);
    end loop;
  end if;
  return null;
end;
$$;

-- Комментарии к улову: открытая тема catch:<id>.
create or replace function public._rt_comments_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  if tg_op = 'DELETE' then
    for r in select distinct o.catch_id from rt_old o where o.catch_id is not null loop
      perform realtime.send('{}'::jsonb, 'comment', 'catch:' || r.catch_id, false);
    end loop;
  else
    for r in select distinct n.catch_id from rt_new n where n.catch_id is not null loop
      perform realtime.send('{}'::jsonb, 'comment', 'catch:' || r.catch_id, false);
    end loop;
  end if;
  return null;
end;
$$;

-- Чат клана: закрытая тема clan:<id>.
create or replace function public._rt_clan_messages_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare r record;
begin
  if tg_op = 'DELETE' then
    for r in select distinct o.clan_id from rt_old o where o.clan_id is not null loop
      perform realtime.send('{}'::jsonb, 'message', 'clan:' || r.clan_id, true);
    end loop;
  else
    for r in select distinct n.clan_id from rt_new n where n.clan_id is not null loop
      perform realtime.send('{}'::jsonb, 'message', 'clan:' || r.clan_id, true);
    end loop;
  end if;
  return null;
end;
$$;

-- Таблицы переходов разрешены только у триггера на одно событие: по три триггера на таблицу.
do $mig$
declare t record; ev text;
begin
  for t in select * from (values
    ('territories', '_rt_territories_changed'),
    ('catches', '_rt_catches_changed'),
    ('notifications', '_rt_notifications_changed'),
    ('catch_comments', '_rt_comments_changed'),
    ('clan_messages', '_rt_clan_messages_changed')
  ) v(tbl, fn) loop
    foreach ev in array array['insert', 'update', 'delete'] loop
      execute format('drop trigger if exists %I on public.%I', 'rt_' || ev, t.tbl);
      execute format('create trigger %I after %s on public.%I referencing %s for each statement execute function public.%I()',
        'rt_' || ev, ev, t.tbl,
        case ev when 'insert' then 'new table as rt_new' when 'delete' then 'old table as rt_old' else 'old table as rt_old new table as rt_new' end,
        t.fn);
    end loop;
  end loop;
end
$mig$;

revoke all on function public._rt_territories_changed() from public, anon, authenticated;
revoke all on function public._rt_catches_changed() from public, anon, authenticated;
revoke all on function public._rt_notifications_changed() from public, anon, authenticated;
revoke all on function public._rt_comments_changed() from public, anon, authenticated;
revoke all on function public._rt_clan_messages_changed() from public, anon, authenticated;

-- Кто может слушать закрытые темы. Realtime проверяет правило один раз при подключении к теме.
drop policy if exists range_private_topics on realtime.messages;
create policy range_private_topics on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (
      realtime.topic() = 'user:' || (select auth.uid())::text
      or (
        realtime.topic() like 'clan:%'
        and exists (
          select 1 from public.clan_members cm
          where cm.user_id = (select auth.uid()) and cm.left_at is null
            and cm.clan_id::text = substring(realtime.topic() from 6)
        )
      )
    )
  );
