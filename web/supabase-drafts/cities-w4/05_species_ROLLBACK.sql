-- Откат 05_species.sql: убрать виды волны 4, пока на них нет уловов (улов ссылается на вид — удалить не даст).
delete from public.species s
where s.key in ('pilengas_w4', 'pilengas_w4b', 'glossa_w4', 'dorada_w4', 'sarg_w4', 'barrakuda_w4', 'skumbriya_w4',
                'kharius_w4', 'lenok_w4', 'treska_w4', 'pelyad_w4', 'ripus_w4', 'omul_w4', 'vobla_w4',
                'marinka_w4', 'zmeegolov_w4', 'chebachok_w4', 'sig_w4')
  and not exists (select 1 from public.catches c where c.species = s.key);
