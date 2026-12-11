-- Откат 06: вернуть город по первой букве номера.
do $$
declare v_def text;
begin
  v_def := pg_get_viewdef('public.territories_with_stats'::regclass, true);
  v_def := replace(v_def,
    'cm.city = _prefix_city("left"(t.id,
        CASE
            WHEN "substring"(t.id, 2, 1) >= ''A''::text AND "substring"(t.id, 2, 1) <= ''Z''::text THEN 2
            ELSE 1
        END))',
    'cm.city = _prefix_city("left"(t.id, 1))');
  execute 'create or replace view public.territories_with_stats as ' || rtrim(v_def, E' ;\n');
end
$$;
