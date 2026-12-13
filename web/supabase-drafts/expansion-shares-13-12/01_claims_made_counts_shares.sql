-- 13.12.2026, обращение #13 (catchntravel): «Экспансия» и «Флаг на карте» (метрика claims_made)
-- считали только захваты (activity_log 'claim'), а «Рейтинг недели» (_weekly_sector_counts)
-- считает ещё и долю в секторе соклановца, полученную на этой неделе.
-- Теперь claims_made = число разных секторов города: захваты недели + доли, полученные на неделе.
-- Меняется только ветка claims_made в _challenge_progress_new; права (ACL) не трогаются (CREATE OR REPLACE).
do $mig$
declare
  v_old text := pg_get_functiondef('public._challenge_progress_new'::regproc);
  v_from text := $f$    select count(distinct territory_id) into v_result from public.activity_log
    where user_id = p_user_id and kind = 'claim' and territory_id like p_city_prefix || '%'
      and created_at >= p_week_start and created_at < p_week_end;$f$;
  v_to text := $t$    select count(distinct x.tid) into v_result from (
      select territory_id as tid from public.activity_log
      where user_id = p_user_id and kind = 'claim' and territory_id like p_city_prefix || '%'
        and created_at >= p_week_start and created_at < p_week_end
      union
      -- Доля в секторе соклановца, полученная на этой неделе (как в «Рейтинге недели»).
      select s.territory_id from public.territory_shares s
      join public.territories t on t.id = s.territory_id and t.is_deleted = false
      where s.user_id = p_user_id and s.territory_id like p_city_prefix || '%'
        and s.joined_at >= p_week_start and s.joined_at < p_week_end
    ) x;$t$;
begin
  if position(v_from in v_old) = 0 then
    raise exception 'claims_made branch not found: function changed, stop';
  end if;
  execute replace(v_old, v_from, v_to);
end
$mig$;
