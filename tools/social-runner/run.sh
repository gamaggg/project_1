#!/bin/bash
# Проверка очереди соцсетей RANGE без Claude и запуск Claude только когда есть работа.
# Запускается launchd раз в 2 минуты (ru.range.social-runner.plist). Пока работы нет, тратит 0 токенов:
# одна curl-проверка /api/social-bot/pending → {"posts":N,"reels":N}.
# posts > 0: правка поста (runbook tools/social-edits/EDITS.md); reels > 0: монтаж ролика (tools/reels-lab/QUEUE.md);
# week > 0: посты по заявке (tools/social-week/WEEK.md): /неделя, пятничная автозаявка или кнопка «Сделать посты» в календаре /social.
# Лог: ~/Library/Logs/range-social-runner.log. Описание: tools/social-runner/README.md

PROJECT="/Users/mag/Workspace/Project 1"
WORKDIR="/Users/mag/Workspace/social-runner"   # отдельная папка: без CLAUDE.md и памяти проекта, контекст маленький
LOG="$HOME/Library/Logs/range-social-runner.log"
LOCK="/tmp/range-social-runner.lock"
MODEL="${RANGE_RUNNER_MODEL:-sonnet}"
MAX_SECONDS=1500        # правка или ролик
WEEK_SECONDS=5400       # неделя: 90 минут
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

