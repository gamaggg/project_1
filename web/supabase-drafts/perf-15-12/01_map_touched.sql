-- 15.12.2026: карта города без соединений по всем секторам города.
-- Запрос карты (lib/data/territoryRows.ts) просит у territories_with_stats «тронутые» сектора города: с владельцем,
-- уловом, щитом, долей, горячие и т. д. Почти все эти условия смотрят на столбцы из соединений (уловы, доли, профили),
-- поэтому база сначала соединяла ВСЕ сектора города с профилями, кланами и уловами и только потом отбрасывала лишние:
-- Москва — 10 392 строки, из них нужны 180 (62–100 мс на тёплом соединении, сортировка уходила на диск).
-- Новый столбец touched — то же условие, но только по самой таблице секторов и EXISTS по уловам, долям и горячим
-- секторам. Его база применяет до соединений. Он шире старого условия или равен ему (legend_id и capturer_id без уловов
-- и долей не бывают, defense > 0 только у сектора с владельцем, co_holders только при доле), лишних строк не теряем.
-- Приложение после выкладки просит or(touched.is.true, created_at.gt.<сборка файлов>); старые версии работают как раньше.
-- CREATE OR REPLACE с новым столбцом в конце: права и владелец представления сохраняются.
set local lock_timeout = '3s';
create or replace view public.territories_with_stats as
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
  ORDER BY t.id;
