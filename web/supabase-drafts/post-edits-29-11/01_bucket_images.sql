-- Правки постов без участия владельца: Mac кладёт новые картинки постов в корзину social-videos (папка img/).
-- Корзина сейчас пропускает только видео; добавляем картинки. Ничего больше не меняется.
update storage.buckets
set allowed_mime_types = array['video/mp4','video/quicktime','video/webm','image/png','image/jpeg']
where id = 'social-videos';
