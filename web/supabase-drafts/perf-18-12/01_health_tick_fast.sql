-- 18.12.2026: проверка здоровья быстрее — упавшие фоновые задачи ищем по последним запускам (индекс runid), а не полным проходом истории.
CREATE OR REPLACE FUNCTION public.system_health_tick()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_problems text;
  e record;
  v_n bigint;
  v_sample text;
  v_players jsonb;
begin
  select string_agg(ch.rpc || '(' || array_to_string(ch.keys, ', ') || ') — ' || ch.problem, '; ')
  into v_problems
  from public.admin_rpc_contract_check(
    (select coalesce(jsonb_agg(jsonb_build_object('rpc', w.rpc, 'keys', to_jsonb(w.keys))), '[]'::jsonb) from public.rpc_contract_watch w)
  ) ch;
  if v_problems is not null then
    perform public._system_alert('rpc_contract',
      E'Ломается: сайт целиком — приложение вызывает функции базы, которых нет\n\nТехнически: ' || v_problems);
  end if;

  -- Errors reported by the app (players) and by the server routes (api:…).
  for e in
    select ce.context, count(*) as n, count(distinct ce.user_id) as users,
      (array_agg(ce.message order by ce.created_at desc))[1] as sample
    from public.client_errors ce
    where ce.created_at > now() - interval '10 minutes' and not ce.network
    group by ce.context
    having count(*) >= case when ce.context = 'webview_killed' then 3 when ce.context like 'api:%' then 3 when ce.context in ('geolocation', 'camera') then 5 else 1 end
  loop
    v_players := public._alert_players(e.context);
    perform public._system_alert('client:' || e.context,
      format(E'Ломается: %s\nЧто случилось: %s\n%s%s\n\nТехнически: %s',
        public._alert_area(e.context),
        public._alert_meaning(coalesce(e.sample, '')),
        case when e.users > 0
          then 'Задело: ' || public._ru_count(e.users, 'игрок', 'игрока', 'игроков') || ', ' || public._ru_count(e.n, 'раз', 'раза', 'раз') || ' за 10 минут'
          else 'Сколько: ' || public._ru_count(e.n, 'раз', 'раза', 'раз') || ' за 10 минут'
        end,
        case when jsonb_array_length(v_players) > 0 then E'\n' || public._alert_who_text(v_players, e.users) else '' end,
        left(coalesce(e.sample, ''), 200)),
      jsonb_build_object('players', v_players));
  end loop;

  -- Background jobs that failed (pg_cron).
  -- 18.12.2026: only the last runs by runid (the table's only index; start_time has none and we can't add one —
  -- cron.* belongs to supabase_admin). A full pass over 3 days of history took 1.5 s and, under load, up to 20 s.
  -- 2000 runs cover far more than 10 minutes (about 4–12 runs a minute).
  for e in
    select j.jobname, count(*) as n, (array_agg(d.return_message order by d.start_time desc))[1] as sample
    from cron.job_run_details d
    join cron.job j on j.jobid = d.jobid
    where d.runid > (select max(runid) from cron.job_run_details) - 2000
      and d.status = 'failed' and d.start_time > now() - interval '10 minutes'
    group by j.jobname
  loop
    perform public._system_alert('cron:' || e.jobname,
      format(E'Ломается: %s\nЧто случилось: %s\nСколько: %s за 10 минут\n\nТехнически: %s',
        public._alert_area('cron:' || e.jobname),
        public._alert_meaning(coalesce(e.sample, '')),
        public._ru_count(e.n, 'сбой', 'сбоя', 'сбоев'),
        left(coalesce(e.sample, ''), 200)));
  end loop;

  -- Telegram: messages due for 15+ minutes and still not out.
  select count(*) into v_n from public.telegram_outbox o
  where o.sent_at is null and o.deliver_after < now() - interval '15 minutes';
  if v_n > 0 then
    select left(o.last_error, 200) into v_sample from public.telegram_outbox o
    where o.sent_at is null and o.last_error is not null order by o.id desc limit 1;
    perform public._system_alert('telegram_backlog',
      format(E'Ломается: отправка сообщений в Telegram\nЧто случилось: %s ждут отправки дольше 15 минут%s',
        public._ru_count(v_n, 'сообщение', 'сообщения', 'сообщений'),
        coalesce(E'\n\nТехнически: ' || v_sample, '')));
  end if;

  -- Telegram: deliveries given up on in the last hour for a reason other
  -- than the person having blocked the bot or left Telegram.
  select count(*), (array_agg(left(o.last_error, 200) order by o.id desc))[1] into v_n, v_sample
  from public.telegram_outbox o
  where o.attempts >= 3 and o.created_at > now() - interval '1 hour'
    and o.last_error is not null and o.last_error !~* 'blocked|deactivated|chat not found|user not found';
  if v_n > 0 then
    perform public._system_alert('telegram_failed',
      format(E'Ломается: отправка сообщений в Telegram\nЧто случилось: %s не удалось доставить за час\n\nТехнически: %s',
        public._ru_count(v_n, 'сообщение', 'сообщения', 'сообщений'), coalesce(v_sample, '')));
  end if;
end;
$function$;
