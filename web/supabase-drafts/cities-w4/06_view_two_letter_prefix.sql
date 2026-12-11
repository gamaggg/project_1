-- Исправление к cities-prep-11-12/01 (12.12.2026): представление territories_with_stats находило клан хозяина
-- по городу из первой буквы номера (_prefix_city(left(t.id, 1))). У новых городов префикс из двух букв (CR0001),
-- клан хозяина их секторов не находился. Теперь префикс — две буквы, если вторая буква номера не цифра.
-- Остальное представление без изменений; create or replace сохраняет права.
-- Откат: 06_view_two_letter_prefix_ROLLBACK.sql
do $$
declare v_def text; v_old text := 'cm.city = _prefix_city("left"(t.id, 1))';
begin
  v_def := pg_get_viewdef('public.territories_with_stats'::regclass, true);
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'territories_with_stats: ожидалось одно «%»', v_old;
  end if;
  v_def := replace(v_def, v_old,
    'cm.city = _prefix_city("left"(t.id, CASE WHEN "substring"(t.id, 2, 1) >= ''A''::text AND "substring"(t.id, 2, 1) <= ''Z''::text THEN 2 ELSE 1 END))');
  execute 'create or replace view public.territories_with_stats as ' || rtrim(v_def, E' ;\n');
end
$$;
