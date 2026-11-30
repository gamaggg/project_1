# Правки постов: что делать при каждом запуске (по расписанию, на Mac владельца)

Владелец нажал «Изменить» под превью в боте и написал правку. Бот поставил посту статус `changes`. Задача: переделать пост и отправить владельцу новый вариант с кнопками «Принять / Изменить / Отменить». Ничего не публикуется само: публикует бот только после «Принять».

1. **Взять пост** (Supabase, проект `yhgdcdkfkerzuhnzjzrz`, SQL):
   `select id, platforms, kind, body, captions, media, scheduled_at, feedback from public.social_posts where status='changes' and (captions->>'_working') is null order by decided_at limit 1;`
   Нет строк: сказать «правок нет» и закончить. Ключ правки: `captions->>'_edit_key'`.
2. Пометить, чтобы не взять дважды: `update public.social_posts set captions = captions || jsonb_build_object('_working', now()::text) where id=<id>;`
3. **Понять правку.** `feedback` хранит ВСЮ историю правок (разделитель «— », последняя самая новая). Читай целиком: короткое «не исправил, всё так же» значит «прошлая правка не дошла», смысл бери из прежних строк. Если у поста карточка с текстом, любая правка текста касается и картинки: текст на ней должен совпадать с новым текстом поста, поэтому перегенерируй картинку (найти генератор: `grep -rn "<имя файла из media>" tmp-social`). Отвечать «не понял правку» нельзя: если смысл неясен, сделай самое вероятное и пришли.
4. **Текст.** Новый текст в `body` и, если у поста есть тексты по платформам (`captions` без ключей на `_`), в них. Правила: по-русски (Facebook текст на грузинском, русский перевод в `facebook_ru`), без упоминания ИИ, без выдуманных чисел (числа брать из базы), слоган «Лови рыбу, захватывай сектора» (не «захватывай воду»), у роликов не больше 5 хэштегов, живые числа можно писать как `{catches_7d}` (подставит бот).
5. **Картинка.** Генераторы карточек: `/Users/mag/Workspace/Project 1/tmp-social/w3/build3.py` и `build4.py` (шаблоны ленты 1080×1350 и историй 1080×1920 в стиле RANGE, сами проверяют наложение текста). Скопируй нужный, поправь, запусти (`python3`, Chrome headless). **Обязательно открыть готовый PNG и посмотреть глазами**, потом загрузить:
   - адрес загрузки: `curl -s "https://catchrange.com/api/social-bot/post-slot?post=<id>&t=<_edit_key>"` → `{path, url}`;
   - загрузка: `curl -sS -X PUT "<url>" -H "Content-Type: image/png" -H "x-upsert: true" --data-binary @<файл.png>` (в ответе 200);
   - адрес картинки: `https://yhgdcdkfkerzuhnzjzrz.supabase.co/storage/v1/object/public/social-videos/<path>`.
   Записать в `media`: `[{"url":"<адрес>","type":"photo"}]` (для истории так же).
6. **Сохранить:** `update public.social_posts set body=..., captions=..., media=..., updated_at=now() where id=<id>;` (в `captions` оставить `_edit_key` и `_working`, бот уберёт сам).
7. **Отправить владельцу:** `curl -s "https://catchrange.com/api/social-bot/post-done?post=<id>&t=<_edit_key>"` (ответ `{"ok":true}`: бот прислал превью с кнопками).
8. **Ошибка** на любом шаге: `curl -s -G "https://catchrange.com/api/social-bot/post-done" --data-urlencode "post=<id>" --data-urlencode "t=<_edit_key>" --data-urlencode "fail=<коротко что случилось>"`. Владелец получит сообщение, а пост останется со статусом `changes`; сними `_working`: `update public.social_posts set captions = captions - '_working' where id=<id>;`

Не коммитить, не пушить, не публиковать, не создавать задач и расписаний.
