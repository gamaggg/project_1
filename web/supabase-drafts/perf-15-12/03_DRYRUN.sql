-- DRY RUN perf-15-12 01+02: применяем, сверяем строки карты старым и новым условием, замеряем, откатываем исключением.
do $dry$
declare
  r text := ''; p text; v_from text; v_to text; v_built text := '2026-12-14T19:02:15Z';
  v_missing bigint; v_extra bigint; v_rows bigint; v_cities int := 0; v_miss_total bigint := 0; v_extra_total bigint := 0;
  t0 timestamptz; i int; v_old numeric; v_new numeric; v_n bigint; l text; v_idx text := '';
begin
  set local lock_timeout = '3s';
  execute $v$create or replace view public.territories_with_stats as
 SELECT t.id,
    t.kind,
    t.lat,
    t.lng,
    t.owner_id,
    t.claimed_at,
    t.created_at,
    COALESCE(c.catch_count, 0::bigint) AS catch_count,
    c.last_catch_at,
    t.is_deleted,
    t.corners,
    p.avatar_url AS owner_avatar_url,
    p.display_name AS owner_display_name,
    t.shield_until,
    p.equipped_skin AS owner_equipped_skin,
    cm.clan_id AS owner_clan_id,
    cl.name AS owner_clan_name,
    cl.crest AS owner_clan_crest,
    sh.co_holders,
        CASE
            WHEN (EXISTS ( SELECT 1
               FROM territory_shares s
              WHERE s.territory_id = t.id)) THEN ( SELECT ch.user_id
               FROM catches ch
              WHERE ch.territory_id = t.id AND (ch.user_id = t.owner_id OR (EXISTS ( SELECT 1
                       FROM territory_shares s2
                      WHERE s2.territory_id = t.id AND s2.user_id = ch.user_id)))
              ORDER BY ch.caught_at DESC
             LIMIT 1)
            ELSE NULL::uuid
        END AS capturer_id,
    hs.hot_until,
    lg.legend_id,
        CASE
            WHEN t.owner_id IS NULL THEN 0
            ELSE GREATEST(0, t.defense - floor(EXTRACT(epoch FROM now() - COALESCE(t.defense_at, now())) / (86400 * COALESCE(hd.decay_days, 1))::numeric)::integer)
        END AS defense,
    p.territory_color AS owner_territory_color,
    t.kind_changed_at,
    t.owner_id IS NOT NULL OR t.shield_until IS NOT NULL OR t.kind_changed_at IS NOT NULL
      OR (EXISTS ( SELECT 1 FROM catches tc WHERE tc.territory_id = t.id))
      OR (EXISTS ( SELECT 1 FROM territory_shares ts WHERE ts.territory_id = t.id))
      OR (EXISTS ( SELECT 1 FROM hot_sectors th WHERE th.territory_id = t.id AND now() >= th.starts_at AND now() < th.ends_at)) AS touched
   FROM territories t
     LEFT JOIN ( SELECT catches.territory_id,
            count(*) AS catch_count,
            max(catches.caught_at) AS last_catch_at
           FROM catches
          GROUP BY catches.territory_id) c ON c.territory_id = t.id
     LEFT JOIN profiles p ON p.id = t.owner_id
     LEFT JOIN clan_members cm ON cm.user_id = t.owner_id AND cm.left_at IS NULL AND cm.city = _prefix_city("left"(t.id,
        CASE
            WHEN "substring"(t.id, 2, 1) >= 'A'::text AND "substring"(t.id, 2, 1) <= 'Z'::text THEN 2
            ELSE 1
        END))
     LEFT JOIN clans cl ON cl.id = cm.clan_id
     LEFT JOIN ( SELECT s.territory_id,
            jsonb_agg(jsonb_build_object('id', s.user_id, 'avatar_url', sp.avatar_url, 'display_name', sp.display_name, 'equipped_skin', sp.equipped_skin, 'territory_color', sp.territory_color) ORDER BY s.joined_at) AS co_holders
           FROM territory_shares s
             JOIN profiles sp ON sp.id = s.user_id
          GROUP BY s.territory_id) sh ON sh.territory_id = t.id
     LEFT JOIN ( SELECT hs_1.territory_id,
            max(hs_1.ends_at) AS hot_until
           FROM hot_sectors hs_1
          WHERE now() >= hs_1.starts_at AND now() < hs_1.ends_at
          GROUP BY hs_1.territory_id) hs ON hs.territory_id = t.id
     LEFT JOIN ( SELECT DISTINCT ON (x.territory_id) x.territory_id,
            x.user_id AS legend_id
           FROM ( SELECT c_1.territory_id,
                    c_1.user_id,
                    count(*) AS n,
                    min(c_1.caught_at) AS first_at
                   FROM catches c_1
                     JOIN profiles lp ON lp.id = c_1.user_id AND NOT COALESCE(lp.is_blocked, false)
                  WHERE c_1.caught_at > (now() - '90 days'::interval)
                  GROUP BY c_1.territory_id, c_1.user_id
                 HAVING count(*) >= 10) x
          ORDER BY x.territory_id, x.n DESC, x.first_at) lg ON lg.territory_id = t.id
     LEFT JOIN ( SELECT h.territory_id,
                CASE COALESCE((tr.projects ->> 'fort'::text)::integer, 0)
                    WHEN 1 THEN 2
                    WHEN 2 THEN 3
                    WHEN 3 THEN 5
                    ELSE 1
                END AS decay_days
           FROM clan_hq h
             LEFT JOIN clan_treasury tr ON tr.clan_id = h.clan_id
             JOIN clan_economy e ON e.id = 1
          WHERE e.enabled OR (h.clan_id = ANY (e.pilot_clans))) hd ON hd.territory_id = t.id
  ORDER BY t.id$v$;
  create index if not exists telegram_outbox_created_idx on public.telegram_outbox (created_at);

  -- 1. Строки: все города, где хоть что-то есть (владелец, улов, доля, щит, горячий, смена типа, новые сектора) + три крупнейших.
  for p in
    select distinct substring(x.id, '^[A-Z]+') from (
      select id from public.territories where owner_id is not null or shield_until is not null or kind_changed_at is not null or created_at > v_built::timestamptz
      union select territory_id from public.catches
      union select territory_id from public.territory_shares
      union select territory_id from public.hot_sectors where ends_at > now()
      union select unnest(array['M0','DH0','ZC0'])) x
  loop
    v_from := p; v_to := left(p, -1) || chr(ascii(right(p, 1)) + 1);
    execute format('select count(*) from (select id from public.territories_with_stats where id >= %L and id < %L and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or hot_until is not null or legend_id is not null or capturer_id is not null or co_holders is not null or defense > 0 or kind_changed_at is not null or created_at > %L)
                     except select id from public.territories_with_stats where id >= %L and id < %L and (touched or created_at > %L)) z',
                   v_from, v_to, v_built, v_from, v_to, v_built) into v_missing;
    execute format('select count(*) from (select id from public.territories_with_stats where id >= %L and id < %L and (touched or created_at > %L)
                     except select id from public.territories_with_stats where id >= %L and id < %L and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or hot_until is not null or legend_id is not null or capturer_id is not null or co_holders is not null or defense > 0 or kind_changed_at is not null or created_at > %L)) z',
                   v_from, v_to, v_built, v_from, v_to, v_built) into v_extra;
    v_cities := v_cities + 1; v_miss_total := v_miss_total + v_missing; v_extra_total := v_extra_total + v_extra;
    if v_missing > 0 or v_extra > 0 then r := r || format('%s: потеряно %s, лишних %s; ', p, v_missing, v_extra); end if;
  end loop;
  r := r || format(E'\nсверено городов %s: потеряно %s, лишних %s\n', v_cities, v_miss_total, v_extra_total);

  -- 2. Время: Москва, Батуми, DH — старое и новое условие попеременно, по 3 раза (последний замер — тёплый).
  foreach p in array array['M', 'B', 'DH'] loop
    v_from := p; v_to := left(p, -1) || chr(ascii(right(p, 1)) + 1);
    for i in 1..3 loop
      t0 := clock_timestamp();
      execute format('select count(*) from (select * from public.territories_with_stats where id >= %L and id < %L and (owner_id is not null or catch_count > 0 or last_catch_at is not null or shield_until is not null or hot_until is not null or legend_id is not null or capturer_id is not null or co_holders is not null or defense > 0 or kind_changed_at is not null or created_at > %L) order by id limit 1000) z', v_from, v_to, v_built) into v_n;
      v_old := round(extract(epoch from clock_timestamp() - t0) * 1000, 1);
      t0 := clock_timestamp();
      execute format('select count(*) from (select * from public.territories_with_stats where id >= %L and id < %L and (touched or created_at > %L) order by id limit 1000) z', v_from, v_to, v_built) into v_rows;
      v_new := round(extract(epoch from clock_timestamp() - t0) * 1000, 1);
    end loop;
    r := r || format(E'%s: строк %s/%s, было %s мс, стало %s мс\n', p, v_n, v_rows, v_old, v_new);
  end loop;

  -- 3. Очередь Telegram: подсчёт проверки здоровья с индексом.
  t0 := clock_timestamp();
  select count(*) into v_n from public.telegram_outbox o where o.attempts >= 3 and o.created_at > now() - interval '1 hour' and o.last_error is not null;
  r := r || format(E'outbox за час: %s мс\n', round(extract(epoch from clock_timestamp() - t0) * 1000, 1));
  for l in execute $e$explain select count(*) from public.telegram_outbox o where o.attempts >= 3 and o.created_at > now() - interval '1 hour'$e$ loop v_idx := v_idx || l || ' | '; end loop;
  r := r || left(v_idx, 300) || E'\n';

  -- 4. Права и столбцы представления.
  r := r || format('права: %s; столбцов: %s; touched последний: %s',
    (select relacl::text from pg_class where oid = 'public.territories_with_stats'::regclass),
    (select count(*) from pg_attribute where attrelid = 'public.territories_with_stats'::regclass and attnum > 0),
    (select attname = 'touched' from pg_attribute where attrelid = 'public.territories_with_stats'::regclass and attnum > 0 order by attnum desc limit 1));
  raise exception E'DRY RUN (откат)\n%', r;
end $dry$;
