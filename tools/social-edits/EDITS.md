# Правки постов: что делать при каждом запуске (по расписанию, на Mac владельца)

Владелец нажал «Изменить» под превью в боте и написал правку. Бот поставил посту статус `changes`. Задача: переделать пост и отправить владельцу новый вариант с кнопками «Принять / Изменить / Отменить». Ничего не публикуется само: публикует бот только после «Принять».

1. **Взять пост** (Supabase, проект `yhgdcdkfkerzuhnzjzrz`, SQL):
   `select id, platforms, kind, body, captions, media, scheduled_at, feedback from public.social_posts where status='changes' and (captions->>'_working') is null order by decided_at limit 1;`
   Нет строк: сказать «правок нет» и закончить. Ключ правки: `captions->>'_edit_key'`.
2. Пометить, чтобы не взять дважды: `update public.social_posts set captions = captions || jsonb_build_object('_working', now()::text) where id=<id>;`
   **Один пост в нескольких соцсетях** (в `captions` есть `_group`, правка дана кнопкой «Изменить везде» в календаре catchrange.com/social): возьми сразу все посты группы
   `select id, platforms, body, captions, media, scheduled_at, feedback from public.social_posts where status='changes' and captions->>'_group'='<_group>';` и пометь `_working` их все.
   Картинку делай **одну** (слот и загрузка через любой пост группы), тот же адрес `media` поставь всем постам группы с картинкой. Текст перепиши для каждой соцсети по её правилам (п. 4), смысл правки один на всех. Шаги 6–7 выполни для каждого поста группы (у каждого свой `_edit_key`).
3. **Понять правку.** `feedback` хранит ВСЮ историю правок (разделитель «— », последняя самая новая). Читай целиком: короткое «не исправил, всё так же» значит «прошлая правка не дошла», смысл бери из прежних строк. **Всегда сверяй правку с картинкой**: на карточке часто написано то же, что в тексте (рыба, числа, факт, заголовок). Если правка меняет хоть что-то из этого, перегенерируй картинку так, чтобы картинка и текст говорили одно и то же; оставить старую картинку с прежними словами нельзя (просьба владельца 07.12.2026). Открой картинку из `media` и прочитай, что на ней написано, прежде чем решать. Отвечать «не понял правку» нельзя: если смысл неясен, сделай самое вероятное и пришли.
4. **Текст.** Новый текст в `body` и, если у поста есть тексты по платформам (`captions` без ключей на `_`), в них. Правила: по-русски, Facebook тоже только по-русски (с 07.12.2026; `captions.facebook` не заполнять, если там грузинский — убери в `_facebook_ka`), без упоминания ИИ, без выдуманных чисел (числа брать из базы), слоган «Лови рыбу, захватывай сектора» (не «захватывай воду»), у роликов не больше 5 хэштегов, живые числа можно писать как `{catches_7d}` (подставит бот).
5. **Картинка.** Карточки недели делает `tools/social-week/lib.py` (функции fact, myth, guess, answer, rare, choose, rows, who, zoom, versus, you_are; HTML прошлых карточек лежит в `tools/social-week/out/<имя>.html`). Старые генераторы: `/Users/mag/Workspace/Project 1/tmp-social/w3/build3.py` и `build4.py` (ленты 1080×1350 и историй 1080×1920). Скопируй нужный, поправь, запусти (`python3`, Chrome headless). **Обязательно открыть готовый PNG и посмотреть глазами**, потом загрузить:
   - адрес загрузки: `curl -s "https://catchrange.com/api/social-bot/post-slot?post=<id>&t=<_edit_key>"` → `{path, url}`;
   - загрузка: `curl -sS -X PUT "<url>" -H "Content-Type: image/png" -H "x-upsert: true" --data-binary @<файл.png>` (в ответе 200);
   - адрес картинки: `https://yhgdcdkfkerzuhnzjzrz.supabase.co/storage/v1/object/public/social-videos/<path>`.
   Записать в `media`: `[{"url":"<адрес>","type":"photo"}]` (для истории так же).
6. **Сохранить:** `update public.social_posts set body=..., captions=..., media=..., updated_at=now() where id=<id>;` (в `captions` оставить `_edit_key` и `_working`, бот уберёт сам).
7. **Отправить владельцу:** `curl -s "https://catchrange.com/api/social-bot/post-done?post=<id>&t=<_edit_key>"` (ответ `{"ok":true}`: бот прислал превью с кнопками).
8. **Ошибка** на любом шаге: `curl -s -G "https://catchrange.com/api/social-bot/post-done" --data-urlencode "post=<id>" --data-urlencode "t=<_edit_key>" --data-urlencode "fail=<коротко что случилось>"`. Владелец получит сообщение, а пост останется со статусом `changes`; сними `_working`: `update public.social_posts set captions = captions - '_working' where id=<id>;`

Не коммитить, не пушить, не публиковать, не создавать задач и расписаний.