# окно работы: 7:00–23:59 по Mac (Батуми)
H=$(date +%H); H=$((10#$H))
[ "$H" -lt 7 ] && exit 0

# защита от двойного запуска (замок старше 100 минут считается мёртвым: дольше самого долгого прохода)
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +100 2>/dev/null)" ]; then rm -rf "$LOCK"; mkdir "$LOCK" 2>/dev/null || exit 0; else exit 0; fi
fi
trap 'rm -rf "$LOCK"' EXIT

RES=$(curl -fsS --max-time 15 "https://catchrange.com/api/social-bot/pending" 2>&1) || { log "check failed: $RES"; exit 0; }
POSTS=$(echo "$RES" | sed -n 's/.*"posts":\([0-9]*\).*/\1/p'); POSTS=${POSTS:-0}
REELS=$(echo "$RES" | sed -n 's/.*"reels":\([0-9]*\).*/\1/p'); REELS=${REELS:-0}
WEEK=$(echo "$RES" | sed -n 's/.*"week":\([0-9]*\).*/\1/p'); WEEK=${WEEK:-0}
[ "$POSTS" -eq 0 ] && [ "$REELS" -eq 0 ] && [ "$WEEK" -eq 0 ] && exit 0   # пусто: тихо выходим, в лог не пишем

# какой claude: свой из PATH или встроенный в приложение Claude (самый новый)
CLAUDE=$(command -v claude)
[ -z "$CLAUDE" ] && CLAUDE=$(ls -d "$HOME/Library/Application Support/Claude/claude-code"/*/*/claude.app/Contents/MacOS/claude 2>/dev/null | sort -V | tail -1)
[ -z "$CLAUDE" ] && { log "claude not found"; exit 0; }

run_claude() { # $1 метка, $2 промпт, $3 лимит секунд (по умолчанию MAX_SECONDS), $4 лимит ходов (по умолчанию 80)
  local out="$WORKDIR/last-$1.json" limit="${3:-$MAX_SECONDS}" turns="${4:-80}"
  log "start $1 (posts=$POSTS reels=$REELS week=$WEEK)"
  ( cd "$WORKDIR" && "$CLAUDE" -p "$2" --model "$MODEL" --output-format json --max-turns "$turns" \
      --add-dir "$PROJECT" --add-dir "/Users/mag/Workspace/reels-lab" \
      --permission-mode bypassPermissions > "$out" 2>> "$LOG" ) &
  local pid=$! waited=0
  while kill -0 "$pid" 2>/dev/null; do
    sleep 5; waited=$((waited + 5))
    if [ "$waited" -ge "$limit" ]; then kill "$pid" 2>/dev/null; log "timeout $1"; break; fi
  done
  wait "$pid" 2>/dev/null
  local cost tokens err
  cost=$(sed -n 's/.*"total_cost_usd":\([0-9.e-]*\).*/\1/p' "$out" | head -1)
  err=$(sed -n 's/.*"is_error":\(true\|false\).*/\1/p' "$out" | head -1)
  log "done $1 cost_usd=${cost:-?} is_error=${err:-?}"
}

# неделя не началась вовсе (Claude ответил ошибкой, ничего не потратив: вход заблокирован, лимит, падение):
# сайт помечает заявку failed, бот пишет владельцу, календарь показывает причину, раннер больше не пробует каждые 2 часа.
week_fail_check() {
  local out="$WORKDIR/last-week.json" code=error
  [ -s "$out" ] || return 0                                # пусто: снят по таймауту, зависшую заявку бот снимет сам через 3 часа
  grep -q '"is_error":true' "$out" || return 0
  grep -q '"total_cost_usd":0[,}]' "$out" || return 0     # проход что-то сделал: он сам отмечает заявку
  grep -qiE 'on hold|restricted' "$out" && code=hold
  grep -qiE 'usage limit|rate limit|limit reached|out of (extra )?usage' "$out" && code=limit
  curl -fsS --max-time 15 "https://catchrange.com/api/social-bot/week-fail?code=$code" > /dev/null 2>&1
  log "week did not start: $code"
}

# правки: если за последние 15 минут уже было 3 прохода (правка не закрывается и Mac видит её снова),
# пауза 30 минут, чтобы не жечь лимит каждые 2 минуты; одна строка в лог на паузу
EDITS_RUNS="$WORKDIR/.edits-runs"; NOW=$(date +%s)
if [ "$POSTS" -gt 0 ] && [ -f "$EDITS_RUNS" ]; then
  RECENT=$(awk -v t=$((NOW - 900)) '$1 ~ /^[0-9]+$/ && $1 > t' "$EDITS_RUNS" | wc -l | tr -d ' ')
  LAST=$(tail -1 "$EDITS_RUNS")
  if [ "$RECENT" -ge 3 ] || { [ "$LAST" = "pause" ] && [ -n "$(find "$EDITS_RUNS" -mmin -30)" ]; }; then
    [ "$LAST" != "pause" ] && { echo pause >> "$EDITS_RUNS"; log "edits paused 30 min: 3 passes in 15 min, the change is not closing"; }
    POSTS=0
  fi
fi
if [ "$POSTS" -gt 0 ]; then
  echo "$NOW" >> "$EDITS_RUNS"; tail -20 "$EDITS_RUNS" > "$EDITS_RUNS.tmp" && mv "$EDITS_RUNS.tmp" "$EDITS_RUNS"
  run_claude edits "Обработай правки постов RANGE. Прочитай и выполни runbook: $PROJECT/tools/social-edits/EDITS.md. Используй Supabase MCP, проект yhgdcdkfkerzuhnzjzrz (таблица social_posts). Ничего не публикуй, не делай git commit/push, не создавай задач и расписаний, секреты не вводи. Отвечай по-русски."
fi
if [ "$REELS" -gt 0 ]; then
  run_claude reels "Обработай очередь монтажа роликов RANGE. Прочитай и выполни runbook: $PROJECT/tools/reels-lab/QUEUE.md. Используй Supabase MCP, проект yhgdcdkfkerzuhnzjzrz (таблица video_jobs). Ничего не публикуй, не делай git commit/push, не создавай задач и расписаний, секреты не вводи. Отвечай по-русски."
fi
# неделя: один проход = одна неделя постов. Заявка «до даты» из календаря (/social) идёт несколькими проходами.
# Защита лимитов: между проходами 10 минут (07.12.2026, было 2 часа: проход длится ~4 мин, месяц ждал 8–10 ч) и не больше 16 проходов за сутки (08.12.2026, было 8: месяц не влезал в сутки). Если проход упал, не отметив
# заявку 'working', раннер не перезапускает дорогой проход каждые 2 минуты (зависшую 'working' бот снимет через 3 часа).
WEEK_MARK="$WORKDIR/.week-started"
WEEK_RUNS="$WORKDIR/.week-runs"
if [ "$WEEK" -gt 0 ] && [ -n "$(find "$WEEK_MARK" -mmin -10 2>/dev/null)" ]; then
  WEEK=0
fi
if [ "$WEEK" -gt 0 ] && [ "$(awk -v t=$(( $(date +%s) - 86400 )) '$1 ~ /^[0-9]+$/ && $1 > t' "$WEEK_RUNS" 2>/dev/null | wc -l)" -ge 16 ]; then
  [ -z "$(find "$WEEK_MARK" -mmin -240 2>/dev/null)" ] && log "week paused: 16 passes in 24h" && touch "$WEEK_MARK"
  WEEK=0
fi
if [ "$WEEK" -gt 0 ]; then
  touch "$WEEK_MARK"
  date +%s >> "$WEEK_RUNS"; tail -n 20 "$WEEK_RUNS" > "$WEEK_RUNS.tmp" && mv "$WEEK_RUNS.tmp" "$WEEK_RUNS"
  run_claude week "Подготовь посты RANGE по заявке (следующая неделя или до даты из заявки, одна неделя за проход). Прочитай и выполни runbook: $PROJECT/tools/social-week/WEEK.md, включая шаги про заявку week-request (working в начале, done/pending/failed в конце). Используй Supabase MCP, проект yhgdcdkfkerzuhnzjzrz. Ничего не публикуй (посты остаются draft), не делай git commit/push, не создавай задач и расписаний, секреты не вводи. Отвечай по-русски." "$WEEK_SECONDS" 250
  week_fail_check
fi
