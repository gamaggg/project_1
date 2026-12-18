-- Откат 01: снова 1–2 буквы. Сработает, только пока в city_config нет кодов длиннее двух букв.
begin;
alter table public.city_config drop constraint city_config_prefix_check;
alter table public.city_config add constraint city_config_prefix_check check (prefix ~ '^[A-Z]{1,2}$');
commit;
