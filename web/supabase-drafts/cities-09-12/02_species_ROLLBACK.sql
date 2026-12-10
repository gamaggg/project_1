-- Откат 02_species.sql: убрать виды, пока на них нет уловов (улов ссылается на вид — удалить не даст).
delete from public.species s
where s.key in ('sazan_krd', 'chekhon_krd', 'taran_krd', 'rybets_krd', 'shemaya_krd',
                'leshch_az', 'zherekh_az', 'chekhon_az', 'khramulya_az', 'shemaya_az', 'kutum_az', 'vobla_az',
                'kutum_csp', 'vobla_csp', 'kaspiyskaya_selyd_csp')
  and not exists (select 1 from public.catches c where c.species = s.key);
