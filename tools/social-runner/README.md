# Запуск Claude только когда есть работа (соцсети RANGE)

**Зачем.** Раньше две задачи по расписанию в приложении Claude (правки постов раз в 5 минут, монтаж роликов раз в 10) запускали Claude вхолостую: ~400 запусков за 2 дня, почти все с ответом «пусто», каждый грузил весь контекст проекта (~40% и ~47% расхода лимита). Теперь Claude не запускается, пока работы нет.

**Как устроено.**
1. launchd-агент `ru.range.social-runner` каждые 2 минуты запускает `run.sh` (на Mac, окно 7:00–23:59).
2. `run.sh` делает один `curl` на `https://catchrange.com/api/social-bot/pending` и получает `{"posts":N,"reels":N,"week":N}`: N постов, где владелец нажал «Изменить», N видео от владельца в очереди и week=1, если заказаны посты на следующую неделю (команда /неделя или пятничная автозаявка в 18:00 по Батуми, когда на следующую неделю меньше 40 постов). Без содержимого, без токенов.
3. Оба нуля: выход, ничего не запускается, лог не пишется.
4. Не ноль: запускается `claude -p` на один проход по тому же runbook'у (`tools/social-edits/EDITS.md`, `tools/reels-lab/QUEUE.md` или `tools/social-week/WEEK.md`), из отдельной папки `/Users/mag/Workspace/social-runner` (в ней свой маленький `CLAUDE.md`, без памяти и правил проекта), модель `sonnet`.
5. Защита от двойного запуска: замок `/tmp/range-social-runner.lock` (старше 100 минут считается мёртвым); лимит прохода 25 минут, для недели 90 минут и 250 ходов. Пока готовится неделя, правки постов ждут. Защита от повторов: правки — не больше 3 проходов за 15 минут, потом пауза 30 минут (запись «edits paused» в логе); неделя — не чаще раза в 3 часа.
6. Лог: `~/Library/Logs/range-social-runner.log` (когда запускался, сколько стоил проход, ошибки).

**Установка (один раз).**
1. Войти в Claude CLI: открыть Терминал и выполнить `"$HOME/Library/Application Support/Claude/claude-code/"*/*/claude.app/Contents/MacOS/claude` (первый запуск попросит `/login`; вход делает владелец сам).
2. `cp tools/social-runner/ru.range.social-runner.plist ~/Library/LaunchAgents/ && launchctl load ~/Library/LaunchAgents/ru.range.social-runner.plist`
3. Остановить: `launchctl unload ~/Library/LaunchAgents/ru.range.social-runner.plist`.

Старые задачи `post-edits` и `reels-queue` в приложении Claude выключены (не удалены).
